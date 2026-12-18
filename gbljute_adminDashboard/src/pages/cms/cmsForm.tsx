import { useId, type ReactNode } from 'react';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { PageHeader } from '@/components/ui';
import type { LocalizedText } from '@/types/cms.types';
import { emptyText } from './cmsUtils';
import { EditOnly } from '@/components/auth/ReadOnly';

export { ImageField } from '@/components/media/ImageField';

/** English-only CMS field — backend auto-translates to active storefront languages. */
export function BilingualInput({
  label,
  value,
  onChange,
  textarea,
  required,
  hint,
}: {
  label: string;
  value?: LocalizedText;
  onChange: (next: LocalizedText) => void;
  textarea?: boolean;
  required?: boolean;
  hint?: ReactNode;
}) {
  const id = useId();
  const current = value ?? emptyText();
  const Field = textarea ? FormTextarea : FormInput;
  return (
    <FormField
      label={label}
      htmlFor={id}
      required={required}
      hint={hint}
      tooltip="Enter English only. Other languages are generated automatically on save."
    >
      <Field
        id={id}
        value={current.en}
        rows={textarea ? 4 : undefined}
        lang="en"
        onChange={(event) => onChange({ ...current, en: event.target.value })}
      />
    </FormField>
  );
}

/** Page header for the Website section, with the shared breadcrumb trail. */
export function CmsPageHeader({
  title,
  hint,
  action,
}: {
  title: string;
  hint: ReactNode;
  action?: ReactNode;
}) {
  return (
    <PageHeader
      title={title}
      description={hint}
      actions={action ? <EditOnly>{action}</EditOnly> : undefined}
      breadcrumbs={[{ label: 'Website', to: '/website' }, { label: title }]}
    />
  );
}
