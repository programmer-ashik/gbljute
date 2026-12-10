import type { ReactNode } from 'react';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import type { LocalizedText } from '@/types/cms.types';

export { ImageField } from '@/components/media/ImageField';

export const emptyText = (): LocalizedText => ({
  en: '',
  es: '',
  nl: '',
  de: '',
  ar: '',
});

/** English-only CMS field — backend auto-translates to active storefront languages. */
export function BilingualInput({
  label,
  value,
  onChange,
  textarea,
  required,
}: {
  label: string;
  value?: LocalizedText;
  onChange: (next: LocalizedText) => void;
  textarea?: boolean;
  required?: boolean;
}) {
  const current = value ?? emptyText();
  const Field = textarea ? FormTextarea : FormInput;
  return (
    <FormField
      label={label}
      required={required}
      tooltip="Enter English only. Other languages are generated automatically on save."
    >
      <Field
        value={current.en}
        rows={textarea ? 4 : undefined}
        onChange={(event) => onChange({ ...current, en: event.target.value })}
      />
    </FormField>
  );
}

export function CmsPageHeader({
  title,
  hint,
  action,
}: {
  title: string;
  hint: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
        <p className="text-sm text-slate-500">{hint}</p>
      </div>
      {action}
    </div>
  );
}
