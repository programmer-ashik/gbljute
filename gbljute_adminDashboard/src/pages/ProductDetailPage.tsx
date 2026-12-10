import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  useDeleteProductMutation,
  useGetProductByIdQuery,
} from "@/services/api";
import type { ProductImage } from "@/types";
import { getErrorMessage } from "@/utils";
import {
  formatPrice,
  productCategoryLabel,
  productDisplayName,
  productImageSrc,
} from "@/utils/product";
import { DeleteConfirmToast } from "@/components/categories/DeleteConfirmToast";
import { ProductStockPanel } from "@/components/products/ProductStockPanel";

const confirmToastOptions = {
  autoClose: false as const,
  closeOnClick: false,
  draggable: false,
  closeButton: false,
  className: "!w-[22rem] !max-w-[90vw]",
};

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useGetProductByIdQuery(
    { id },
    { skip: !id },
  );
  const [deleteProduct] = useDeleteProductMutation();
  const product = data?.data;
  console.log(product);
  const handleDelete = () => {
    if (!product) return;
    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title={`Delete “${productDisplayName(product)}”?`}
          message='This permanently removes the product from the catalog.'
          onConfirm={async () => {
            try {
              await deleteProduct(product._id).unwrap();
              toast.success("Product deleted successfully");
              closeToast?.();
              navigate("/products");
            } catch (error) {
              toast.error(getErrorMessage(error, "Failed to delete product"));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId: `delete-product-${product._id}` },
    );
  };

  if (isLoading) {
    return <p className='text-secondaryText'>Loading product...</p>;
  }

  if (isError || !product) {
    return (
      <div className='rounded-xl border border-red-200 bg-red-50 p-4 text-error'>
        Product not found.
      </div>
    );
  }

  const images = product.images ?? [];

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div>
          <h2 className='text-page-title'>{productDisplayName(product)}</h2>
          <p className='text-page-subtitle'>
            {product.sku || "No SKU"} · {product.slug}
          </p>
        </div>
        <div className='flex flex-wrap gap-2'>
          <Link to='/products' className='btn-secondary'>
            Back
          </Link>
          <Link to={`/products/${product._id}/edit`} className='btn-secondary'>
            Edit
          </Link>
          <button
            type='button'
            className='btn-secondary text-error'
            onClick={handleDelete}
          >
            Delete
          </button>
        </div>
      </div>

      <div className='flex flex-wrap gap-2'>
        <span
          className={`rounded-full px-2 py-1 text-xs font-medium ${product.isActive ? "bg-accent-muted text-accent" : "bg-surface-foreground text-mutedText"}`}
        >
          {product.isActive ? "Active" : "Inactive"}
        </span>
        {product.isFeatured && (
          <span className='rounded-full bg-surface-foreground px-2 py-1 text-xs font-medium text-heading'>
            Featured
          </span>
        )}
        <span className='rounded-full bg-surface-foreground px-2 py-1 text-xs text-secondaryText'>
          Rating {product.averageRating.toFixed(1)} ({product.totalReviews}{" "}
          reviews)
        </span>
      </div>

      <section className='surface-card grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4'>
        <DetailItem label='Category' value={productCategoryLabel(product)} />
        <DetailItem label='Base price' value={formatPrice(product.basePrice)} />
        <DetailItem
          label='Discount'
          value={
            product.discountPrice ? formatPrice(product.discountPrice) : "None"
          }
        />
        <DetailItem label='Stock' value={String(product.stock ?? 0)} />
      </section>

      <section className='surface-card grid gap-4 p-6 sm:grid-cols-2'>
        <div>
          <h3 className='mb-2 font-semibold text-heading'>English</h3>
          <p className='font-medium text-heading'>
            {product.translations?.en?.name || product.name}
          </p>
          <p className='mt-2 text-sm text-secondaryText'>
            {product.translations?.en?.description ||
              product.description ||
              "—"}
          </p>
        </div>
        <div>
          <h3 className='mb-2 font-semibold text-heading'>Spanish</h3>
          <p className='font-medium text-heading'>
            {product.translations?.es?.name || "—"}
          </p>
          <p className='mt-2 text-sm text-secondaryText'>
            {product.translations?.es?.description || "—"}
          </p>
        </div>
      </section>

      <section className='surface-card space-y-3 p-6'>
        <h3 className='font-semibold text-heading'>Images</h3>
        {images.length === 0 ? (
          <p className='text-sm text-secondaryText'>No images</p>
        ) : (
          <div className='grid gap-4 sm:grid-cols-3'>
            {images.map((image, index) => {
              const src = productImageSrc(image);
              const alt =
                typeof image === "string"
                  ? productDisplayName(product)
                  : (image as ProductImage).altText?.en ||
                    productDisplayName(product);
              return (
                <div
                  key={`${src}-${index}`}
                  className='overflow-hidden rounded-lg border border-borderDefault'
                >
                  {src ? (
                    <img
                      src={src}
                      alt={alt}
                      className='h-40 w-full object-cover'
                    />
                  ) : (
                    <div className='flex h-40 items-center justify-center text-sm text-mutedText'>
                      No URL
                    </div>
                  )}
                  <p className='truncate px-3 py-2 text-xs text-mutedText'>
                    {src}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className='surface-card space-y-3 p-6'>
        <h3 className='font-semibold text-heading'>Variants</h3>
        <div className='overflow-x-auto'>
          <table className='min-w-full text-sm'>
            <thead className='bg-surface-foreground text-left text-secondaryText'>
              <tr>
                <th className='px-3 py-2 font-medium'>SKU</th>
                <th className='px-3 py-2 font-medium'>Size</th>
                <th className='px-3 py-2 font-medium'>Color</th>
                <th className='px-3 py-2 font-medium'>Price</th>
                <th className='px-3 py-2 font-medium'>Stock</th>
              </tr>
            </thead>
            <tbody>
              {(product.variants ?? []).length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className='px-3 py-6 text-center text-secondaryText'
                  >
                    No variants
                  </td>
                </tr>
              ) : (
                product.variants.map((variant) => (
                  <tr
                    key={variant.sku}
                    className='border-t border-borderDefault'
                  >
                    <td className='px-3 py-2'>{variant.sku}</td>
                    <td className='px-3 py-2'>{variant.size}</td>
                    <td className='px-3 py-2'>{variant.color}</td>
                    <td className='px-3 py-2'>{formatPrice(variant.price)}</td>
                    <td className='px-3 py-2'>{variant.stock}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className='surface-card space-y-3 p-6'>
        <h3 className='font-semibold text-heading'>SEO</h3>
        <div className='grid gap-4 sm:grid-cols-2'>
          <DetailItem
            label='Meta title EN'
            value={product.seo?.metaTitle?.en || "—"}
          />
          <DetailItem
            label='Meta title ES'
            value={product.seo?.metaTitle?.es || "—"}
          />
          <DetailItem
            label='Meta description EN'
            value={product.seo?.metaDescription?.en || "—"}
          />
          <DetailItem
            label='Meta description ES'
            value={product.seo?.metaDescription?.es || "—"}
          />
          <DetailItem
            label='Keywords'
            value={(product.seo?.keywords ?? []).join(", ") || "—"}
          />
          <DetailItem
            label='Canonical URL'
            value={product.seo?.canonicalUrl || "—"}
          />
        </div>
      </section>

      <ProductStockPanel
        key={`${product._id}-${product.updatedAt}`}
        product={product}
      />
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className='text-xs text-mutedText'>{label}</p>
      <p className='mt-1 text-sm text-primaryText'>{value}</p>
    </div>
  );
}
