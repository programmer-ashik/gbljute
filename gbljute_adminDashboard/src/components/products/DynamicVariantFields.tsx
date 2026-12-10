import { useEffect } from 'react';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import type { VariantAttributeMap, VariantFieldDefinition } from '@/types/variantField.types';

interface DynamicVariantFieldsProps {
  fields: VariantFieldDefinition[];
  values: VariantAttributeMap;
  onChange: (key: string, value: string) => void;
  onReady?: () => void;
  onRemoveCustom?: (key: string) => void;
}

export function DynamicVariantFields({
  fields,
  values,
  onChange,
  onReady,
  onRemoveCustom,
}: DynamicVariantFieldsProps) {
  useEffect(() => {
    onReady?.();
  }, [onReady]);

  if (fields.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3 rounded-lg border border-dashed border-borderDefault bg-surface-foreground/60 p-4">
      <div>
        <h4 className="text-sm font-semibold text-heading">Category variant fields</h4>
        <p className="text-xs text-mutedText">
          Extra attributes for this category. They are stored separately and do not replace size,
          color, SKU, or price.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map((field) => (
          <div key={field.key} className="relative">
            <FormField
              label={field.label}
              tooltip={
                field.source === 'custom'
                  ? 'Admin-added field for this product.'
                  : 'Shown because of the selected category.'
              }
            >
              <DynamicVariantInput
                field={field}
                value={values[field.key] ?? ''}
                onChange={(value) => onChange(field.key, value)}
              />
            </FormField>
            {field.source === 'custom' && onRemoveCustom ? (
              <button
                type="button"
                className="mt-1 text-xs text-mutedText hover:text-red-600"
                onClick={() => onRemoveCustom(field.key)}
              >
                Remove field
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

function DynamicVariantInput({
  field,
  value,
  onChange,
}: {
  field: VariantFieldDefinition;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.type === 'textarea') {
    return (
      <FormTextarea
        rows={3}
        placeholder={field.placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  if (field.type === 'select') {
    return (
      <AnimatedSelect
        aria-label={field.label}
        value={value}
        onChange={onChange}
        placeholder={field.placeholder || 'Select'}
        options={[
          { value: '', label: field.placeholder || 'Select' },
          ...(field.options ?? []).map((option) => ({ value: option, label: option })),
        ]}
      />
    );
  }

  return (
    <FormInput
      type={field.type === 'number' ? 'number' : 'text'}
      min={field.type === 'number' ? '0' : undefined}
      step={field.type === 'number' ? '0.1' : undefined}
      placeholder={field.placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
