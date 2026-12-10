import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { Category, CreateCategoryRequest } from '@/types';
import { slugify } from '@/utils';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { ImageField } from '@/components/media/ImageField';

const optionalLongText = (message: string) =>
  z.string().refine((value) => {
    const trimmed = value.trim();
    return trimmed.length === 0 || trimmed.length >= 10;
  }, message);

const categoryFormSchema = z
  .object({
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
      ...defaultValues,
    },
  });

  const nameEn = watch('nameEn');
  const slug = watch('slug');
  const selectedParent = watch('parentCategory');
  const image = watch('image');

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

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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

      <ImageField
        label="Image"
        url={image ?? ''}
        required={!selectedParent}
        error={errors.image?.message}
        tooltip="Required for main categories. Shown in the shop menu and on the categories page. Remove or replace also deletes the file from Cloudinary."
        onChange={(next) => setValue('image', next, { shouldValidate: true })}
      />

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
    nameEn: category.translations?.en?.name || category.name,
    descriptionEn: category.translations?.en?.description || category.description,
    parentCategory: parentId,
    slug: category.slug,
    sortOrder: category.sortOrder,
    isActive: category.isActive,
    image: category.image ?? '',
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
    description: descriptionEn,
    slug: optionalText(values.slug),
    parentCategory: values.parentCategory ? values.parentCategory : null,
    sortOrder: values.sortOrder,
    isActive: values.isActive,
    image: values.image?.trim() ?? '',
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
