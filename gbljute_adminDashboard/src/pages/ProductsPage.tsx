import { ProductExcelImport } from "@/components/products/ProductExcelImport";
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { z } from 'zod';
import {
  useDeleteProductMutation,
  useGetAllCategoriesQuery,
  useGetProductsQuery,
  useSearchProductsQuery,
  useUpdateProductMutation,
} from '@/services/api';
import {
  useApplyProductDiscountMutation,
  useBulkToggleNewArrivalMutation,
  useToggleNewArrivalMutation,
  type DiscountType,
} from '@/services/api/endpoints/productsApi';
import type { Product, ProductsQueryParams } from '@/types';
import { getErrorMessage } from '@/utils';
import {
  formatPrice,
  productCategoryLabel,
  productDisplayName,
  productImageSrc,
} from '@/utils/product';
import {
  ActionDropdown,
  Alert,
  HeadlessSelect,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  Pagination,
  TableContainer,
  TableSkeleton,
  buttonClass,
  useConfirm,
} from '@/components/ui';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { publicSiteUrl } from '@/config/navigation';
import { buildCategoryTree } from '@/components/categories/categoryTree';
import { CategoryCascadeSelect } from '@/components/categories/CategoryCascadeSelect';
import { EditOnly, useReadOnly } from '@/components/auth/ReadOnly';

const PAGE_SIZE = 8;

type StatusFilter = 'all' | 'active' | 'inactive';

type CatalogProduct = Product & {
  salesCount?: number;
  isNewArrival?: boolean;
  discount?: {
    type?: DiscountType;
    value?: number;
    discountPrice?: number;
    isActive?: boolean;
    startDate?: string;
    endDate?: string;
  };
};

const toPositiveNumber = (value: string): number | undefined => {
  const amount = Number(value);
  return value.trim() && amount > 0 ? amount : undefined;
};

const isNewArrivalFlag = (product: CatalogProduct) => product.isNewArrival ?? true;

const toDateInputValue = (value?: string) => (value ? value.slice(0, 10) : '');

const discountFormSchema = z
  .object({
    type: z.enum(['percentage', 'flat', 'none']),
    value: z.coerce.number().min(0, 'Value cannot be negative'),
    endDate: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== 'none' && data.value <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'Enter a discount value greater than 0',
      });
    }
    if (data.type === 'percentage' && data.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'Percentage cannot exceed 100',
      });
    }
  });

type DiscountFormValues = z.infer<typeof discountFormSchema>;

export function ProductsPage() {
  const readOnly = useReadOnly();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [discountProduct, setDiscountProduct] = useState<CatalogProduct | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: categoryData } = useGetAllCategoriesQuery({
    page: 1,
    limit: 100,
    includeInactive: true,
  });
  const categoryTree = useMemo(
    () =>
      buildCategoryTree(
        (categoryData?.data.data ?? []).map((item) => ({ ...item, _id: String(item._id) })),
      ),
    [categoryData],
  );

  const query: ProductsQueryParams = {
    page,
    limit: PAGE_SIZE,
    category: category || undefined,
    minPrice: toPositiveNumber(minPrice),
    maxPrice: toPositiveNumber(maxPrice),
    isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
    includeInactive: statusFilter === 'all' ? true : undefined,
  };

  const listQuery = useGetProductsQuery(query, { skip: Boolean(search), refetchOnMountOrArgChange: true });
  const searchQuery = useSearchProductsQuery(
    { ...query, search },
    { skip: !search, refetchOnMountOrArgChange: true },
  );

  const { data, isLoading, isFetching, isError, refetch } = search ? searchQuery : listQuery;
  const [deleteProduct] = useDeleteProductMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [toggleNewArrival, { isLoading: isTogglingArrival }] = useToggleNewArrivalMutation();
  const [bulkToggleNewArrival, { isLoading: isBulkUpdating }] = useBulkToggleNewArrivalMutation();

  const products = (data?.data.data ?? []) as CatalogProduct[];
  const total = data?.data.total ?? 0;
  const pageIds = products.map((product) => product._id);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  useEffect(() => {
    setSelectedIds([]);
  }, [page, search, category, statusFilter, minPrice, maxPrice]);

  const handleDelete = async (product: CatalogProduct) => {
    const ok = await confirm({
      title: `Delete “${productDisplayName(product)}”?`,
      message: 'This permanently removes the product from the catalogue. To hide it instead, deactivate it.',
      confirmLabel: 'Delete product',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteProduct(product._id).unwrap();
      toast.success('Product deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete product'));
    }
  };

  const handleToggle = async (product: CatalogProduct, field: 'isActive' | 'isFeatured', value: boolean) => {
    try {
      await updateProduct({ id: product._id, body: { [field]: value } }).unwrap();
      toast.success(
        field === 'isActive'
          ? value
            ? 'Product activated'
            : 'Product deactivated'
          : value
            ? 'Marked as featured'
            : 'Removed from featured',
      );
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update product'));
    }
  };

  const handleToggleNewArrival = async (product: CatalogProduct, nextValue: boolean) => {
    try {
      await toggleNewArrival({ id: product._id, isNewArrival: nextValue }).unwrap();
      toast.success(nextValue ? 'Marked as new arrival' : 'Removed from new arrivals');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update new arrival'));
    }
  };

  const handleBulkNewArrival = async (isNewArrival: boolean) => {
    if (selectedIds.length === 0) return;
    try {
      await bulkToggleNewArrival({ ids: selectedIds, isNewArrival }).unwrap();
      toast.success(
        isNewArrival
          ? `Marked ${selectedIds.length} product(s) as new arrival`
          : `Removed new arrival from ${selectedIds.length} product(s)`,
      );
      setSelectedIds([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to update new arrivals'));
    }
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : pageIds);
  };

  const filtersActive = Boolean(search || category || minPrice || maxPrice || statusFilter !== 'all');
  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setStatusFilter('all');
    setPage(1);
  };
  const publicPreviewUrl = (product: CatalogProduct) =>
    publicSiteUrl && product.isActive && product.lifecycle !== 'draft' && product.lifecycle !== 'archived' && product.variants?.[0]?.sku
      ? `${publicSiteUrl}/catalogue/variants/${encodeURIComponent(product.variants[0].sku)}`
      : null;

  const toolbar = selectedIds.length > 0 ? (
    <div className="flex w-full flex-wrap items-center gap-2" role="region" aria-label="Bulk actions">
      <p className="mr-2 text-sm font-medium text-heading">
        {selectedIds.length} selected
      </p>
      <Button variant="secondary" size="sm" icon="star" disabled={isBulkUpdating} onClick={() => void handleBulkNewArrival(true)}>
        Mark as new arrival
      </Button>
      <Button variant="secondary" size="sm" disabled={isBulkUpdating} onClick={() => void handleBulkNewArrival(false)}>
        Remove new arrival
      </Button>
      <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setSelectedIds([])}>
        Clear selection
      </Button>
    </div>
  ) : (
    <div className="flex w-full flex-col gap-3">
    <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center">
      <div role="radiogroup" aria-label="Status" className="inline-flex shrink-0 rounded-lg border border-border-default bg-muted p-0.5">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'active', label: 'Active' },
            { id: 'inactive', label: 'Inactive' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={statusFilter === item.id}
            onClick={() => {
              setStatusFilter(item.id);
              setPage(1);
            }}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              statusFilter === item.id ? 'bg-surface-card text-heading shadow-sm ring-1 ring-border-default' : 'text-secondary-text hover:text-heading'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
        <FormInput
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search name, description or slug"
          aria-label="Search products"
          className="pl-9"
        />
      </div>
      <fieldset className="flex items-center gap-1.5">
        <legend className="sr-only">Price range (EUR)</legend>
        <FormInput
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={minPrice}
          onChange={(event) => {
            setMinPrice(event.target.value);
            setPage(1);
          }}
          placeholder="Min €"
          aria-label="Minimum price"
          className="w-24"
        />
        <span aria-hidden="true" className="text-muted-text">–</span>
        <FormInput
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          value={maxPrice}
          onChange={(event) => {
            setMaxPrice(event.target.value);
            setPage(1);
          }}
          placeholder="Max €"
          aria-label="Maximum price"
          className="w-24"
        />
      </fieldset>
      {filtersActive && (
        <Button variant="ghost" size="sm" icon="x" onClick={clearFilters} className="shrink-0">
          Clear
        </Button>
      )}
    </div>
      <CategoryCascadeSelect
        compact
        itemClassName="w-full sm:w-56"
        nodes={categoryTree}
        value={category}
        onChange={(value) => {
          setCategory(value);
          setPage(1);
        }}
        noneLabel="All categories"
      />
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description="Search, filter and manage the catalogue. Inactive products stay listed under All and Inactive."
        actions={
          <>
            {publicSiteUrl && (
              <ActionDropdown
                label="Catalogue"
                items={[
                  { label: 'View e-catalogue', icon: 'externalLink', onClick: () => window.open(`${publicSiteUrl}/catalogue`, '_blank', 'noopener') },
                  { label: 'Download catalogue PDF', icon: 'download', onClick: () => window.open(`${publicSiteUrl}/api/v1/catalogue/pdf`, '_blank', 'noopener') },
                ]}
              />
            )}
            <EditOnly>
            <ProductExcelImport />
            <Link to="/products/new" className={buttonClass('primary')}>
              <Icon name="plus" size={16} /> Add product
            </Link>
            </EditOnly>
          </>
        }
      />

      {isLoading ? (
        <TableSkeleton columns={7} label="Loading products…" />
      ) : isError ? (
        <Alert
          tone="danger"
          title="Products could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        >
          Check your connection or that the backend is running.
        </Alert>
      ) : (
        <TableContainer
          label="Products"
          toolbar={toolbar}
          footer={<Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="products" />}
          className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}
        >
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col" className="w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all products on this page" />
                </th>
                <th scope="col">Product</th>
                <th scope="col">Category</th>
                <th scope="col" className="text-right">Price</th>
                <th scope="col" className="text-right">Sold</th>
                <th scope="col" className="text-right">Stock</th>
                <th scope="col">New arrival</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={9} className="!p-0">
                    {filtersActive ? (
                      <EmptyState
                        compact
                        icon="search"
                        title="No products match these filters"
                        description="Try a different search or clear the filters."
                        action={<Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>}
                      />
                    ) : (
                      <EmptyState
                        compact
                        icon="package"
                        title="No products yet"
                        description="Add your first product or import a CSV file."
                        action={
                          <EditOnly>
                            <Link to="/products/new" className={buttonClass('primary', 'sm')}>
                              <Icon name="plus" size={14} /> Add product
                            </Link>
                          </EditOnly>
                        }
                      />
                    )}
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const thumb = productImageSrc(product.images?.[0]);
                  const newArrival = isNewArrivalFlag(product);
                  const name = productDisplayName(product);
                  const sku = product.sku || product.variants?.[0]?.sku;
                  // Show the item code and SKU once when they are the same value.
                  const codes = [...new Set([product.itemCode, sku].map((code) => code?.trim()).filter(Boolean))].join(' · ');
                  const preview = publicPreviewUrl(product);
                  const selected = selectedIds.includes(product._id);
                  const stock = product.stock ?? 0;
                  return (
                    <tr key={product._id} className={selected ? '[&>td]:!bg-accent-muted/60' : ''}>
                      <td>
                        <input type="checkbox" checked={selected} onChange={() => toggleSelected(product._id)} aria-label={`Select ${name}`} />
                      </td>
                      <td className="min-w-64">
                        <div className="flex items-center gap-3">
                          {thumb ? (
                            <img src={thumb} alt="" loading="lazy" className="h-12 w-10 shrink-0 rounded-md border border-border-default object-cover" />
                          ) : (
                            <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-surface-foreground text-muted-text">
                              <Icon name="image" size={16} />
                            </span>
                          )}
                          <div className="min-w-0 max-w-72 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:thin]">
                            <Link to={`/products/${product._id}/edit`} className="block font-medium text-heading hover:underline" title={name}>
                              {name}
                            </Link>
                            <p className="text-xs text-muted-text">
                              {codes || 'No code'}
                              {product.totalReviews > 0 && <> · ★ {product.averageRating.toFixed(1)} ({product.totalReviews})</>}
                            </p>
                            {product.isFeatured && (
                              <Badge tone="jute" icon="star" className="mt-1">
                                Featured
                              </Badge>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">{productCategoryLabel(product)}</td>
                      <td className="whitespace-nowrap text-right tabular-nums">
                        {product.discountPrice ? (
                          <>
                            <span className="font-medium text-heading">{formatPrice(product.discountPrice)}</span>
                            <span className="ml-1.5 text-xs text-muted-text line-through">{formatPrice(product.basePrice)}</span>
                          </>
                        ) : (
                          <span className="font-medium text-heading">{formatPrice(product.basePrice)}</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums">{product.salesCount ?? 0}</td>
                      <td className={`text-right tabular-nums ${stock === 0 ? 'font-medium text-error' : ''}`}>
                        {stock === 0 ? 'Out' : stock}
                      </td>
                      <td>
                        <NewArrivalSwitch
                          checked={newArrival}
                          disabled={isTogglingArrival || readOnly}
                          label={`New arrival: ${name}`}
                          onChange={(next) => void handleToggleNewArrival(product, next)}
                        />
                      </td>
                      <td>
                        <Badge tone={product.isActive ? 'success' : 'neutral'} dot>
                          {product.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-0.5">
                          <EditOnly><IconButton icon="pencil" label={`Edit ${name}`} size="sm" onClick={() => navigate(`/products/${product._id}/edit`)} /></EditOnly>
                          <ActionDropdown
                            iconOnly
                            label={`More actions for ${name}`}
                            items={[
                              { label: 'View details', icon: 'eye', onClick: () => navigate(`/products/${product._id}`) },
                              { label: 'Duplicate', icon: 'copy', hidden: readOnly, onClick: () => navigate(`/products/new?duplicate=${product._id}`) },
                              { label: 'Set discount', icon: 'tag', onClick: () => setDiscountProduct(product) },
                              {
                                label: product.isFeatured ? 'Remove from featured' : 'Mark as featured',
                                icon: 'star',
                                onClick: () => void handleToggle(product, 'isFeatured', !product.isFeatured),
                              },
                              {
                                label: product.isActive ? 'Deactivate' : 'Activate',
                                icon: product.isActive ? 'eye' : 'checkCircle',
                                onClick: () => void handleToggle(product, 'isActive', !product.isActive),
                              },
                              {
                                label: 'Open on website',
                                icon: 'externalLink',
                                hidden: !preview,
                                onClick: () => preview && window.open(preview, '_blank', 'noopener'),
                              },
                              { label: 'Delete', icon: 'trash', variant: 'danger', onClick: () => void handleDelete(product) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableContainer>
      )}

      <DiscountModal product={discountProduct} onClose={() => setDiscountProduct(null)} />
    </div>
  );
}

function NewArrivalSwitch({
  checked,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
        checked ? 'bg-accent' : 'bg-border-strong'
      } disabled:opacity-50`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

function DiscountModal({
  product,
  onClose,
}: {
  product: CatalogProduct | null;
  onClose: () => void;
}) {
  const [applyDiscount, { isLoading }] = useApplyProductDiscountMutation();
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<DiscountFormValues>({
    resolver: zodResolver(discountFormSchema),
    defaultValues: {
      type: 'percentage',
      value: 0,
      endDate: '',
    },
  });

  const discountType = watch('type');

  useEffect(() => {
    if (!product) return;
    reset({
      type: product.discount?.type ?? 'percentage',
      value: product.discount?.value ?? 0,
      endDate: toDateInputValue(product.discount?.endDate),
    });
  }, [product, reset]);

  const onSubmit = async (values: DiscountFormValues) => {
    if (!product) return;
    try {
      await applyDiscount({
        id: product._id,
        body: {
          type: values.type,
          value: values.type === 'none' ? 0 : values.value,
          isActive: values.type !== 'none',
          endDate: values.endDate || undefined,
        },
      }).unwrap();
      toast.success(values.type === 'none' ? 'Discount cleared' : 'Discount updated');
      onClose();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to set discount'));
    }
  };

  return (
    <Modal open={Boolean(product)} title="Set discount" onClose={onClose} size="sm">
      {product ? (
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <p className="text-sm text-secondary-text">
            Applies to <span className="font-medium text-heading">{productDisplayName(product)}</span> everywhere it is sold.
          </p>
          <FormField label="Type" error={errors.type?.message} required>
            <Controller
              name="type"
              control={control}
              render={({ field }) => (
                <HeadlessSelect
                  aria-label="Discount type"
                  value={field.value}
                  onChange={field.onChange}
                  error={Boolean(errors.type)}
                  options={[
                    { value: 'percentage', label: 'Percentage' },
                    { value: 'flat', label: 'Flat amount' },
                    { value: 'none', label: 'None' },
                  ]}
                />
              )}
            />
          </FormField>
          <FormField label="Value" error={errors.value?.message} required={discountType !== 'none'}>
            <FormInput
              type="number"
              min="0"
              step="0.01"
              disabled={discountType === 'none'}
              error={Boolean(errors.value)}
              {...register('value')}
            />
          </FormField>
          <FormField label="Ends on" hint="Leave empty to keep the discount until you remove it." error={errors.endDate?.message}>
            <FormInput type="date" error={Boolean(errors.endDate)} {...register('endDate')} />
          </FormField>
          <div className="flex justify-end gap-2 border-t border-border-default pt-4">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={isLoading} loadingText="Saving…">
              Save discount
            </Button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}
