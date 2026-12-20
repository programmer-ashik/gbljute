import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useBulkDeleteMutation,
  useBulkRestoreMutation,
  useBulkToggleStatusMutation,
  useCreateCategoryMutation,
  useGetAllCategoriesQuery,
  useGetDeletedCategoriesQuery,
  useRestoreCategoryMutation,
  useSoftDeleteCategoryMutation,
  useToggleCategoryStatusMutation,
  useUpdateCategoryMutation,
} from '@/services/api';
import type { BulkMutationResponse, Category } from '@/types';
import { getErrorMessage } from '@/utils';
import {
  ActionDropdown,
  Alert,
  Button,
  EmptyState,
  Icon,
  Modal,
  PageHeader,
  Pagination,
  TableSkeleton,
  useConfirm,
} from '@/components/ui';
import { FormInput } from '@/components/forms/FormInput';
import { FormField } from '@/components/forms/FormField';
import {
  CategoryForm,
  categoryToFormValues,
  formValuesToCreatePayload,
  formValuesToUpdatePayload,
  type CategoryFormValues,
} from '@/components/categories/CategoryForm';
import { CategoryTreeTable } from '@/components/categories/CategoryTreeTable';
import { CategoryCascadeSelect } from '@/components/categories/CategoryCascadeSelect';
import { CategoryAnalyticsPanel } from '@/components/categories/CategoryAnalyticsPanel';
import {
  buildCategoryTree,
  collectDescendantIds,
  filterCategoryTree,
  flattenTree,
} from '@/components/categories/categoryTree';
import { EditOnly } from '@/components/auth/ReadOnly';

const PAGE_SIZE = 8;

type Tab = 'tree' | 'deleted' | 'analytics';

const reportBulkResult = (result: BulkMutationResponse, successMessage: string) => {
  if (result.failed > 0) {
    const firstError = result.results.find((item) => !item.success)?.error;
    toast.warning(
      `${result.succeeded} succeeded, ${result.failed} failed${firstError ? `: ${firstError}` : ''}`,
    );
    return;
  }
  toast.success(successMessage);
  const warning = result.results.find((item) => item.warning)?.warning;
  if (warning) toast.warning(warning);
};

export function CategoriesPage() {
  const [tab, setTab] = useState<Tab>('tree');
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [createParentId, setCreateParentId] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const confirm = useConfirm();
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const { data, isLoading, isError, error, refetch } = useGetAllCategoriesQuery(
    {
      page: 1,
      limit: 200,
      includeInactive: true,
    },
    { skip: tab !== 'tree' },
  );
  const { data: deletedData, isLoading: isDeletedLoading } = useGetDeletedCategoriesQuery(
    { page: 1, limit: 200 },
    { skip: tab !== 'deleted' },
  );

  const [createCategory, { isLoading: isCreating }] = useCreateCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateCategoryMutation();
  const [toggleStatus, { isLoading: isToggling }] = useToggleCategoryStatusMutation();
  const [softDelete, { isLoading: isDeleting }] = useSoftDeleteCategoryMutation();
  const [restoreCategory, { isLoading: isRestoring }] = useRestoreCategoryMutation();
  const [bulkToggle] = useBulkToggleStatusMutation();
  const [bulkDelete] = useBulkDeleteMutation();
  const [bulkRestore] = useBulkRestoreMutation();

  const allCategories = useMemo(
    () => (data?.data.data ?? []).map((category) => ({ ...category, _id: String(category._id) })),
    [data],
  );
  const fullTree = useMemo(() => buildCategoryTree(allCategories), [allCategories]);
  const parentOptions = useMemo(() => flattenTree(fullTree), [fullTree]);
  const filteredTree = useMemo(
    () => (search ? filterCategoryTree(fullTree, search) : fullTree),
    [fullTree, search],
  );
  const tree = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredTree.slice(start, start + PAGE_SIZE);
  }, [filteredTree, page]);
  const listTotal = filteredTree.length;

  const deletedAll = useMemo(
    () => (deletedData?.data.data ?? []).map((category) => ({ ...category, _id: String(category._id) })),
    [deletedData],
  );
  const deletedFullTree = useMemo(() => buildCategoryTree(deletedAll), [deletedAll]);
  const deletedFilteredTree = useMemo(
    () => (search ? filterCategoryTree(deletedFullTree, search) : deletedFullTree),
    [deletedFullTree, search],
  );
  const deletedTree = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return deletedFilteredTree.slice(start, start + PAGE_SIZE);
  }, [deletedFilteredTree, page]);
  const deletedTotal = deletedFilteredTree.length;

  const isBusy = isCreating || isUpdating || isToggling || isDeleting || isRestoring;
  const excludedParentIds = editingCategory ? collectDescendantIds(fullTree, editingCategory._id) : [];
  const total = tab === 'deleted' ? deletedTotal : listTotal;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const openCreateModal = (parentId = '') => {
    setEditingCategory(null);
    setCreateParentId(parentId);
    setModalOpen(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setCreateParentId('');
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingCategory(null);
    setCreateParentId('');
  };

  const handleCreate = async (values: CategoryFormValues) => {
    try {
      await createCategory(formValuesToCreatePayload(values)).unwrap();
      toast.success(
        values.parentCategory ? 'Subcategory created successfully' : 'Category created successfully',
      );
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to create category'));
    }
  };

  const handleUpdate = async (values: CategoryFormValues) => {
    if (!editingCategory) return;
    try {
      await updateCategory({
        id: editingCategory._id,
        body: formValuesToUpdatePayload(values),
      }).unwrap();
      toast.success('Category updated successfully');
      closeModal();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update category'));
    }
  };

  const handleToggleStatus = async (category: Category, status: boolean) => {
    try {
      const result = await toggleStatus({ id: category._id, body: { status } }).unwrap();
      toast.success(status ? 'Category activated' : 'Category deactivated');
      if (result.warning) toast.warning(result.warning);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update category status'));
    }
  };

  const handleDelete = (category: Category) => setDeleteTarget(category);

  const confirmDelete = async (category: Category, reassignTo?: string) => {
    try {
      await softDelete({ id: category._id, body: reassignTo ? { reassignTo } : {} }).unwrap();
      toast.success('Category moved to Deleted');
      setSelectedIds((ids) => ids.filter((id) => id !== category._id));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete category'));
    }
  };

  const handleRestore = async (category: Category) => {
    try {
      await restoreCategory(category._id).unwrap();
      toast.success('Category restored');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to restore category'));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleSelectAll = (ids: string[]) => {
    const allSelected = ids.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : ids);
  };

  const runBulkToggle = async (status: boolean) => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one category');
      return;
    }

    try {
      const result = await bulkToggle({ ids: selectedIds, status }).unwrap();
      reportBulkResult(
        result.data,
        status ? 'Selected categories activated' : 'Selected categories deactivated',
      );
      setSelectedIds([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Bulk toggle failed'));
    }
  };

  const runBulkRestore = async () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one category');
      return;
    }

    try {
      const result = await bulkRestore({ ids: selectedIds }).unwrap();
      reportBulkResult(result.data, 'Bulk restore completed');
      setSelectedIds([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Bulk restore failed'));
    }
  };

  const confirmBulkDelete = async () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one category');
      return;
    }
    const ok = await confirm({
      title: `Delete ${selectedIds.length} ${selectedIds.length === 1 ? 'category' : 'categories'}?`,
      message:
        'They move to the Deleted tab and can be restored. Categories that still have active subcategories are skipped.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      const result = await bulkDelete({ ids: selectedIds }).unwrap();
      reportBulkResult(result.data, 'Bulk delete completed');
      setSelectedIds([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Bulk delete failed'));
    }
  };

  const tabs = [
    { id: 'tree', label: 'All categories', icon: 'tag' },
    { id: 'deleted', label: 'Deleted', icon: 'trash' },
    { id: 'analytics', label: 'Overview', icon: 'dashboard' },
  ] as const;

  const listToolbar = (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[14rem] flex-1">
        <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
        <FormInput
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search name, slug or translated title"
          aria-label="Search categories"
          className="pl-9"
        />
      </div>
      <ActionDropdown
        label={selectedIds.length > 0 ? `${selectedIds.length} selected` : 'Bulk actions'}
        disabled={selectedIds.length === 0 || isBusy}
        items={
          tab === 'tree'
            ? [
                { label: 'Activate selected', icon: 'checkCircle', onClick: () => void runBulkToggle(true) },
                { label: 'Deactivate selected', icon: 'eye', onClick: () => void runBulkToggle(false) },
                { label: 'Delete selected', icon: 'trash', variant: 'danger', onClick: () => void confirmBulkDelete() },
              ]
            : [{ label: 'Restore selected', icon: 'refresh', variant: 'success', onClick: () => void runBulkRestore() }]
        }
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Main categories, subcategories and deeper levels. Main categories need an image for the shop menu."
        actions={
          <EditOnly>
          <Button icon="plus" onClick={() => openCreateModal()}>
            Add category
          </Button>
          </EditOnly>
        }
      />

      <div role="tablist" aria-label="Category views" className="flex gap-1 border-b border-border-default">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setSelectedIds([]);
                setPage(1);
              }}
              className={`-mb-px inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                active ? 'border-accent text-heading' : 'border-transparent text-secondary-text hover:border-border-strong hover:text-heading'
              }`}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'analytics' && <CategoryAnalyticsPanel />}

      {tab === 'tree' &&
        (isLoading ? (
          <TableSkeleton columns={6} label="Loading categories…" />
        ) : isError ? (
          <Alert
            tone="danger"
            title="Categories could not be loaded"
            action={
              <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          >
            {getErrorMessage(error, 'Check that the backend is running.')}
          </Alert>
        ) : (
          <CategoryTreeTable
            tree={tree}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onEdit={openEditModal}
            onAddChild={(category) => openCreateModal(category._id)}
            onDelete={handleDelete}
            onToggleStatus={handleToggleStatus}
            disabled={isBusy}
            expandAll={Boolean(search)}
            toolbar={listToolbar}
            footer={<Pagination page={page} total={listTotal} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="main categories" />}
            empty={
              search ? (
                <EmptyState compact icon="search" title={`No categories match “${search}”`} />
              ) : (
                <EmptyState
                  compact
                  icon="tag"
                  title="No categories yet"
                  description="Start with a main category such as Jute bags or Seagrass décor."
                  action={
                    <Button size="sm" icon="plus" onClick={() => openCreateModal()}>
                      Add category
                    </Button>
                  }
                />
              )
            }
          />
        ))}

      {tab === 'deleted' &&
        (isDeletedLoading ? (
          <TableSkeleton columns={6} label="Loading deleted categories…" />
        ) : (
          <CategoryTreeTable
            tree={deletedTree}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
            onToggleSelectAll={toggleSelectAll}
            onEdit={openEditModal}
            onDelete={handleDelete}
            onRestore={handleRestore}
            onToggleStatus={handleToggleStatus}
            disabled={isBusy}
            showRestore
            expandAll={Boolean(search)}
            toolbar={listToolbar}
            footer={<Pagination page={page} total={deletedTotal} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="categories" />}
            empty={<EmptyState compact icon="trash" title="Nothing deleted" description="Deleted categories can be restored from here." />}
          />
        ))}

      <Modal
        open={modalOpen}
        title={editingCategory ? `Edit “${editingCategory.name}”` : createParentId ? 'Add subcategory' : 'Add category'}
        onClose={closeModal}
        size="lg"
        closeOnBackdrop={false}
      >
        <CategoryForm
          key={editingCategory?._id ?? `new-${createParentId}`}
          parentOptions={parentOptions}
          excludedParentIds={excludedParentIds}
          currentId={editingCategory?._id}
          defaultValues={
            editingCategory
              ? categoryToFormValues(editingCategory)
              : createParentId
                ? { parentCategory: createParentId }
                : undefined
          }
          onSubmit={editingCategory ? handleUpdate : handleCreate}
          onCancel={closeModal}
          isSubmitting={isCreating || isUpdating}
          submitLabel={editingCategory ? 'Save changes' : 'Create category'}
        />
      </Modal>

      <DeleteCategoryDialog
        category={deleteTarget}
        reassignOptions={parentOptions}
        busy={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function DeleteCategoryDialog({
  category,
  reassignOptions,
  busy,
  onCancel,
  onConfirm,
}: {
  category: Category | null;
  reassignOptions: Array<Category & { depth?: number }>;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (category: Category, reassignTo?: string) => void | Promise<void>;
}) {
  const [reassignTo, setReassignTo] = useState('');
  useEffect(() => setReassignTo(''), [category?._id]);
  const productCount = category?.productCount ?? 0;
  const options = reassignOptions.filter((item) => item._id !== category?._id);

  return (
    <Modal
      open={Boolean(category)}
      title={`Delete “${category?.name ?? ''}”?`}
      description="It moves to the Deleted tab and can be restored later."
      onClose={onCancel}
      size="sm"
      role="alertdialog"
      closeOnBackdrop={false}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} data-autofocus>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} loadingText="Deleting…" onClick={() => category && void onConfirm(category, reassignTo || undefined)}>
            Delete category
          </Button>
        </>
      }
    >
      {productCount > 0 ? (
        <div className="space-y-3">
          <Alert tone="warning">
            {productCount} {productCount === 1 ? 'product is' : 'products are'} in this category.
          </Alert>
          <FormField label="Move its products to" hint="Optional. Leave as is to keep them where they are.">
            <CategoryCascadeSelect
              nodes={buildCategoryTree(options)}
              value={reassignTo}
              onChange={setReassignTo}
              noneLabel="Do not move products"
              anyChildLabel={(parent) => `Into ${parent.name} itself`}
              className="grid gap-3"
            />
          </FormField>
        </div>
      ) : (
        <p className="text-sm text-secondary-text">This category has no products.</p>
      )}
    </Modal>
  );
}
