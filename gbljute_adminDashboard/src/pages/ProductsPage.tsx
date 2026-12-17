import { ProductCsvImport } from "@/components/products/ProductCsvImport";
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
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
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { Modal } from '@/components/ui/Modal';
import { Pagination } from '@/components/ui/Pagination';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormSelect } from '@/components/forms/FormInput';
import { DeleteConfirmToast } from '@/components/categories/DeleteConfirmToast';
import { buildCategoryTree, flattenTree } from '@/components/categories/categoryTree';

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

const confirmToastOptions = {
  autoClose: false as const,
  closeOnClick: false,
  draggable: false,
  closeButton: false,
  className: '!w-[22rem] !max-w-[90vw]',
};

export function ProductsPage() {
  const navigate = useNavigate();
  const publicSiteUrl = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.replace(/\/$/, "");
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
  const categoryOptions = useMemo(
    () =>
      flattenTree(categoryTree).map((item) => ({
        value: String(item._id),
        label: `${item.depth > 0 ? `${'— '.repeat(item.depth)}` : ''}${item.name}`,
        description: item.depth === 0 ? 'Main category' : `Subcategory · level ${item.depth + 1}`,
      })),
    [categoryTree],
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

  const { data, isLoading, isError } = search ? searchQuery : listQuery;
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

  const handleDelete = (product: CatalogProduct) => {
    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title={`Delete “${productDisplayName(product)}”?`}
          message="This permanently removes the product from the catalog."
          onConfirm={async () => {
            try {
              await deleteProduct(product._id).unwrap();
              toast.success('Product deleted successfully');
              closeToast?.();
            } catch (error) {
              toast.error(getErrorMessage(error, 'Failed to delete product'));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId: `delete-product-${product._id}` },
    );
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

  return (
    <div className="space-y-6 bg-[var(--bg-base)] text-[var(--text-primary)]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-page-title">Products</h2>
          <p className="text-page-subtitle">
            Search, filter, and manage catalog products. Inactive products stay visible under All or Inactive.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {publicSiteUrl && <><a href={`${publicSiteUrl}/catalogue`} target="_blank" rel="noopener noreferrer" className="btn-secondary">View E-Catalogue</a><a href={`${publicSiteUrl}/api/v1/catalogue/pdf`} target="_blank" rel="noopener noreferrer" className="btn-secondary">Download catalogue PDF</a></>}
          <Link to="/products/new" className="btn-primary">Add Product</Link>
        </div>
      </div>

      <ProductCsvImport />
      <div className="flex gap-2">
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
            onClick={() => {
              setStatusFilter(item.id);
              setPage(1);
            }}
            className={statusFilter === item.id ? 'btn-primary' : 'btn-secondary'}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="md:col-span-2">
          <FormInput
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, description, slug"
            aria-label="Search products"
          />
        </div>
        <AnimatedSelect
          aria-label="Filter by category"
          value={category}
          onChange={(value) => {
            setCategory(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All categories', description: 'Show every product' },
            ...categoryOptions,
          ]}
        />
        <FormInput
          type="number"
          min="0"
          step="0.01"
          value={minPrice}
          onChange={(event) => {
            setMinPrice(event.target.value);
            setPage(1);
          }}
          placeholder="Min €"
          aria-label="Minimum price"
        />
        <FormInput
          type="number"
          min="0"
          step="0.01"
          value={maxPrice}
          onChange={(event) => {
            setMaxPrice(event.target.value);
            setPage(1);
          }}
          placeholder="Max €"
          aria-label="Maximum price"
        />
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-base)] p-3">
          <p className="text-sm font-medium text-[var(--text-heading)]">{selectedIds.length} selected</p>
          <button
            type="button"
            className="btn-secondary"
            disabled={isBulkUpdating}
            onClick={() => void handleBulkNewArrival(true)}
          >
            Mark as New Arrival
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={isBulkUpdating}
            onClick={() => void handleBulkNewArrival(false)}
          >
            Remove New Arrival
          </button>
        </div>
      )}

      {isLoading && <p className="text-secondaryText">Loading products...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-error">
          Failed to load products.
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <div className="surface-table !overflow-visible">
            <table className="min-w-full text-sm">
              <thead className="bg-surface-foreground text-left text-secondaryText">
                <tr>
                  <th className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                      aria-label="Select all products"
                    />
                  </th>
                  <th className="px-4 py-3 font-medium">Product</th>
                  <th className="px-4 py-3 font-medium">Item code</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Sales</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 font-medium">New arrival</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-8 text-center text-secondaryText">
                      No products found
                    </td>
                  </tr>
                ) : (
                  products.map((product) => {
                    const thumb = productImageSrc(product.images?.[0]);
                    const newArrival = isNewArrivalFlag(product);
                    return (
                      <tr key={product._id} className="border-t border-borderDefault">
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(product._id)}
                            onChange={() => toggleSelected(product._id)}
                            aria-label={`Select ${productDisplayName(product)}`}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            {thumb ? (
                              <img
                                src={thumb}
                                alt={productDisplayName(product)}
                                className="h-10 w-10 rounded object-cover"
                              />
                            ) : (
                              <div className="h-10 w-10 rounded bg-surface-foreground" />
                            )}
                            <div>
                              <p className="font-medium text-heading">{productDisplayName(product)}</p>
                              {publicSiteUrl && product.isActive && product.lifecycle !== "draft" && product.lifecycle !== "archived" && product.variants?.[0]?.sku && <a href={`${publicSiteUrl}/catalogue/variants/${encodeURIComponent(product.variants[0].sku)}`} target="_blank" rel="noopener noreferrer" className="text-xs underline">Public preview</a>}
                              <p className="text-xs text-mutedText">
                                {product.isFeatured ? 'Featured · ' : ''}
                                {product.averageRating.toFixed(1)} ({product.totalReviews})
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-primaryText">{product.itemCode || '—'}</td>
                        <td className="px-4 py-3 text-primaryText">{product.sku || product.variants?.[0]?.sku || '—'}</td>
                        <td className="px-4 py-3 text-primaryText">{productCategoryLabel(product)}</td>
                        <td className="px-4 py-3 text-primaryText">
                          {formatPrice(product.basePrice)}
                          {product.discountPrice ? (
                            <span className="ml-2 text-xs text-accent">{formatPrice(product.discountPrice)}</span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-medium text-[var(--text-heading)]">
                          {product.salesCount ?? 0}
                        </td>
                        <td className="px-4 py-3 text-primaryText">{product.stock ?? 0}</td>
                        <td className="px-4 py-3">
                          <NewArrivalSwitch
                            checked={newArrival}
                            disabled={isTogglingArrival}
                            label={`${newArrival ? 'Remove' : 'Mark'} ${productDisplayName(product)} as new arrival`}
                            onChange={(next) => void handleToggleNewArrival(product, next)}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-medium ${
                              product.isActive
                                ? 'bg-accent-muted text-accent'
                                : 'bg-surface-foreground text-mutedText'
                            }`}
                          >
                            {product.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              className="btn-secondary whitespace-nowrap px-3 py-1.5 text-xs"
                              onClick={() => navigate(`/products/${product._id}/edit`)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-secondary whitespace-nowrap px-3 py-1.5 text-xs"
                              onClick={() => setDiscountProduct(product)}
                            >
                              Set Discount
                            </button>
                            <ActionDropdown
                              items={[
                                { label: 'View', onClick: () => navigate(`/products/${product._id}`) },
                                { label: 'Edit', onClick: () => navigate(`/products/${product._id}/edit`) },
                                {
                                  label: product.isFeatured ? 'Unfeature' : 'Feature',
                                  onClick: () => void handleToggle(product, 'isFeatured', !product.isFeatured),
                                },
                                {
                                  label: product.isActive ? 'Deactivate' : 'Activate',
                                  onClick: () => void handleToggle(product, 'isActive', !product.isActive),
                                },
                                {
                                  label: 'Delete',
                                  variant: 'danger',
                                  onClick: () => handleDelete(product),
                                },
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
          </div>
          <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} />
        </>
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
        checked ? 'bg-[var(--accent-primary)]' : 'bg-[var(--border-default)]'
      } disabled:opacity-50`}
    >
      <span
        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[var(--bg-base)] shadow transition ${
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
    <Modal open={Boolean(product)} title="Set discount" onClose={onClose}>
      {product ? (
        <form className="space-y-4 text-[var(--text-primary)]" onSubmit={handleSubmit(onSubmit)}>
          <p className="text-sm text-[var(--text-secondary)]">
            Apply a catalog discount to {productDisplayName(product)}.
          </p>
          <FormField label="Type" error={errors.type?.message} required>
            <FormSelect error={Boolean(errors.type)} {...register('type')}>
              <option value="percentage">Percentage</option>
              <option value="flat">Flat amount</option>
              <option value="none">None</option>
            </FormSelect>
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
          <FormField label="Expiration Date" error={errors.endDate?.message}>
            <FormInput type="date" error={Boolean(errors.endDate)} {...register('endDate')} />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={isLoading}>
              {isLoading ? 'Saving...' : 'Save discount'}
            </button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}
