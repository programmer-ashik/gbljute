import { useState } from 'react';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import type { VariantFieldInputType } from '@/types/variantField.types';

const FIELD_TYPE_OPTIONS = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'select', label: 'Select (dropdown)' },
];

interface AddCustomVariantFieldProps {
  onAdd: (input: {
    label: string;
    type: VariantFieldInputType;
    placeholder?: string;
    options?: string[];
  }) => boolean;
}

export function AddCustomVariantField({ onAdd }: AddCustomVariantFieldProps) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [placeholder, setPlaceholder] = useState('');
  const [type, setType] = useState<VariantFieldInputType>('text');
  const [optionsText, setOptionsText] = useState('');
  const [error, setError] = useState('');

  const reset = () => {
    setLabel('');
    setPlaceholder('');
    setType('text');
    setOptionsText('');
    setError('');
  };

  const handleAdd = () => {
    if (!label.trim()) {
      setError('Enter a field label');
      return;
    }
    const options = optionsText
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (type === 'select' && options.length < 2) {
      setError('Add at least two comma-separated options for a dropdown');
      return;
    }
    const added = onAdd({
      label,
      type,
      placeholder,
      options: type === 'select' ? options : undefined,
    });
    if (!added) {
      setError('Could not add this field');
      return;
    }
    reset();
    setOpen(false);
  };

  if (!open) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setOpen(true)}>
        Add New Variant Field
      </button>
    );
  }

  return (
    <div className="w-full rounded-lg border border-dashed border-borderDefault bg-surface-foreground p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-heading">Add custom variant field</h4>
        <button
          type="button"
          className="text-sm text-mutedText hover:text-heading"
          onClick={() => {
            reset();
            setOpen(false);
          }}
        >
          Cancel
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FormField label="Field label" required error={error}>
          <FormInput
            placeholder="e.g. Handle type"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value);
              setError('');
            }}
          />
        </FormField>
        <FormField label="Input type">
          <AnimatedSelect
            aria-label="Custom field type"
            value={type}
            onChange={(value) => setType(value as VariantFieldInputType)}
            options={FIELD_TYPE_OPTIONS}
          />
        </FormField>
        <FormField label="Placeholder">
          <FormInput
            placeholder="Shown inside the input"
            value={placeholder}
            onChange={(event) => setPlaceholder(event.target.value)}
          />
        </FormField>
        {type === 'select' ? (
          <FormField
            label="Options"
            tooltip="Comma-separated dropdown choices."
            required
          >
            <FormInput
              placeholder="Rope, Webbing, Leather"
              value={optionsText}
              onChange={(event) => setOptionsText(event.target.value)}
            />
          </FormField>
        ) : (
          <div className="flex items-end">
            <button type="button" className="btn-primary w-full" onClick={handleAdd}>
              Add field
            </button>
          </div>
        )}
      </div>
      {type === 'select' ? (
        <div className="mt-3 flex justify-end">
          <button type="button" className="btn-primary" onClick={handleAdd}>
            Add field
          </button>
        </div>
      ) : null}
    </div>
  );
}
