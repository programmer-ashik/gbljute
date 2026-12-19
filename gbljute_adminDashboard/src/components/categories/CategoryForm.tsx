import { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Category, CreateCategoryRequest } from '@/types';
import { slugify } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { TabPanel, Tabs } from '@/components/ui/Tabs';
import { useUploadCategoryImagesMutation } from '@/services/api/endpoints/uploadApi';
import { toast } from 'react-toastify';
import { ImageGuideNote } from '@/components/media/ImageGuideNote';

const optionalLongText = (message: string) =>
  z.string().refine((value) => {
    const trimmed = value.trim();
    return trimmed.length === 0 || trimmed.length >= 10;
  }, message);

const categoryFormSchema = z
  .object({
    attributes: z.array(z.object({
      key: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/, 'Use a letter followed by letters, digits or underscores'),
      label: z.string().min(1).max(80), type: z.enum(['text','number','select']), optionsText: z.string(),
      required: z.boolean(), buyerVisible: z.boolean(), filterable: z.boolean(), variantDefining: z.boolean(),
    })).max(50).optional(),
    nameEn: z.string().min(2, 'English name must be at least 2 characters'),
    descriptionEn: optionalLongText('Leave empty, or write at least 10 characters'),
    parentCategory: z.string().optional(),
    slug: z.string().refine((value) => {
      const trimmed = value.trim();
      return trimmed.length === 0 || trimmed.length >= 2;
    }, 'Leave empty to auto-generate, or enter at least 2 characters'),
    sortOrder: z.coerce.number().int('Sort order must be a whole number').min(0, 'Sort order cannot be negative'),
    isActive: z.boolean(),
    image: z.string().optional(),
    images: z.array(z.string()).max(12).optional(),
  })
  .superRefine((values, ctx) => {
    if (!values.parentCategory && !values.image?.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Main categories need an image for the shop menu and categories page',
        path: ['image'],
      });
    }
  });

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

interface ParentOption extends Category {
  depth?: number;
}

interface CategoryFormProps {
  defaultValues?: Partial<CategoryFormValues>;
  parentOptions: ParentOption[];
  excludedParentIds?: string[];
  currentId?: string;
  onSubmit: (values: CategoryFormValues) => void | Promise<void>;
  onCancel: () => void;
  isSubmitting?: boolean;
  submitLabel?: string;
}

export function CategoryForm({
  defaultValues,
  parentOptions,
  excludedParentIds = [],
  currentId,
  onSubmit,
  onCancel,
  isSubmitting,
  submitLabel = 'Save',
}: CategoryFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: {
      nameEn: '',
      descriptionEn: '',
      parentCategory: '',
      slug: '',
      sortOrder: 0,
      isActive: true,
      image: '',
      images: [],
      ...defaultValues,
    },
  });

  const attributes = useFieldArray({ control, name: 'attributes' });
  const [tab, setTab] = useState<'details' | 'images' | 'attributes'>('details');
  const nameEn = watch('nameEn');
  const slug = watch('slug');
  const selectedParent = watch('parentCategory');
  const image = watch('image');
  const images = watch('images') ?? [];
  const [uploadCategoryImages, { isLoading: isUploading }] = useUploadCategoryImagesMutation();
  const setImages = (next: string[]) => {
    setValue('images', next, { shouldValidate: true });
    setValue('image', next[0] ?? '', { shouldValidate: true });
  };

  useEffect(() => {
    if (!slug && nameEn) {
      setValue('slug', slugify(nameEn));
    }
  }, [nameEn, slug, setValue]);

  const parents = parentOptions.filter((category) => {
    if (category._id === currentId) return false;
    if (excludedParentIds.includes(category._id)) return false;
    if (!category.isActive && category._id !== selectedParent) return false;
    return true;
  });

  const parentSelectOptions = [
    {
      value: '',
      label: 'None — create as main category',
      description: 'Top-level category. You can add children later.',
    },
    ...parents.map((category) => {
      const depth = category.depth ?? 0;
      const prefix = depth > 0 ? `${'— '.repeat(depth)}` : '';
      return {
        value: category._id,
        label: `${prefix}${category.name}`,
        description:
          depth === 0
            ? 'Main category — the new item becomes its subcategory'
            : `Subcategory (level ${depth + 1}) — the new item becomes a nested child`,
      };
    }),
  ];

  const tabErrors = {
    details: Boolean(errors.nameEn || errors.descriptionEn || errors.parentCategory || errors.slug || errors.sortOrder),
    images: Boolean(errors.image || errors.images),
    attributes: Boolean(errors.attributes),
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (invalid) => {
        if (invalid.nameEn || invalid.descriptionEn || invalid.parentCategory || invalid.slug || invalid.sortOrder) setTab('details');
        else if (invalid.image || invalid.images) setTab('images');
        else if (invalid.attributes) setTab('attributes');
      })}
      className="space-y-4"
    >
      <Tabs
        label="Category form sections"
        sticky={false}
        value={tab}
        onChange={setTab}
        className="!mb-2"
        tabs={[
          { id: 'details', label: 'Details', error: tabErrors.details },
          { id: 'images', label: 'Images', count: (images.length ? images : image ? [image] : []).length, error: tabErrors.images },
          { id: 'attributes', label: 'Attributes', count: attributes.fields.length, error: tabErrors.attributes },
        ]}
      />

      <TabPanel id="details" active={tab === 'details'} className="space-y-4">
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
        Enter English only. Spanish, Dutch, German, and Arabic are generated automatically when you save.
      </p>
      <FormField
        label="Name"
        error={errors.nameEn?.message}
        required
        tooltip="Required. Public English title. Other languages are auto-translated on save."
      >
        <FormInput
          error={Boolean(errors.nameEn)}
          placeholder="e.g. Jute Bags"
          {...register('nameEn')}
        />
      </FormField>

      <FormField
        label="Description"
        error={errors.descriptionEn?.message}
        tooltip="Optional. Leave empty, or write at least 10 characters. Auto-translated on save."
      >
        <FormTextarea
          rows={3}
          error={Boolean(errors.descriptionEn)}
          placeholder="Optional — min 10 characters if filled"
          {...register('descriptionEn')}
        />
      </FormField>

      <FormField
        label="Parent Category"
        error={errors.parentCategory?.message}
        tooltip="Leave as None for a main category. Pick any existing category or subcategory to nest this item under it, including children of subcategories."
      >
        <Controller
          name="parentCategory"
          control={control}
          render={({ field }) => (
            <AnimatedSelect
              value={field.value ?? ''}
              onChange={field.onChange}
              options={parentSelectOptions}
              placeholder="None — main category"
            />
          )}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Slug" error={errors.slug?.message}>
          <FormInput {...register('slug')} />
        </FormField>
        <FormField label="Sort order" error={errors.sortOrder?.message}>
          <FormInput type="number" {...register('sortOrder')} />
        </FormField>
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" {...register('isActive')} className="rounded border-slate-300" />
        Active
      </label>
      </TabPanel>

      <TabPanel id="images" active={tab === 'images'} className="space-y-4">
      <FormField label="Category images" required={!selectedParent} error={errors.image?.message}>
        <div className="flex flex-wrap gap-3">
          {(images.length ? images : image ? [image] : []).map((url, index) => (
            <div key={`${url}-${index}`} className="space-y-1">
              <img src={url} alt={`Category image ${index + 1}`} className="h-20 w-20 rounded-lg object-cover" />
              <button type="button" className="block text-sm text-red-600" onClick={() => setImages((images.length ? images : [image ?? '']).filter((_, i) => i !== index))}>Remove</button>
            </div>
          ))}
        </div>
        <label className="btn-secondary inline-flex cursor-pointer items-center">
          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="sr-only" disabled={isUploading} onChange={async (event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            if (!files.length) return;
            try {
              const result = await uploadCategoryImages(files).unwrap();
              setImages([...(images.length ? images : image ? [image] : []), ...result.data.map((asset) => asset.url)]);
            } catch { toast.error('Category image upload failed'); }
          }} />
          {isUploading ? 'Uploading…' : 'Add images (WebP)'}
        </label>
        <ImageGuideNote guide='category' className='mt-2' />
      </FormField>
      </TabPanel>

      <TabPanel id="attributes" active={tab === 'attributes'} className="space-y-3">
        <p className="text-sm">Leave empty to inherit the parent or family definitions. Use a stable key for stored values.</p>
        {attributes.fields.map((f, i) => <fieldset key={f.id} className="grid gap-2 rounded border p-3">
          <legend>Attribute {i + 1}</legend>
          <label>Key <FormInput {...register(`attributes.${i}.key`)} /></label>
          <label>Label <FormInput {...register(`attributes.${i}.label`)} /></label>
          <label>Type <select {...register(`attributes.${i}.type`)}><option value="text">Text</option><option value="number">Number</option><option value="select">Choice</option></select></label>
          {watch(`attributes.${i}.type`) === 'select' && <label>Choices, separated by commas <FormInput {...register(`attributes.${i}.optionsText`)} /></label>}
          <label><input type="checkbox" {...register(`attributes.${i}.required`)} /> Required</label>
          <label><input type="checkbox" {...register(`attributes.${i}.buyerVisible`)} /> Buyer-visible</label>
          <label><input type="checkbox" {...register(`attributes.${i}.filterable`)} /> Catalogue filter</label>
          <label><input type="checkbox" {...register(`attributes.${i}.variantDefining`)} /> Variant-defining</label>
          {errors.attributes?.[i] && <p role="alert">Enter a valid key and label.</p>}
          <button type="button" className="btn-secondary" onClick={() => attributes.remove(i)}>Remove field</button>
        </fieldset>)}
        <button type="button" className="btn-secondary" onClick={() => attributes.append({
          key:'', label:'', type:'text', optionsText:'', buyerVisible:false, filterable:false, required:false, variantDefining:true,
        })}>Add attribute</button>
      </TabPanel>
      <div className="flex justify-end gap-3 pt-2">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}

export function categoryToFormValues(category: Category): CategoryFormValues {
  const parentId =
    typeof category.parentCategory === 'string'
      ? category.parentCategory
      : category.parentCategory
        ? String(category.parentCategory)
        : '';

  return {
    attributes: (category.attributeDefinitions ?? []).map(f => ({
      key:f.key, label:f.label, type:f.type === 'textarea' ? 'text' : f.type, optionsText:f.options?.join(', ') ?? '',
      buyerVisible: Boolean(f.buyerVisible), required: Boolean(f.required), filterable: Boolean(f.filterable), variantDefining:f.variantDefining ?? true,
    })),
    nameEn: category.translations?.en?.name || category.name,
    descriptionEn: category.translations?.en?.description || category.description,
    parentCategory: parentId,
    slug: category.slug,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    image: category.image ?? '',
    images: category.images?.length ? category.images : category.image ? [category.image] : [],
  };
}

function optionalText(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function formValuesToCreatePayload(values: CategoryFormValues): CreateCategoryRequest {
  const descriptionEn = optionalText(values.descriptionEn);

  return {
    name: values.nameEn.trim(),
    attributeDefinitions: values.attributes?.map(({ optionsText, ...f }) => ({
      ...f, source:'category', options:f.type === 'select' ? optionsText.split(',').map(s => s.trim()).filter(Boolean) : undefined,
    })),
    description: descriptionEn,
    slug: optionalText(values.slug),
    parentCategory: values.parentCategory ? values.parentCategory : null,
    sortOrder: values.sortOrder,
    isActive: values.isActive,
    image: values.image?.trim() ?? '',
    images: values.images ?? (values.image ? [values.image] : []),
    translations: {
      en: {
        name: values.nameEn.trim(),
        ...(descriptionEn ? { description: descriptionEn } : {}),
      },
    },
  };
}

export function formValuesToUpdatePayload(values: CategoryFormValues) {
  return formValuesToCreatePayload(values);
}
