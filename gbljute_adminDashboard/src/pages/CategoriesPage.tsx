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
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { FormInput } from '@/components/forms/FormInput';
import {
  CategoryForm,
  categoryToFormValues,
  formValuesToCreatePayload,
  formValuesToUpdatePayload,
  type CategoryFormValues,
} from '@/components/categories/CategoryForm';
import { CategoryTreeTable } from '@/components/categories/CategoryTreeTable';
import { CategoryAnalyticsPanel } from '@/components/categories/CategoryAnalyticsPanel';
import { DeleteConfirmToast } from '@/components/categories/DeleteConfirmToast';
import {
  buildCategoryTree,
  collectDescendantIds,
  filterCategoryTree,
  flattenTree,
} from '@/components/categories/categoryTree';

const PAGE_SIZE = 8;

type Tab = 'tree' | 'deleted' | 'analytics';

const confirmToastOptions = {
  autoClose: false as const,
  closeOnClick: false,
  draggable: false,
  closeButton: false,
  className: '!w-[22rem] !max-w-[90vw]',
};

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

  const { data, isLoading, isError, error } = useGetAllCategoriesQuery(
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

  const handleDelete = (category: Category) => {
    const toastId = `delete-category-${category._id}`;
    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title={`Delete “${category.name}”?`}
          message="This is a soft delete. You can restore it later from the Deleted tab."
          reassignOptions={
            (category.productCount ?? 0) > 0
              ? parentOptions.filter((item) => item._id !== category._id)
              : undefined
          }
          onConfirm={async (reassignTo) => {
            try {
              await softDelete({
                id: category._id,
                body: reassignTo ? { reassignTo } : {},
              }).unwrap();
              toast.success('Category deleted successfully');
              setSelectedIds((ids) => ids.filter((id) => id !== category._id));
              closeToast?.();
            } catch (error) {
              toast.error(getErrorMessage(error, 'Failed to delete category'));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId },
    );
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

  const confirmBulkDelete = () => {
    if (selectedIds.length === 0) {
      toast.error('Select at least one category');
      return;
    }

    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title={`Delete ${selectedIds.length} categories?`}
          message="This is a soft delete. Categories with active children cannot be deleted until those children are removed."
          confirmLabel="Confirm bulk delete"
          onConfirm={async () => {
            try {
              const result = await bulkDelete({ ids: selectedIds }).unwrap();
              reportBulkResult(result.data, 'Bulk delete completed');
              setSelectedIds([]);
              closeToast?.();
            } catch (error) {
              toast.error(getErrorMessage(error, 'Bulk delete failed'));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId: 'bulk-delete-categories' },
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-page-title">Categories</h2>
          <p className="text-page-subtitle">
            Nested main categories, subcategories, and child categories. Main categories should include an image for the shop menu.
          </p>
        </div>
        <button type="button" onClick={() => openCreateModal()} className="btn-primary">
          Add Category
        </button>
      </div>

      <div className="flex gap-2">
        {(['tree', 'deleted', 'analytics'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => {
              setTab(item);
              setSelectedIds([]);
              setPage(1);
            }}
            className={tab === item ? 'btn-primary' : 'btn-secondary'}
          >
            {item === 'tree' ? 'Tree' : item === 'deleted' ? 'Deleted' : 'Analytics'}
          </button>
        ))}
      </div>

      {tab !== 'analytics' && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-[16rem] flex-1">
            <FormInput
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name, slug, English or Spanish title"
              aria-label="Search categories"
            />
          </div>
          <ActionDropdown
            label={selectedIds.length > 0 ? `Bulk actions (${selectedIds.length})` : 'Bulk actions'}
            disabled={selectedIds.length === 0 || isBusy}
            items={
              tab === 'tree'
                ? [
                    {
                      label: 'Activate selected',
                      variant: 'success',
                      onClick: () => void runBulkToggle(true),
                    },
                    {
                      label: 'Deactivate selected',
                      onClick: () => void runBulkToggle(false),
                    },
                    {
                      label: 'Delete selected',
                      variant: 'danger',
                      onClick: confirmBulkDelete,
                    },
                  ]
                : [
                    {
                      label: 'Restore selected',
                      variant: 'success',
                      onClick: () => void runBulkRestore(),
                    },
                  ]
            }
          />
        </div>
      )}

      {tab === 'analytics' && <CategoryAnalyticsPanel />}

      {tab === 'tree' && (
        <>
          {isLoading && <p className="text-secondaryText">Loading categories...</p>}
          {isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-error">
              {getErrorMessage(error, 'Failed to load categories.')}
            </div>
          )}
          {!isLoading && !isError && (
            <>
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
              />
              <Pagination page={page} total={listTotal} limit={PAGE_SIZE} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      {tab === 'deleted' && (
        <>
          {isDeletedLoading && <p className="text-secondaryText">Loading deleted categories...</p>}
          {!isDeletedLoading && (
            <>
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
              />
              <Pagination page={page} total={deletedTotal} limit={PAGE_SIZE} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        title={editingCategory ? 'Edit Category' : 'Add Category / Subcategory'}
        onClose={closeModal}
        size="lg"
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
          submitLabel={editingCategory ? 'Update Category' : 'Create Category'}
        />
      </Modal>
    </div>
  );
}
