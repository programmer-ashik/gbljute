import { useId } from 'react';
import { FormInput } from '@/components/forms/FormInput';
import { Button, IconButton } from '@/components/ui';
import { OTHER_LANGUAGES, newChoiceRow, rowError, type ChoiceRow } from './choiceRows';

interface ChoiceListEditorProps {
  rows: ChoiceRow[];
  onChange: (rows: ChoiceRow[]) => void;
  /** "colour", "material", "handle"… used in labels and the add button. */
  noun: string;
  withHex?: boolean;
  withActive?: boolean;
  disabled?: boolean;
  /** Show row errors (after the first save attempt). */
  showErrors?: boolean;
  emptyText?: string;
  currency?: string;
}

/**
 * Editable list of choices: name in five languages, optional extra price per unit,
 * optional colour swatch and on/off switch. An empty price means "price on request".
 */
export function ChoiceListEditor({
  rows,
  onChange,
  noun,
  withHex = false,
  withActive = false,
  disabled = false,
  showErrors = false,
  emptyText,
  currency = '€',
}: ChoiceListEditorProps) {
  const baseId = useId();
  const update = (rowId: string, patch: Partial<ChoiceRow>) =>
    onChange(rows.map((row) => (row.rowId === rowId ? { ...row, ...patch } : row)));

  return (
    <div className="space-y-3">
      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-default px-4 py-3 text-sm text-muted-text">
          {emptyText ?? `No ${noun} options yet.`}
        </p>
      ) : (
        <ul className="divide-y divide-border-default rounded-lg border border-border-default bg-surface-card">
          {rows.map((row, index) => {
            const id = `${baseId}-${index}`;
            const error = showErrors ? rowError(row, withHex) : undefined;
            const translated = OTHER_LANGUAGES.filter(({ code }) => row.label[code].trim()).length;
            return (
              <li key={row.rowId} className="space-y-2 px-4 py-3">
                <div className="flex flex-wrap items-end gap-3">
                  {withHex && (
                    <div className="space-y-1.5">
                      <label htmlFor={`${id}-hex`} className="block text-xs font-medium text-secondary-text">
                        Swatch
                      </label>
                      <input
                        id={`${id}-hex`}
                        type="color"
                        disabled={disabled}
                        value={row.hex || '#C4A574'}
                        onChange={(event) => update(row.rowId, { hex: event.target.value.toUpperCase() })}
                        className="h-9 w-12 cursor-pointer rounded-md border border-border-default bg-surface-card p-1 disabled:cursor-not-allowed"
                      />
                    </div>
                  )}
                  <div className="min-w-48 flex-1 space-y-1.5">
                    <label htmlFor={`${id}-en`} className="block text-xs font-medium text-secondary-text">
                      Name (English)
                    </label>
                    <FormInput
                      id={`${id}-en`}
                      value={row.label.en}
                      disabled={disabled}
                      maxLength={80}
                      aria-invalid={Boolean(error && !row.label.en.trim()) || undefined}
                      onChange={(event) => update(row.rowId, { label: { ...row.label, en: event.target.value } })}
                    />
                  </div>
                  <div className="w-36 space-y-1.5">
                    <label htmlFor={`${id}-price`} className="block text-xs font-medium text-secondary-text">
                      Extra {currency} / unit
                    </label>
                    <FormInput
                      id={`${id}-price`}
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      placeholder="On request"
                      value={row.price}
                      disabled={disabled}
                      onChange={(event) => update(row.rowId, { price: event.target.value })}
                    />
                  </div>
                  {withActive && (
                    <label className="flex h-9 items-center gap-2 text-sm text-primaryText">
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={row.active}
                        disabled={disabled}
                        onChange={(event) => update(row.rowId, { active: event.target.checked })}
                      />
                      Offered
                    </label>
                  )}
                  {!disabled && (
                    <IconButton
                      icon="trash"
                      size="sm"
                      label={`Remove ${row.label.en || noun}`}
                      className="mb-1 hover:!bg-error-muted hover:!text-error"
                      onClick={() => onChange(rows.filter((item) => item.rowId !== row.rowId))}
                    />
                  )}
                </div>
                <details className="group">
                  <summary className="cursor-pointer text-xs font-medium text-secondary-text hover:text-heading">
                    Translations ({translated} of {OTHER_LANGUAGES.length})
                  </summary>
                  <div className="mt-2 grid gap-3 sm:grid-cols-2">
                    {OTHER_LANGUAGES.map(({ code, label }) => (
                      <div key={code} className="space-y-1.5">
                        <label htmlFor={`${id}-${code}`} className="block text-xs font-medium text-secondary-text">
                          {label}
                        </label>
                        <FormInput
                          id={`${id}-${code}`}
                          lang={code}
                          dir="auto"
                          value={row.label[code]}
                          disabled={disabled}
                          maxLength={80}
                          placeholder={row.label.en || undefined}
                          onChange={(event) => update(row.rowId, { label: { ...row.label, [code]: event.target.value } })}
                        />
                      </div>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-muted-text">Empty languages show the English name.</p>
                </details>
                {error && (
                  <p role="alert" className="text-sm text-error">
                    {error}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {!disabled && (
        <Button variant="secondary" size="sm" icon="plus" onClick={() => onChange([...rows, newChoiceRow()])}>
          Add {noun}
        </Button>
      )}
    </div>
  );
}
