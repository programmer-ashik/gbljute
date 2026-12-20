import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PurchaseCostPanel } from "@/components/sourcing/PurchaseCostPanel";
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
import { ProductStockPanel } from "@/components/products/ProductStockPanel";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Icon,
  LoadingRegion,
  PageHeader,
  Skeleton,
  buttonClass,
  useConfirm,
} from "@/components/ui";
import { publicSiteUrl } from "@/config/navigation";

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "nl", label: "Dutch" },
  { code: "de", label: "German" },
  { code: "ar", label: "Arabic" },
] as const;
type LanguageCode = (typeof LANGUAGES)[number]["code"];

const pick = (value: unknown, code: LanguageCode): string | undefined =>
  value && typeof value === "object" ? ((value as Record<string, string | undefined>)[code] ?? undefined) : undefined;

export function ProductDetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, isError } = useGetProductByIdQuery(
    { id },
    { skip: !id },
  );
  const [deleteProduct, { isLoading: isDeleting }] = useDeleteProductMutation();
  const confirm = useConfirm();
  const [language, setLanguage] = useState<LanguageCode>("en");
  const product = data?.data;

  const handleDelete = async () => {
    if (!product) return;
    const ok = await confirm({
      title: `Delete “${productDisplayName(product)}”?`,
      message: "This permanently removes the product from the catalogue. To hide it instead, deactivate it.",
      confirmLabel: "Delete product",
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteProduct(product._id).unwrap();
      toast.success("Product deleted");
      navigate("/products");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to delete product"));
    }
  };

  if (isLoading) {
    return (
      <LoadingRegion label="Loading product…">
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <div className="surface-card h-80 p-6"><Skeleton className="h-full w-full" /></div>
            <div className="surface-card space-y-3 p-6">
              {[0, 1, 2, 3].map((index) => <Skeleton key={index} className="h-4 w-full" />)}
            </div>
          </div>
        </div>
      </LoadingRegion>
    );
  }

  if (isError || !product) {
    return (
      <Alert
        tone="danger"
        title="Product not found"
        action={<Link to="/products" className={buttonClass("secondary", "sm")}>Back to products</Link>}
      >
        It may have been deleted, or the link is wrong.
      </Alert>
    );
  }

  const images = product.images ?? [];
  const name = productDisplayName(product);
  const translation = product.translations?.[language];
  const contentName = translation?.name || (language === "en" ? product.name : undefined);
  const contentDescription = translation?.description || (language === "en" ? product.description : undefined);
  const missingLanguages = LANGUAGES.filter(({ code }) => !product.translations?.[code]?.name?.trim());
  const sku = product.sku || product.variants?.[0]?.sku;
  const previewUrl =
    publicSiteUrl && product.isActive && product.lifecycle !== "draft" && product.lifecycle !== "archived" && product.variants?.[0]?.sku
      ? `${publicSiteUrl}/catalogue/variants/${encodeURIComponent(product.variants[0].sku)}`
      : null;
  const variants = product.variants ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={name}
        description={[product.itemCode, sku, product.slug].filter(Boolean).join(" · ")}
        actions={
          <>
            {previewUrl && (
              <a href={previewUrl} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost")}>
                <Icon name="externalLink" size={16} /> View on website
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <Button variant="secondary" icon="trash" loading={isDeleting} onClick={() => void handleDelete()} className="!text-error">
              Delete
            </Button>
            <Link to={`/products/${product._id}/edit`} className={buttonClass("primary")}>
              <Icon name="pencil" size={16} /> Edit product
            </Link>
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* Main column */}
        <div className="space-y-6">
          <Card flush>
            <CardHeader title="Images" description={`${images.length} ${images.length === 1 ? "image" : "images"}`} headingLevel={2} />
            {images.length === 0 ? (
              <EmptyState compact icon="image" title="No images yet" description="Add 4:5 portrait images when editing the product." />
            ) : (
              <ul className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                {images.map((image, index) => {
                  const src = productImageSrc(image);
                  const alt = typeof image === "string" ? name : (image as ProductImage).altText?.en || name;
                  return (
                    <li key={`${src}-${index}`} className="relative overflow-hidden rounded-lg border border-border-default bg-surface-foreground">
                      {src ? (
                        <img src={src} alt={alt} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                      ) : (
                        <div className="flex aspect-[4/5] items-center justify-center text-xs text-muted-text">No URL</div>
                      )}
                      {index === 0 && (
                        <span className="absolute left-2 top-2">
                          <Badge tone="brand">Main</Badge>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card flush>
            <CardHeader
              title="Content"
              headingLevel={2}
              description={
                missingLanguages.length
                  ? `Missing: ${missingLanguages.map((item) => item.label).join(", ")}`
                  : "Translated into all five languages"
              }
            />
            <div role="tablist" aria-label="Language" className="flex gap-1 overflow-x-auto border-b border-border-default px-5">
              {LANGUAGES.map(({ code, label }) => {
                const active = code === language;
                const missing = !product.translations?.[code]?.name?.trim();
                return (
                  <button
                    key={code}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLanguage(code)}
                    className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${
                      active ? "border-accent text-heading" : "border-transparent text-secondary-text hover:text-heading"
                    }`}
                  >
                    {label}
                    {missing && <span aria-label="(missing)" className="h-1.5 w-1.5 rounded-full bg-warning" />}
                  </button>
                );
              })}
            </div>
            <CardBody>
              <div dir={language === "ar" ? "rtl" : "ltr"} lang={language} className="space-y-2">
                <p className="font-medium text-heading">{contentName || <span className="text-muted-text">No name in this language yet</span>}</p>
                <p className="whitespace-pre-line text-sm leading-relaxed text-secondary-text">{contentDescription || "—"}</p>
              </div>
              <dl className="mt-5 grid gap-4 border-t border-border-default pt-4 sm:grid-cols-2">
                <DetailItem label="Meta title" value={pick(product.seo?.metaTitle, language) || "—"} />
                <DetailItem label="Meta description" value={pick(product.seo?.metaDescription, language) || "—"} />
                <DetailItem label="Keywords" value={(product.seo?.keywords ?? []).join(", ") || "—"} />
                <DetailItem label="Canonical URL" value={product.seo?.canonicalUrl || "—"} />
              </dl>
            </CardBody>
          </Card>

          <Card flush>
            <CardHeader title="Variants" description={`${variants.length} ${variants.length === 1 ? "variant" : "variants"}`} headingLevel={2} />
            {variants.length === 0 ? (
              <EmptyState compact icon="layers" title="No variants" />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead>
                    <tr>
                      <th scope="col">SKU</th>
                      <th scope="col">Size</th>
                      <th scope="col">Colour</th>
                      <th scope="col" className="text-right">Price</th>
                      <th scope="col" className="text-right">Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((variant) => (
                      <tr key={variant.sku}>
                        <td className="font-mono text-xs">{variant.sku}</td>
                        <td>{variant.size || "—"}</td>
                        <td>{variant.color || "—"}</td>
                        <td className="text-right tabular-nums">{formatPrice(variant.price)}</td>
                        <td className={`text-right tabular-nums ${variant.stock === 0 ? "font-medium text-error" : ""}`}>{variant.stock}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Full width of the main column: the form needs room for SKU labels, and the history has 7 columns. */}
          <ProductStockPanel key={`${product._id}-${product.updatedAt}`} product={product} />
        </div>

        {/* Side column */}
        <div className="space-y-6 lg:sticky lg:top-6">
          <Card>
            <CardHeader title="Summary" headingLevel={2} />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={product.isActive ? "success" : "neutral"} dot>{product.isActive ? "Active" : "Inactive"}</Badge>
                {product.lifecycle && <Badge tone={product.lifecycle === "published" ? "brand" : "warning"} className="capitalize">{product.lifecycle}</Badge>}
                {product.isFeatured && <Badge tone="jute" icon="star">Featured</Badge>}
              </div>
              <dl className="grid grid-cols-2 gap-4">
                <DetailItem label="Category" value={productCategoryLabel(product)} />
                <DetailItem label="Stock" value={product.stock === 0 ? "Out of stock" : String(product.stock ?? 0)} />
                <DetailItem label="Base price" value={formatPrice(product.basePrice)} />
                <DetailItem label="Discount price" value={product.discountPrice ? formatPrice(product.discountPrice) : "None"} />
                <DetailItem
                  label="Rating"
                  value={product.totalReviews > 0 ? `★ ${product.averageRating.toFixed(1)} (${product.totalReviews})` : "No reviews"}
                />
                <DetailItem label="HS code" value={product.hsCode || "—"} />
              </dl>
            </CardBody>
          </Card>
          <PurchaseCostPanel productId={product._id} />
        </div>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-text">{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-heading">{value}</dd>
    </div>
  );
}
