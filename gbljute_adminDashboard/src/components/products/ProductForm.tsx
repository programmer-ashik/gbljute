import { useEffect, useMemo, useRef, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { toast } from "react-toastify";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useGetCategoryTreeQuery,
  useLazyGetNextItemCodeQuery,
} from "@/services/api";
import { suggestedSku, suggestedSlug, suggestedVariantIdentities } from "@/components/products/productForm.identities";
import { getErrorMessage } from "@/utils";
import { FormField } from "@/components/forms/FormField";
import { FormInput, FormTextarea } from "@/components/forms/FormInput";
import { HeadlessSelect, HeadlessMultiSelect } from "@/components/ui/HeadlessSelect";
import { CategoryCascadeSelect } from "@/components/categories/CategoryCascadeSelect";
import {
  defaultCustomizationSides,
  defaultProductFormValues,
  emptyImageRow,
  emptySetPieceRow,
  emptyVariantRow,
  SET_PIECE_NAME_OPTIONS,
  SET_TEMPLATES,
  setTemplateRows,
  formValuesToPayload,
  splitUrls,
  productFormSchema,
  type ProductFormValues,
} from "@/components/products/productForm.helpers";
import { useDestroyUploadedMedia } from "@/hooks/useDestroyUploadedMedia";
import { ProductImageSource } from "@/components/products/ProductImageSource";
import { DynamicVariantFields } from "@/components/products/DynamicVariantFields";
import { AddCustomVariantField } from "@/components/products/AddCustomVariantField";
import {
  extractIsolatedVariantState,
  useIsolatedVariantFields,
  withIsolatedVariantFields,
} from "@/hooks/useIsolatedVariantFields";
import type { Category, CategoryTreeNode, CreateProductRequest, Product } from "@/types";
import { ImageGuideNote } from '@/components/media/ImageGuideNote';
import { CustomizationModulesEditor } from '@/components/customization/CustomizationModulesEditor';
import { CartonOptionsEditor } from '@/components/products/CartonOptionsEditor';
import { Alert, Button, PageHeader, Spinner, TabPanel, Tabs, useConfirm } from '@/components/ui';

const SIZE_OPTIONS = [
  { value: "S", label: "S", description: "Internal code only — storefront shows dimensions" },
  { value: "M", label: "M", description: "Internal code only — storefront shows dimensions" },
  { value: "L", label: "L", description: "Internal code only — storefront shows dimensions" },
  { value: "XL", label: "XL", description: "Internal code only — storefront shows dimensions" },
  { value: "ONE", label: "ONE", description: "Internal code only — storefront shows dimensions" },
];

const flattenDescendants = (
  nodes: CategoryTreeNode[],
  depth = 1,
): Array<Category & { depth: number }> =>
  nodes.flatMap((node) => [
    { ...node, depth },
    ...flattenDescendants(node.children ?? [], depth + 1),
  ]);

function findNested(nodes: CategoryTreeNode[], id: string): CategoryTreeNode | undefined {
  for (const node of nodes) {
    if (node._id === id) return node;
    const child = findNested(node.children ?? [], id);
    if (child) return child;
  }
}

function ImageUrlDetails({ id, initialOpen, title, children }: {
  id?: string;
  initialOpen: boolean;
  title: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(initialOpen);
  return <details id={id} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary className='cursor-pointer text-sm font-medium text-primaryText'>{title}</summary>
    {children}
  </details>;
}

interface ProductFormProps {
  defaultValues?: Partial<ProductFormValues>;
  product?: Product;
  onSubmit: (payload: CreateProductRequest) => void | Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
  submitProgress?: string;
  submitLabel?: string;
  title?: string;
  subtitle?: string;
  submitError?: string | null;
}

const firstValidationError = (value: unknown): string | null => {
  if (!value || typeof value !== 'object') return null;
  if ('message' in value && typeof value.message === 'string') return value.message;
  for (const child of Object.values(value)) {
    const message = firstValidationError(child);
    if (message) return message;
  }
  return null;
};

type ProductTab = 'basics' | 'pricing' | 'images' | 'variants' | 'customization' | 'seo';

/** Which tab each top-level form field lives on, so a failed save can open the right tab. */
const TAB_FIELDS: Record<ProductTab, readonly string[]> = {
  basics: ['titleEn', 'descriptionEn', 'manufacturerEn', 'materialsEn', 'gsm', 'shape', 'specificationsEn', 'categoryId', 'subCategoryId', 'secondaryCategoryIds'],
  pricing: ['autoItemCode', 'itemCode', 'sku', 'slug', 'price', 'discountPrice', 'stock', 'lifecycle', 'isFeatured', 'isB2B', 'isB2C', 'productMeasure', 'productWeightGr', 'productWidthCm', 'productHeightCm', 'productDepthCm'],
  images: ['images'],
  variants: ['variants'],
  customization: ['customizationEnabled', 'customizationModules', 'customizationMoq', 'customizationSides', 'brandedSurcharge', 'minimumOrderQty', 'unitType', 'setPieces', 'setNested', 'boxUnits', 'boxLength', 'boxWidth', 'boxHeight', 'boxExtraDiscount', 'cartonOptions', 'hsCode', 'countryOfOrigin'],
  seo: ['metaTitleEn', 'metaDescriptionEn', 'keywords', 'canonicalUrl'],
};

const tabOfField = (field: string): ProductTab | undefined =>
  (Object.keys(TAB_FIELDS) as ProductTab[]).find((tab) => TAB_FIELDS[tab].includes(field));

export function ProductForm({
  defaultValues,
  product,
  onSubmit,
  onCancel,
  isSubmitting,
  submitProgress,
  submitLabel = "Save Product",
  title = "Product",
  subtitle,
  submitError,
}: ProductFormProps) {
  const { data: treeData, isFetching: loadingSubs, isError: categoryLoadError } = useGetCategoryTreeQuery();
  const parents = useMemo(() => treeData?.data ?? [], [treeData]);
  const mainChoices = useMemo(() => [...parents, ...flattenDescendants(parents).filter(node =>
    node.depth > 1 && node.isCoreFamily)].filter(node => node.isActive && !node.deletedAt), [parents]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    getValues,
    control,
    formState: { errors, isSubmitted },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      ...defaultProductFormValues,
      ...defaultValues,
      images: defaultValues?.images?.length
        ? defaultValues.images
        : defaultProductFormValues.images,
      variants: defaultValues?.variants ?? [],
      volumeTiers: defaultValues?.volumeTiers?.length
        ? defaultValues.volumeTiers
        : defaultProductFormValues.volumeTiers,
      customizationSides: defaultValues?.customizationSides?.length
        ? defaultValues.customizationSides
        : defaultProductFormValues.customizationSides,
    },
  });

  const imageFields = useFieldArray({ control, name: "images" });
  const variantFields = useFieldArray({ control, name: "variants" });

  // Photos uploaded in this form are not saved yet, so they can be deleted straight away.
  // Saved photos are deleted by the server after the save, when no one else uses them.
  const destroyMedia = useDestroyUploadedMedia();
  const destroyMediaRef = useRef(destroyMedia);
  const savingRef = useRef(false);
  const sessionUploads = useRef(new Set<string>());
  useEffect(() => {
    destroyMediaRef.current = destroyMedia;
    savingRef.current = Boolean(isSubmitting);
  });
  useEffect(() => {
    const uploads = sessionUploads.current;
    return () => {
      // Leaving without saving: the server keeps any photo that was saved after all.
      if (!savingRef.current) void destroyMediaRef.current([...uploads]);
    };
  }, []);
  const rememberUploads = (urls: string[]) => urls.forEach((url) => sessionUploads.current.add(url));
  /** Call after taking photos out of the form; a photo still used elsewhere in it is kept. */
  const discardPhotos = (urls: string[], left: Pick<ProductFormValues, 'images' | 'variants'>) => {
    const kept = new Set([
      ...left.images.map((image) => image.url.trim()),
      ...left.variants.flatMap((variant) => splitUrls(variant.imagesText)),
    ]);
    const gone = urls.map((url) => url.trim()).filter((url) => url && !kept.has(url));
    const unsaved = gone.filter((url) => sessionUploads.current.has(url));
    unsaved.forEach((url) => sessionUploads.current.delete(url));
    if (unsaved.length) void destroyMedia(unsaved);
    if (gone.length > unsaved.length) {
      toast.info('Photo removed. It is deleted from Cloudinary when you save, unless something else still uses it.');
    }
  };
  const volumeFields = useFieldArray({ control, name: "volumeTiers" });
  const sideFields = useFieldArray({ control, name: "customizationSides" });
  const setPieceFields = useFieldArray({ control, name: "setPieces" });
  const unitType = watch("unitType");
  const setPieces = watch("setPieces");
  const setTotal = (setPieces ?? []).reduce((sum, piece) => sum + (Number(piece.quantity) || 0), 0);
  const confirm = useConfirm();
  const applySetTemplate = async (templateId: string) => {
    const template = setTemplateRows(templateId);
    if (!template) return;
    const hasEnteredData = (setPieces ?? []).some((piece) =>
      Number(piece.widthCm) > 0 || Number(piece.heightCm) > 0 || Number(piece.depthCm) > 0 || Number(piece.weightKg) > 0 || Boolean(piece.label?.trim()));
    if (hasEnteredData) {
      const ok = await confirm({
        title: 'Replace the set contents?',
        message: 'The rows you entered, with their sizes and weights, are replaced by the template.',
        confirmLabel: 'Replace',
      });
      if (!ok) return;
    }
    setPieceFields.replace(template.rows);
    setValue('setNested', template.nested, { shouldDirty: true });
  };

  const titleEn = watch("titleEn");
  const descriptionEn = watch('descriptionEn');
  const slug = watch("slug");
  const sku = watch("sku");
  const variants = watch("variants");
  const generatedSlug = useRef("");
  const generatedMetaTitle = useRef('');
  const generatedMetaDescription = useRef('');
  const generatedCanonicalUrl = useRef('');
  const generatedSku = useRef("");
  const generatedVariantSkus = useRef<Record<number, string>>({});
  const generatedVariantCodes = useRef<Record<number, string>>({});
  const generatedVariantSlugs = useRef<Record<number, string>>({});
  const itemCodePreview = watch("itemCode");
  const categoryId = watch("categoryId");
  const subCategoryId = watch("subCategoryId");
  const previousCategory = useRef(categoryId);
  const autoItemCode = watch("autoItemCode");
  const boxLength = watch("boxLength");
  const boxWidth = watch("boxWidth");
  const boxHeight = watch("boxHeight");
  const boxUnits = watch("boxUnits");
  const productWidthCm = watch('productWidthCm');
  const productHeightCm = watch('productHeightCm');
  const productDepthCm = watch('productDepthCm');
  const productMeasure = watch('productMeasure');
  const productCbm = productWidthCm > 0 && productHeightCm > 0 && productDepthCm > 0
    ? ((productWidthCm * productHeightCm * productDepthCm) / 1_000_000).toFixed(6)
    : '0';
  const [fetchItemCode] = useLazyGetNextItemCodeQuery();
  const [showPreview, setShowPreview] = useState(false);
  const [tab, setTab] = useState<ProductTab>('basics');
  const tabHasError = (id: ProductTab) => Object.keys(errors).some((field) => TAB_FIELDS[id].includes(field));
  const [validationError, setValidationError] = useState<string | null>(null);
  const variantIds = useMemo(
    () => variantFields.fields.map((item) => item.id),
    [variantFields.fields],
  );
  const hydratedVariantState = useMemo(
    () => (product ? extractIsolatedVariantState(product) : undefined),
    [product],
  );
  const isolatedVariants = useIsolatedVariantFields({
    tree: parents,
    categoryId,
    subCategoryId,
    variantIds,
    initialState: hydratedVariantState?.initialState,
    attributesByIndex: hydratedVariantState?.attributesByIndex,
  });
  const cbmPreview =
    boxLength > 0 && boxWidth > 0 && boxHeight > 0
      ? ((boxLength * boxWidth * boxHeight) / 1_000_000).toFixed(6)
      : "0";

  const subcategoryTree = useMemo(() => findNested(parents, categoryId)?.children ?? [], [parents, categoryId]);
  const subcategories = useMemo(() => flattenDescendants(subcategoryTree), [subcategoryTree]);

  useEffect(() => {
    const next = suggestedSlug(titleEn, variants.find((variant) => variant.isPrimary) ?? variants[0]);
    if (next && (!slug || slug === generatedSlug.current) && slug !== next) {
      setValue('slug', next, { shouldValidate: true });
      generatedSlug.current = next;
    }
  }, [titleEn, slug, variants, setValue]);

  useEffect(() => {
    const title = titleEn?.trim();
    const description = descriptionEn?.trim();
    const currentTitle = watch('metaTitleEn')?.trim();
    const currentDescription = watch('metaDescriptionEn')?.trim();
    if (title && (!currentTitle || currentTitle === generatedMetaTitle.current)) {
      setValue('metaTitleEn', title);
      generatedMetaTitle.current = title;
    }
    if (description && (!currentDescription || currentDescription === generatedMetaDescription.current)) {
      const nextDescription = description.slice(0, 160);
      setValue('metaDescriptionEn', nextDescription);
      generatedMetaDescription.current = nextDescription;
    }
    const currentCanonical = watch('canonicalUrl')?.trim();
    if (slug && (!currentCanonical || currentCanonical === generatedCanonicalUrl.current)) {
      const configuredSite = (import.meta.env.VITE_PUBLIC_SITE_URL as string | undefined)?.replace(/\/$/, '');
      const site = import.meta.env.PROD && (!configuredSite || /localhost|127\.0\.0\.1/.test(configuredSite))
        ? 'https://www.gbltrade.es'
        : configuredSite || 'http://localhost:3000';
      const nextCanonical = `${site}/en/products/${slug}`;
      setValue('canonicalUrl', nextCanonical);
      generatedCanonicalUrl.current = nextCanonical;
    }
  }, [titleEn, slug, descriptionEn, setValue, watch]);

  useEffect(() => {
    const identifiers = suggestedVariantIdentities(itemCodePreview ?? '', variants);
    variants.forEach((variant, index) => {
      const next = identifiers[index]?.itemCode || suggestedSku(titleEn, variant, index);
      if (next && (!variant.sku || variant.sku === generatedVariantSkus.current[index]) && variant.sku !== next) {
        setValue(`variants.${index}.sku`, next, { shouldValidate: true });
        generatedVariantSkus.current[index] = next;
      }
    });
    const next = variants.length
      ? identifiers[0]?.itemCode || suggestedSku(titleEn, variants[0], 0)
      : /^[A-Z]{4}-[0-9]{3}$/.test(itemCodePreview ?? '') ? itemCodePreview : suggestedSku(titleEn);
    if (next && (!sku || sku === generatedSku.current) && sku !== next) {
      setValue('sku', next, { shouldValidate: true });
      generatedSku.current = next;
    }
  }, [titleEn, variants, sku, itemCodePreview, setValue]);

  useEffect(() => {
    const identifiers = suggestedVariantIdentities(itemCodePreview ?? '', variants);
    variants.forEach((variant, index) => {
      const next = identifiers[index];
      if (!next) return;
      if (next.itemCode && (!variant.itemCode || variant.itemCode === generatedVariantCodes.current[index]) && variant.itemCode !== next.itemCode) {
        setValue(`variants.${index}.itemCode`, next.itemCode);
        generatedVariantCodes.current[index] = next.itemCode;
      }
      if (next.slug && (!variant.slug || variant.slug === generatedVariantSlugs.current[index]) && variant.slug !== next.slug) {
        setValue(`variants.${index}.slug`, next.slug);
        generatedVariantSlugs.current[index] = next.slug;
      }
    });
  }, [itemCodePreview, variants, setValue]);

  useEffect(() => {
    if (!autoItemCode) return;
    const selected = subCategoryId || categoryId;
    if (!selected) { setValue('itemCode', ''); return; }
    let cancelled = false;
    fetchItemCode(selected).unwrap().then((result) => {
      if (!cancelled) setValue('itemCode', result.data.itemCode);
    }).catch(() => {
      if (!cancelled) setValue('itemCode', '');
    });
    return () => { cancelled = true; };
  }, [autoItemCode, categoryId, subCategoryId, fetchItemCode, setValue]);

  useEffect(() => {
    if (previousCategory.current && previousCategory.current !== categoryId) {
      setValue("subCategoryId", "");
    }
    previousCategory.current = categoryId;
  }, [categoryId, setValue]);

  const submit = handleSubmit(async (values) => {
    setValidationError(null);
    if (!values.autoItemCode && values.itemCode?.trim() && (!product || values.itemCode?.toUpperCase() !== product.itemCode?.toUpperCase()) &&
      !/^[A-Z]{4}-[0-9]{3}(?:-[A-Z]{2})?$/.test(values.itemCode?.toUpperCase() ?? '')) {
      setError('itemCode', { message: 'Use AAAA-001 or AAAA-001-AA (maximum 11 characters)' });
      setTab('pricing');
      return;
    }
    const payload = formValuesToPayload(values);
    await onSubmit(
      withIsolatedVariantFields(
        payload,
        isolatedVariants.state,
        variantIds,
        isolatedVariants.fields,
      ),
    );
  }, (invalid) => {
    setValidationError(firstValidationError(invalid) ?? 'Please check the required product fields.');
    const firstTab = Object.keys(invalid).map(tabOfField).find(Boolean);
    if (firstTab) setTab(firstTab);
    document.getElementById('main-content')?.scrollTo({ top: 0, behavior: 'smooth' });
  });

  return (
    <div className='mx-auto max-w-5xl'>
      <PageHeader
        title={title}
        description={subtitle}
        actions={
          <Button variant='secondary' icon='eye' onClick={() => setShowPreview(true)}>
            Preview
          </Button>
        }
      />

      {(validationError || submitError) && (
        <Alert tone='danger' title={validationError ? 'The product could not be saved' : 'Update failed'} className='mb-6'>
          {validationError ?? submitError}
        </Alert>
      )}

      <form onSubmit={submit} className='space-y-6'>
        <Tabs
          label='Product form sections'
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'basics', label: 'Content & category', error: tabHasError('basics') },
            { id: 'pricing', label: 'Identity & pricing', error: tabHasError('pricing') },
            { id: 'images', label: 'Images', count: imageFields.fields.length, error: tabHasError('images') },
            { id: 'variants', label: 'Variants', count: variantFields.fields.length, error: tabHasError('variants') },
            { id: 'customization', label: 'Customization & shipping', error: tabHasError('customization') },
            { id: 'seo', label: 'SEO', error: tabHasError('seo') },
          ]}
        />
        <TabPanel id='basics' active={tab === 'basics'} className='space-y-6'>
        <section className='surface-card space-y-4 p-6'>
          <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Product content</h2>
          <p className='text-sm text-slate-500'>
            Enter English content. Spanish, Dutch, German, and Arabic translations are queued after save and may take a short time to appear.
          </p>
          <div className='grid gap-4'>
            <FormField
              label='Name (English)'
              required
              error={errors.titleEn?.message}
              tooltip='Required. Catalog name in English. Other locales are translated when this value changes.'
            >
              <FormInput
                placeholder='e.g. Jute Tote Bag'
                error={Boolean(errors.titleEn)}
                {...register("titleEn")}
              />
            </FormField>
          </div>
          <div className='grid gap-4'>
            <FormField
              label='Description (English)'
              required
              error={errors.descriptionEn?.message}
              tooltip='Required. At least 10 characters. Other locales are translated when this value changes.'
            >
              <FormTextarea
                rows={4}
                error={Boolean(errors.descriptionEn)}
                {...register("descriptionEn")}
              />
            </FormField>
          </div>
          <div className='grid gap-4'>
            <FormField
              label='Specifications (English)'
              error={errors.specificationsEn?.message}
              tooltip='Shown in the specifications accordion. Colour-specific text can be set on each variant.'
            >
              <FormTextarea rows={4} {...register('specificationsEn')} />
            </FormField>
          </div>
          <div className='grid gap-4'>
            <FormField
              label='Manufacturer (English)'
              tooltip='Default manufacturer shown on the product page. Colour-specific text can be set on each variant.'
            >
              <FormInput {...register('manufacturerEn')} />
            </FormField>
          </div>
          <div className='grid gap-4'>
            <FormField
              label='Materials / elements (English)'
              tooltip='Default materials shown on the product page. Colour-specific text can be set on each variant.'
            >
              <FormTextarea rows={3} {...register('materialsEn')} />
            </FormField>
            <FormField
              label='Fabric weight (GSM, g/m²)'
              tooltip='Only for fabric products such as jute or cotton bags, e.g. 170. Shown on the product page as Fabric weight. 0 or empty = not shown (seagrass, rugs and other products).'
              error={errors.gsm?.message}
            >
              <FormInput type='number' min='0' max='5000' step='1' placeholder='e.g. 170' className='sm:max-w-[12rem]'
                {...register('gsm')} />
            </FormField>
            <FormField
              label='Shape (how the size is shown)'
              tooltip='Round: Ø × H (put the diameter in Width). Box: L × W × H. Bag: W × H × gusset, with the fabric weight. Flat: rugs, mats, placemats. Auto uses the category: bags → Bag, rugs and mats → Flat, trays → Box, other seagrass → Round, everything else → Box.'
              error={errors.shape?.message}
            >
              <Controller name='shape' control={control} render={({ field }) => (
                <HeadlessSelect aria-label='Shape' value={field.value} onChange={field.onChange}
                  options={[
                    { value: '', label: 'Auto (from category)' },
                    { value: 'round', label: 'Round: Ø × H' },
                    { value: 'box', label: 'Box: L × W × H' },
                    { value: 'bag', label: 'Bag: W × H × gusset' },
                    { value: 'flat', label: 'Flat: rug, mat' },
                  ]} />
              )} />
            </FormField>
          </div>
        </section>

        <section className='surface-card space-y-4 p-6'>
          <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Category</h2>
          {categoryLoadError && <p role="alert" className="text-sm text-red-600">Categories could not be loaded. Retry before saving this product.</p>}
          <div className='grid items-start gap-4 sm:grid-cols-3'>
            <FormField
              label='Main category'
              required
              error={errors.categoryId?.message}
              tooltip='Required. Choose an active main category. Inactive categories cannot be assigned.'
            >
              <Controller
                name='categoryId'
                control={control}
                render={({ field }) => (
                  <HeadlessSelect
                    aria-label='Main category'
                    value={field.value}
                    onChange={field.onChange}
                    disabled={loadingSubs || categoryLoadError}
                    error={Boolean(errors.categoryId)}
                    options={[
                      { value: "", label: "Select main category" },
                      ...mainChoices.map((category) => ({
                        value: category._id,
                        label: category.name,
                      })),
                    ]}
                  />
                )}
              />
            </FormField>
            <Controller
              name='subCategoryId'
              control={control}
              render={({ field }) => (
                <CategoryCascadeSelect
                  className='contents'
                  itemClassName='min-w-0 space-y-1.5'
                  labelClassName='block text-sm font-medium text-heading'
                  levelLabels={['Subcategory', 'Child category', 'Level 4']}
                  nodes={subcategoryTree}
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  disabled={!categoryId || loadingSubs}
                  error={Boolean(errors.subCategoryId)}
                  noneLabel={loadingSubs ? "Loading..." : "No subcategory"}
                  anyChildLabel={(parent) => `No child category (stay in ${parent.name})`}
                />
              )}
            />
          </div>
          {errors.subCategoryId?.message && <p className='text-sm text-error'>{errors.subCategoryId.message}</p>}
        </section>
        </TabPanel>

        <TabPanel id='pricing' active={tab === 'pricing'} className='space-y-6'>
        <section className='surface-card space-y-4 p-6'>
          <FormField label="Additional catalogue categories" error={errors.secondaryCategoryIds?.message}>
            <Controller
              name="secondaryCategoryIds"
              control={control}
              render={({ field }) => (
                <HeadlessMultiSelect
                  aria-label="Additional catalogue categories"
                  value={field.value ?? []}
                  onChange={field.onChange}
                  disabled={loadingSubs || categoryLoadError}
                  error={Boolean(errors.secondaryCategoryIds)}
                  options={flattenDescendants(parents)
                    .filter(node => node.isActive && !node.deletedAt && node._id !== categoryId && node._id !== subCategoryId)
                    .map(node => ({ value: node._id, label: node.name, depth: node.depth - 1 }))}
                />
              )}
            />
          </FormField>
          <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Identity & pricing</h2>
          <div className='grid gap-4 sm:grid-cols-2'>
            <FormField
              label='Slug'
              required
              error={errors.slug?.message}
              tooltip='URL-safe leaf. Auto-generated on save as category/subcategory/title-color-size. Example: eco-tote-bag-black-34x60cm.'
            >
              <FormInput error={Boolean(errors.slug)} {...register("slug")} />
            </FormField>
            <FormField
              label='Default SKU'
              error={errors.sku?.message}
              tooltip='Required if you do not add variants. Must be unique. If variants exist, this can match the first variant SKU.'
            >
              <FormInput
                placeholder='JUTE-TOTE-001'
                error={Boolean(errors.sku)}
                {...register("sku")}
              />
            </FormField>
            <FormField
              label='Item code'
              error={errors.itemCode?.message}
              tooltip='Format AAAA-001 or AAAA-001-AA. Category prefixes are assigned from the database; existing product codes remain valid.'
            >
              <div className='flex gap-2'>
                <FormInput
                  placeholder='BGBL-001-NA'
                  maxLength={product ? 40 : 11}
                  disabled={autoItemCode}
                  error={Boolean(errors.itemCode)}
                  {...register("itemCode")}
                />
                <button
                  type='button'
                  className='btn-secondary whitespace-nowrap'
                  disabled={!categoryId}
                  onClick={async () => {
                    try {
                      const result = await fetchItemCode(subCategoryId || categoryId).unwrap();
                      setValue("itemCode", result.data.itemCode);
                      setValue("autoItemCode", true);
                    } catch (error) {
                      toast.error(getErrorMessage(error, 'Could not generate item code'));
                    }
                  }}
                >
                  Generate
                </button>
              </div>
              <label className='mt-2 flex items-center gap-2 text-sm text-primaryText'>
                <input type='checkbox' className='h-4 w-4' {...register("autoItemCode")} />
                Auto-generate on save
              </label>
            </FormField>
          </div>
          <div className='grid gap-4 sm:grid-cols-3'>
            <FormField
              label='Base price (€)'
              required
              error={errors.price?.message}
              tooltip='Required positive number. Default selling price before discount.'
            >
              <FormInput
                type='number'
                step='0.01'
                min='0'
                error={Boolean(errors.price)}
                {...register("price")}
              />
            </FormField>
            <FormField
              label='Discount price (€)'
              error={errors.discountPrice?.message}
              tooltip='Optional. Must be lower than the base price. Leave empty for no discount.'
            >
              <FormInput
                type='number'
                step='0.01'
                min='0'
                error={Boolean(errors.discountPrice)}
                {...register("discountPrice")}
              />
            </FormField>
            <FormField
              label='Stock'
              error={errors.stock?.message}
              tooltip='Whole number from 0. Used when there are no variants. With variants, stock is the sum of variant stock.'
            >
              <FormInput
                type='number'
                min='0'
                step='1'
                error={Boolean(errors.stock)}
                {...register("stock")}
              />
            </FormField>
          </div>
          <div className='space-y-3 rounded-lg border border-borderDefault p-4'>
            <h4 className='font-semibold text-heading'>Primary product measurements</h4>
            <FormField label='Show size or weight first'>
              <Controller name='productMeasure' control={control} render={({ field }) => (
                <HeadlessSelect aria-label='Primary measurement' value={field.value} onChange={field.onChange}
                  options={[{ value: 'size', label: 'Size' }, { value: 'weight', label: 'Weight' }]} />
              )} />
            </FormField>
            <div className='grid gap-4 sm:grid-cols-3'>
              <FormField label='Width (cm)'><FormInput type='number' min='0' step='0.1' {...register('productWidthCm')} /></FormField>
              <FormField label='Height (cm)'><FormInput type='number' min='0' step='0.1' {...register('productHeightCm')} /></FormField>
              <FormField label='Depth (cm)'><FormInput type='number' min='0' step='0.1' {...register('productDepthCm')} /></FormField>
            </div>
            <FormField label='Dimensions' error={errors.productDimensions?.message} tooltip='Optional display dimensions, such as 40 × 58 × 20 cm.'>
              <FormInput {...register('productDimensions')} placeholder='40 × 58 × 20 cm' />
            </FormField>
            <div className='grid gap-4 sm:grid-cols-2'>
              <FormField label='Weight (g)'><FormInput type='number' min='0' step='0.1' {...register('productWeightGr')} /></FormField>
              <FormField label='Calculated CBM / unit'><FormInput value={productCbm} readOnly /></FormField>
            </div>
            <p className='text-xs text-mutedText'>Primary display: {productMeasure === 'weight' ? 'weight' : 'size'}. Both measurements are saved when entered.</p>
          </div>
          <div className='flex flex-wrap gap-6'>
            <div className="w-48">
              <FormField label="Publication" error={errors.lifecycle?.message}>
                <Controller name="lifecycle" control={control} render={({ field }) => (
                  <HeadlessSelect aria-label="Publication" value={field.value ?? "published"} onChange={field.onChange}
                    options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }, { value: "archived", label: "Archived" }]} />
                )} />
              </FormField>
            </div>
            <label className='flex items-center gap-2 text-sm text-primaryText'>
              <input
                type='checkbox'
                className='h-4 w-4'
                {...register("isFeatured")}
              />
              Featured
            </label>
            <label className='flex items-center gap-2 text-sm text-primaryText'>
              <input type='checkbox' className='h-4 w-4' {...register("isB2B")} />
              B2B (quotation)
            </label>
            <label className='flex items-center gap-2 text-sm text-primaryText'>
              <input type='checkbox' className='h-4 w-4' {...register("isB2C")} />
              B2C (direct purchase)
            </label>
          </div>
        </section>
        </TabPanel>

        <TabPanel id='images' active={tab === 'images'} className='space-y-6'>
        <section className='surface-card space-y-4 p-6'>
          <div className='flex items-center justify-between gap-3'>
            <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Images</h2>
            <div className='flex gap-2'>
              <ProductImageSource
                onUploaded={(urls) => {
                  rememberUploads(urls);
                  imageFields.replace([
                    ...watch('images').filter((image) => image.url.trim()),
                      ...urls.map((url) => ({ url, altEn: titleEn })),
                  ]);
                }}
                onAddUrl={() => {
                  if (!watch('images').some((image) => !image.url.trim())) {
                    imageFields.append({ ...emptyImageRow }, { shouldFocus: false });
                  }
                }}
              />
            </div>
          </div>
          <ImageGuideNote guide='product' />
          {errors.images?.root?.message && (
            <p className='text-sm text-red-600'>{errors.images.root.message}</p>
          )}
          {errors.images?.message && (
            <p className='text-sm text-red-600'>{errors.images.message}</p>
          )}
          <div className='space-y-4'>
            {imageFields.fields.map((field, index) => (
              <div
                key={field.id}
                className='grid gap-4 rounded-lg border border-borderDefault p-4 sm:grid-cols-[5rem_1fr_1fr_auto]'
              >
                {watch(`images.${index}.url`) ? (
                  <img
                    src={watch(`images.${index}.url`)}
                    alt=""
                    className='h-16 w-16 rounded-lg object-cover'
                  />
                ) : (
                  <span className='flex h-16 w-16 items-center justify-center rounded-lg border border-dashed border-borderDefault text-[10px] text-mutedText'>
                    Preview
                  </span>
                )}
                <ImageUrlDetails initialOpen={!watch(`images.${index}.url`)} title='Image URL'>
                  <FormField label='Image URL' required error={errors.images?.[index]?.url?.message}>
                    <FormInput placeholder='https://...' error={Boolean(errors.images?.[index]?.url)} {...register(`images.${index}.url`)} />
                  </FormField>
                </ImageUrlDetails>
                <FormField
                  label='Alt text'
                  error={errors.images?.[index]?.altEn?.message}
                  tooltip='English alt text. Other languages are auto-translated on save.'
                >
                  <FormInput {...register(`images.${index}.altEn`)} />
                </FormField>
                <div className='flex items-end gap-2'>
                  {(imageFields.fields.length > 1 || watch(`images.${index}.url`)) && (
                    <button
                      type='button'
                      className='btn-secondary mb-0.5'
                      onClick={() => {
                        const { images, variants: rows } = getValues();
                        const left = images.filter((_, i) => i !== index);
                        if (left.length) imageFields.remove(index);
                        else imageFields.replace([{ ...emptyImageRow }]);
                        discardPhotos([images[index]?.url ?? ''], { images: left, variants: rows });
                      }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
        </TabPanel>

        <TabPanel id='variants' active={tab === 'variants'} className='space-y-6'>
        <section className='surface-card space-y-4 p-6'>
          <div className='flex items-center justify-between gap-3'>
            <div>
              <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Variant builder</h2>
              <p className='text-xs text-mutedText'>
                Add rows for each color / size / weight combination. Upload a distinct
                image set per color so the storefront gallery can filter by swatch.
                Category-specific fields (and any custom fields you add) stay in a
                separate variants object and do not replace these inputs.
              </p>
            </div>
            <button
              type='button'
              className='btn-secondary'
              onClick={() =>
                variantFields.append({
                  ...emptyVariantRow,
                  price:
                    Number(watch("price")) > 0 ? Number(watch("price")) : 0,
                  sku: "",
                })
              }
            >
              Add variant
            </button>
          </div>
          <AddCustomVariantField onAdd={isolatedVariants.addCustomField} />
          {variantFields.fields.length === 0 && (
            <p className='rounded-lg bg-surface-foreground px-3 py-2 text-sm text-secondaryText'>
              No variants yet. Add size/color rows, or save with a default SKU.
            </p>
          )}
          {variantFields.fields.length === 0 && isolatedVariants.fields.length > 0 ? (
            <DynamicVariantFields
              fields={isolatedVariants.fields}
              values={isolatedVariants.state.productDefaults}
              onChange={(key, value) => isolatedVariants.setValue(null, key, value)}
              onRemoveCustom={isolatedVariants.removeCustomField}
            />
          ) : null}
          <div className='space-y-4'>
            {variantFields.fields.map((field, index) => (
              <div
                key={field.id}
                className='space-y-4 rounded-lg border border-borderDefault p-4'
              >
                <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                  <FormField
                    label='Size code'
                    required
                    error={errors.variants?.[index]?.size?.message}
                    tooltip='Internal only. The storefront shows width x height x depth in the title, not S/M/L.'
                  >
                    <Controller
                      name={`variants.${index}.size`}
                      control={control}
                      render={({ field: sizeField }) => (
                        <HeadlessSelect
                          aria-label={`Variant ${index + 1} size`}
                          value={sizeField.value}
                          onChange={sizeField.onChange}
                          error={Boolean(errors.variants?.[index]?.size)}
                          options={SIZE_OPTIONS}
                        />
                      )}
                    />
                  </FormField>
                  <FormField
                    label='Color name'
                    required
                    error={errors.variants?.[index]?.color?.message}
                    tooltip='English color name. Auto-translated on save.'
                  >
                    <FormInput
                      error={Boolean(errors.variants?.[index]?.color)}
                      {...register(`variants.${index}.color`)}
                    />
                  </FormField>
                  <FormField
                    label='Hex code'
                    required
                    error={errors.variants?.[index]?.colorHex?.message}
                  >
                    <div className='flex items-center gap-2'>
                      <input
                        type='color'
                        className='h-10 w-12 cursor-pointer rounded border border-borderDefault bg-transparent p-1'
                        value={watch(`variants.${index}.colorHex`) || '#C4A574'}
                        onChange={(event) =>
                          setValue(`variants.${index}.colorHex`, event.target.value)
                        }
                      />
                      <FormInput
                        error={Boolean(errors.variants?.[index]?.colorHex)}
                        {...register(`variants.${index}.colorHex`)}
                      />
                    </div>
                  </FormField>
                </div>
                <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                  <FormField label='Variant item code'>
                    <FormInput placeholder='Generated from product code and color' {...register(`variants.${index}.itemCode`)} />
                  </FormField>
                  <FormField label='Variant slug'>
                    <FormInput placeholder='Generated from color and size' {...register(`variants.${index}.slug`)} />
                  </FormField>
                </div>
                <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                  <FormField
                    label='SKU'
                    required
                    error={errors.variants?.[index]?.sku?.message}
                  >
                    <FormInput
                      error={Boolean(errors.variants?.[index]?.sku)}
                      {...register(`variants.${index}.sku`)}
                    />
                  </FormField>
                  <FormField
                    label='Variant price (€)'
                    required
                    error={errors.variants?.[index]?.price?.message}
                  >
                    <FormInput
                      type='number'
                      step='0.01'
                      min='0'
                      error={Boolean(errors.variants?.[index]?.price)}
                      {...register(`variants.${index}.price`)}
                    />
                  </FormField>
                  <FormField
                    label='Stock'
                    required
                    error={errors.variants?.[index]?.stock?.message}
                  >
                    <FormInput
                      type='number'
                      min='0'
                      step='1'
                      error={Boolean(errors.variants?.[index]?.stock)}
                      {...register(`variants.${index}.stock`)}
                    />
                  </FormField>
                  <FormField label='Weight (gr)' error={errors.variants?.[index]?.weight?.message}>
                    <FormInput type='number' min='0' {...register(`variants.${index}.weight`)} />
                  </FormField>
                </div>
                <div className='flex items-end gap-2'>
                  <div className='flex-1'>
                    <ImageUrlDetails id={`variant-image-details-${index}`} initialOpen={!watch(`variants.${index}.imagesText`)} title='Variant image URLs'>
                      <FormField label='Variant / color image URLs' error={errors.variants?.[index]?.imagesText?.message} tooltip='Images for this color. Selecting this swatch on the storefront shows only this set.'>
                        <FormInput id={`variant-image-url-${index}`} placeholder='https://..., https://...' error={Boolean(errors.variants?.[index]?.imagesText)} {...register(`variants.${index}.imagesText`)} />
                      </FormField>
                    </ImageUrlDetails>
                  </div>
                  <ProductImageSource
                    label="Add variant images"
                    onUploaded={(urls) => {
                      rememberUploads(urls);
                      const current = watch(`variants.${index}.imagesText`) ?? '';
                      const next = [...current.split(',').map((item) => item.trim()).filter(Boolean), ...urls];
                      setValue(`variants.${index}.imagesText`, next.join(', '));
                    }}
                    onAddUrl={() => {
                      const details = document.getElementById(`variant-image-details-${index}`) as HTMLDetailsElement | null;
                      if (details) details.open = true;
                      const input = document.getElementById(`variant-image-url-${index}`) as HTMLInputElement | null;
                      input?.focus({ preventScroll: true });
                    }}
                  />
                  <button
                    type='button'
                    className='btn-secondary'
                    onClick={() => {
                      const { images, variants: rows } = getValues();
                      variantFields.remove(index);
                      discardPhotos(splitUrls(rows[index]?.imagesText), { images, variants: rows.filter((_, i) => i !== index) });
                    }}
                  >
                    Remove variant
                  </button>
                </div>
                {splitUrls(watch(`variants.${index}.imagesText`)).length > 0 && (
                  <ul className='flex flex-wrap gap-3' aria-label='Variant photos'>
                    {splitUrls(watch(`variants.${index}.imagesText`)).map((url, photo) => (
                      <li key={`${url}-${photo}`} className='space-y-1 text-center'>
                        <img src={url} alt={`Variant photo ${photo + 1}`} className='h-16 w-16 rounded-lg object-cover' />
                        <button
                          type='button'
                          className='text-xs text-red-600 hover:underline'
                          aria-label={`Remove variant photo ${photo + 1}`}
                          onClick={() => {
                            const { images, variants: rows } = getValues();
                            const imagesText = splitUrls(rows[index]?.imagesText).filter((_, i) => i !== photo).join(', ');
                            setValue(`variants.${index}.imagesText`, imagesText, { shouldDirty: true });
                            discardPhotos([url], { images, variants: rows.map((row, i) => (i === index ? { ...row, imagesText } : row)) });
                          }}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                <ImageGuideNote guide='product' />
                <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
                  <FormField label='Width (cm)'>
                    <FormInput type='number' min='0' step='0.1' {...register(`variants.${index}.widthCm`)} />
                  </FormField>
                  <FormField label='Height (cm)'>
                    <FormInput type='number' min='0' step='0.1' {...register(`variants.${index}.heightCm`)} />
                  </FormField>
                  <FormField label='Depth (cm)'>
                    <FormInput type='number' min='0' step='0.1' {...register(`variants.${index}.depthCm`)} />
                  </FormField>
                  <FormField
                    label='Storefront size (D:W x H)'
                    tooltip='Shown on the product page instead of S/M/L. Example: D:90x120 or 40x35x15 cm. Leave blank to build from width/height/depth.'
                  >
                    <FormInput
                      placeholder='D:90x120'
                      {...register(`variants.${index}.dimensions`)}
                    />
                  </FormField>
                  <label className='flex items-center gap-2 pt-6 text-sm text-primaryText'>
                    <input type='checkbox' className='h-4 w-4' {...register(`variants.${index}.isPrimary`)} />
                    Primary variant
                  </label>
                </div>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FormField label='Variant title (English)'>
                    <FormInput {...register(`variants.${index}.titleEn`)} />
                  </FormField>
                  <FormField label='Variant description (English)'>
                    <FormTextarea rows={3} {...register(`variants.${index}.descriptionEn`)} />
                  </FormField>
                  <FormField label='Variant specifications (English)'>
                    <FormTextarea rows={3} {...register(`variants.${index}.specificationsEn`)} />
                  </FormField>
                  <FormField label='Variant manufacturer (English)'>
                    <FormInput {...register(`variants.${index}.manufacturerEn`)} />
                  </FormField>
                  <FormField label='Variant materials (English)'>
                    <FormTextarea rows={3} {...register(`variants.${index}.materialsEn`)} />
                  </FormField>
                </div>
                <DynamicVariantFields
                  fields={isolatedVariants.fields}
                  values={isolatedVariants.valuesFor(field.id)}
                  onChange={(key, value) => isolatedVariants.setValue(field.id, key, value)}
                  onReady={() => isolatedVariants.seedVariant(field.id)}
                  onRemoveCustom={
                    index === 0 ? isolatedVariants.removeCustomField : undefined
                  }
                />
              </div>
            ))}
          </div>
        </section>
        </TabPanel>

        <TabPanel id='customization' active={tab === 'customization'} className='space-y-6'>
        <section className='surface-card space-y-4 p-6'>
          <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>Customization & volume pricing</h2>
          <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <label className='flex items-center gap-2 text-sm text-primaryText'>
              <input type='checkbox' className='h-4 w-4' {...register('customizationEnabled')} />
              Customizable
            </label>
            <FormField label='MOQ (default 50 pcs)' error={errors.customizationMoq?.message}>
              <FormInput type='number' min='1' {...register('customizationMoq')} />
            </FormField>
            <FormField label='Base branded surcharge (€)'>
              <FormInput type='number' min='0' step='0.01' {...register('brandedSurcharge')} />
            </FormField>
            <FormField label='Units per box'>
              <FormInput type='number' min='1' {...register('boxUnits')} />
            </FormField>
            <FormField label='Unit type' error={errors.unitType?.message}>
              <Controller name='unitType' control={control} render={({ field }) => (
                <HeadlessSelect aria-label='Unit type' value={field.value} onChange={field.onChange}
                  options={[{ value: 'piece', label: 'Piece' }, { value: 'set', label: 'Set' }, { value: 'dozen', label: 'Dozen' }]} />
              )} />
            </FormField>
            <FormField label='Minimum order qty'>
              <FormInput type='number' min='1' {...register('minimumOrderQty')} />
            </FormField>
            <FormField label='HS code'>
              <FormInput placeholder='630510' {...register('hsCode')} />
            </FormField>
            <FormField label='Country of origin'>
              <FormInput {...register('countryOfOrigin')} />
            </FormField>
            <FormField label='Full-box extra discount %'>
              <FormInput type='number' min='0' max='100' step='0.1' {...register('boxExtraDiscount')} />
            </FormField>
          </div>
          <div className='grid gap-4 sm:grid-cols-4'>
            <FormField label='Box L (cm)'>
              <FormInput type='number' min='0' step='0.1' {...register('boxLength')} />
            </FormField>
            <FormField label='Box W (cm)'>
              <FormInput type='number' min='0' step='0.1' {...register('boxWidth')} />
            </FormField>
            <FormField label='Box H (cm)'>
              <FormInput type='number' min='0' step='0.1' {...register('boxHeight')} />
            </FormField>
            <FormField label='CBM / unit'>
              <FormInput value={cbmPreview} readOnly />
            </FormField>
          </div>

          <Controller
            name='cartonOptions'
            control={control}
            render={({ field }) => (
              <div className='space-y-2'>
                <CartonOptionsEditor
                  value={field.value}
                  onChange={field.onChange}
                  showErrors={isSubmitted}
                  fallback={{ length: Number(boxLength) || 0, width: Number(boxWidth) || 0, height: Number(boxHeight) || 0, units: Number(boxUnits) || 0 }}
                />
                {errors.cartonOptions?.message && (
                  <p className='text-sm text-error' role='alert'>{errors.cartonOptions.message}</p>
                )}
              </div>
            )}
          />

          {unitType === 'set' ? (
            <fieldset className='space-y-3 rounded-lg border border-border-default p-4'>
              <div className='flex flex-wrap items-start justify-between gap-3'>
                <div>
                  <legend className='text-sm font-semibold text-heading'>
                    Set contents{setTotal > 0 ? ` · set of ${setTotal} pieces` : ''}
                  </legend>
                  <p className='mt-1 text-xs text-muted-text'>
                    One row per kind of piece. Price, minimum order, units per box and carton size above all count whole sets.
                    Sizes are optional; leave 0 to hide them.
                  </p>
                </div>
                <button type='button' className='btn-secondary' onClick={() => setPieceFields.append({ ...emptySetPieceRow })}>
                  Add piece
                </button>
              </div>
              <label className='flex items-center gap-2 text-sm text-primaryText'>
                <input type='checkbox' className='h-4 w-4' {...register('setNested')} />
                Nested: the pieces stack inside each other (e.g. planter shelves, baskets)
              </label>
              <div className='flex flex-wrap items-center gap-2' role='group' aria-label='Set templates'>
                <span className='text-xs font-medium text-muted-text'>Start from a template:</span>
                {SET_TEMPLATES.map((template) => (
                  <button key={template.id} type='button' className='btn-secondary px-3 py-1 text-xs' onClick={() => void applySetTemplate(template.id)}>
                    {template.label}
                  </button>
                ))}
              </div>
              <p className='text-xs text-muted-text'>Templates fill the pieces and quantities only. Enter the real sizes for each piece.</p>
              {setPieceFields.fields.map((field, index) => {
                const rowErrors = errors.setPieces?.[index];
                return (
                  <div key={field.id} className='grid gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_minmax(0,1fr)_5rem_repeat(4,minmax(0,6rem))_auto]'>
                    <FormField label='Piece'>
                      <Controller name={`setPieces.${index}.name`} control={control} render={({ field: nameField }) => (
                        <HeadlessSelect aria-label={`Piece ${index + 1} name`} value={nameField.value} onChange={nameField.onChange}
                          options={SET_PIECE_NAME_OPTIONS.map((option) => ({ ...option }))} />
                      )} />
                    </FormField>
                    <FormField label='Own name (shown as typed)' error={rowErrors?.label?.message}>
                      <FormInput disabled={setPieces?.[index]?.name !== 'custom'} placeholder='e.g. Placemat' {...register(`setPieces.${index}.label`)} />
                    </FormField>
                    <FormField label='Qty' error={rowErrors?.quantity?.message}>
                      <FormInput type='number' min='1' {...register(`setPieces.${index}.quantity`)} />
                    </FormField>
                    <FormField label='W (cm)'>
                      <FormInput type='number' min='0' step='0.1' {...register(`setPieces.${index}.widthCm`)} />
                    </FormField>
                    <FormField label='H (cm)'>
                      <FormInput type='number' min='0' step='0.1' {...register(`setPieces.${index}.heightCm`)} />
                    </FormField>
                    <FormField label='D (cm)'>
                      <FormInput type='number' min='0' step='0.1' {...register(`setPieces.${index}.depthCm`)} />
                    </FormField>
                    <FormField label='Weight (kg)'>
                      <FormInput type='number' min='0' step='0.01' {...register(`setPieces.${index}.weightKg`)} />
                    </FormField>
                    <button type='button' className='btn-secondary self-end' onClick={() => setPieceFields.remove(index)}>
                      Remove
                    </button>
                  </div>
                );
              })}
              {errors.setPieces?.message || errors.setPieces?.root?.message ? (
                <p role='alert' className='text-sm text-error'>{errors.setPieces?.message ?? errors.setPieces?.root?.message}</p>
              ) : null}
            </fieldset>
          ) : null}

          <div className='flex items-center justify-between gap-3'>
            <h4 className='text-sm font-semibold text-heading'>Customization sides</h4>
            <button
              type='button'
              className='btn-secondary'
              onClick={() =>
                sideFields.append({
                  key: `side-${sideFields.fields.length + 1}`,
                  labelEn: '',
                  extraPrice: 0,
                })
              }
            >
              Add side
            </button>
          </div>
          <div className='space-y-3'>
            {sideFields.fields.map((field, index) => (
              <div key={field.id} className='grid gap-3 sm:grid-cols-4'>
                <FormField label='Key' error={errors.customizationSides?.[index]?.key?.message}>
                  <FormInput {...register(`customizationSides.${index}.key`)} />
                </FormField>
                <FormField label='Label (English)' error={errors.customizationSides?.[index]?.labelEn?.message}>
                  <FormInput {...register(`customizationSides.${index}.labelEn`)} />
                </FormField>
                <FormField label='Extra € / unit'>
                  <FormInput
                    type='number'
                    min='0'
                    step='0.01'
                    {...register(`customizationSides.${index}.extraPrice`)}
                  />
                </FormField>
                {sideFields.fields.length > 1 ? (
                  <button
                    type='button'
                    className='btn-secondary mt-6'
                    onClick={() => sideFields.remove(index)}
                  >
                    Remove
                  </button>
                ) : (
                  <div />
                )}
              </div>
            ))}
          </div>
          {sideFields.fields.length === 0 ? (
            <button
              type='button'
              className='btn-secondary'
              onClick={() => sideFields.replace(defaultCustomizationSides)}
            >
              Load default sides
            </button>
          ) : null}

          <div className='flex items-center justify-between gap-3 pt-2'>
            <h4 className='text-sm font-semibold text-heading'>Tiered volume pricing</h4>
            <button
              type='button'
              className='btn-secondary'
              onClick={() =>
                volumeFields.append({
                  minQty: 1,
                  maxQty: '',
                  discountPct: 0,
                  unitPrice: '',
                })
              }
            >
              Add tier
            </button>
          </div>
          <div className='space-y-3'>
            {volumeFields.fields.map((field, index) => (
              <div key={field.id} className='grid gap-3 sm:grid-cols-5'>
                <FormField label='Min qty'>
                  <FormInput type='number' min='1' {...register(`volumeTiers.${index}.minQty`)} />
                </FormField>
                <FormField label='Max qty (blank = +)'>
                  <FormInput placeholder='∞' {...register(`volumeTiers.${index}.maxQty`)} />
                </FormField>
                <FormField label='Discount %'>
                  <FormInput type='number' min='0' max='100' {...register(`volumeTiers.${index}.discountPct`)} />
                </FormField>
                <FormField label='Unit price € (optional)'>
                  <FormInput
                    type='number'
                    min='0'
                    step='0.01'
                    placeholder='e.g. 1.85'
                    {...register(`volumeTiers.${index}.unitPrice`)}
                  />
                </FormField>
                {volumeFields.fields.length > 1 ? (
                  <button type='button' className='btn-secondary mt-6' onClick={() => volumeFields.remove(index)}>
                    Remove tier
                  </button>
                ) : (
                  <div />
                )}
              </div>
            ))}
          </div>
        </section>

        <Controller
          name='customizationModules'
          control={control}
          render={({ field }) => (
            <CustomizationModulesEditor
              value={field.value}
              onChange={field.onChange}
              enabled={watch('customizationEnabled')}
              showErrors={isSubmitted}
            />
          )}
        />
        </TabPanel>

        <TabPanel id='seo' active={tab === 'seo'} className='space-y-6'>
        <section className='surface-card p-6'>
          <h2 className='border-b border-border-default pb-3 text-base font-semibold text-heading'>SEO (optional)</h2>
          <div className='mt-4 space-y-4'>
          <p className='text-xs text-mutedText'>Leave these blank to use the product name and description.</p>
          <div className='grid gap-4 sm:grid-cols-2'>
            <FormField label='Meta title (English)'>
              <FormInput {...register("metaTitleEn")} />
            </FormField>
            <FormField label='Meta description (English)'>
              <FormTextarea rows={3} {...register("metaDescriptionEn")} />
            </FormField>
          </div>
          <div className='grid gap-4 sm:grid-cols-2'>
            <FormField
              label='Keywords'
              tooltip='Optional comma-separated keywords, e.g. jute, tote, eco.'
            >
              <FormInput
                placeholder='jute, bag, eco'
                {...register("keywords")}
              />
            </FormField>
            <FormField
              label='Canonical URL'
              error={errors.canonicalUrl?.message}
            >
              <FormInput
                placeholder='https://example.com/products/...'
                error={Boolean(errors.canonicalUrl)}
                {...register("canonicalUrl")}
              />
            </FormField>
          </div>
          </div>
        </section>
        </TabPanel>

        <div className='sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center gap-3 rounded-xl border border-border-default bg-surface-card/95 px-5 py-3 shadow-popover backdrop-blur'>
          {submitProgress ? (
            <span role='status' aria-live='polite' className='flex items-center gap-2 text-sm text-secondary-text'>
              <Spinner size={14} /> {submitProgress}
            </span>
          ) : (
            <span className='hidden text-sm text-muted-text sm:inline'>Fields marked * are required.</span>
          )}
          <div className='ml-auto flex items-center gap-2'>
            <Button variant='ghost' onClick={onCancel}>
              Cancel
            </Button>
            <Button variant='secondary' icon='eye' onClick={() => setShowPreview(true)}>
              Preview
            </Button>
            <Button type='submit' loading={isSubmitting} loadingText='Saving…'>
              {submitLabel}
            </Button>
          </div>
        </div>
      </form>
      {showPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowPreview(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Product preview" onKeyDown={(event) => { if (event.key === 'Escape') setShowPreview(false); }} className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Preview before saving</p><h2 className="mt-1 text-2xl font-semibold">{titleEn || 'Untitled product'}</h2></div>
              <button type="button" autoFocus className="btn-secondary" onClick={() => setShowPreview(false)} aria-label="Close preview">Close</button>
            </div>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div className="grid grid-cols-2 gap-2">
                {watch('images').filter((image) => image.url.trim()).length ? watch('images').filter((image) => image.url.trim()).map((image, index) => (
                  <img key={`${image.url}-${index}`} src={image.url} alt={image.altEn || titleEn || 'Product preview'} className="aspect-square w-full rounded-lg bg-slate-100 object-cover" />
                )) : <div className="col-span-2 flex aspect-square items-center justify-center rounded-lg bg-slate-100 text-slate-500">No product images yet</div>}
              </div>
              <div className="space-y-4 text-sm">
                <p className="text-slate-500">{mainChoices.find((category) => category._id === categoryId)?.name}{subCategoryId ? ` / ${subcategories.find((category) => category._id === subCategoryId)?.name ?? ''}` : ''}</p>
                <p className="whitespace-pre-wrap text-slate-700">{watch('descriptionEn') || 'Add a description to preview it here.'}</p>
                <p className="font-semibold">€{Number(watch('price') || 0).toFixed(2)}</p>
                <p>Item code: {autoItemCode ? 'Assigned when saved' : watch('itemCode') || 'Not set'}</p>
                <p>Status: {watch('lifecycle') || 'published'}</p>
                {watch('variants').length > 0 && <div><p className="font-semibold">Variants</p><ul className="mt-2 space-y-1">{watch('variants').map((variant, index) => <li key={index}>{variant.color || 'Color'} · {variant.size} · {variant.sku || 'SKU pending'}{variant.itemCode ? ` · ${variant.itemCode}` : ''}{variant.slug ? ` · ${variant.slug}` : ''}</li>)}</ul></div>}
              </div>
            </div>
            <p className="mt-6 text-xs text-slate-500">Illustrative admin preview. Saving may change translated text, images, and calculated fields.</p>
          </div>
        </div>
      )}
    </div>
  );
}
