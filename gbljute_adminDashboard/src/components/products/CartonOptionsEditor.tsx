import { useId } from 'react';
import { FormField } from '@/components/forms/FormField';
import { FormInput } from '@/components/forms/FormInput';
import { Button, IconButton } from '@/components/ui';
import { MAX_CARTONS, cartonRowCbm, cartonRowErrors, emptyCartonRow, type CartonRow } from './cartonRows';

interface CartonOptionsEditorProps {
  value: CartonRow[];
  onChange: (rows: CartonRow[]) => void;
  /** Show field errors (after the first save attempt). */
  showErrors: boolean;
  /** Box size and units per box, used when no carton is listed. */
  fallback: { length: number; width: number; height: number; units: number };
}

const cbmText = (value: number) => value.toFixed(value < 0.01 ? 4 : 3);

/** Cartons the product ships in. Buyers choose one of these; they cannot enter their own size. */
export function CartonOptionsEditor({ value, onChange, showErrors, fallback }: CartonOptionsEditorProps) {
  const groupId = useId();
  const update = (index: number, patch: Partial<CartonRow>) =>
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  const setDefault = (index: number) => onChange(value.map((row, i) => ({ ...row, isDefault: i === index })));
  const remove = (index: number) => {
    const next = value.filter((_, i) => i !== index);
    if (next.length && !next.some((row) => row.isDefault)) next[0] = { ...next[0]!, isDefault: true };
    onChange(next);
  };
  const hasFallback = fallback.length > 0 && fallback.width > 0 && fallback.height > 0 && fallback.units > 0;

  return (
    <fieldset className="space-y-3 rounded-lg border border-border-default p-4" aria-describedby={`${groupId}-help`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <legend className="text-sm font-semibold text-heading">Carton options</legend>
          <p id={`${groupId}-help`} className="mt-1 max-w-2xl text-xs text-muted-text">
            Buyers pick one of these on their quotation; they cannot enter their own carton size. Cartons are rounded up
            per line, and CBM is worked out per carton (L × W × H ÷ 1,000,000).
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon="plus"
          disabled={value.length >= MAX_CARTONS}
          onClick={() => onChange([...value, emptyCartonRow(value.length === 0)])}
        >
          Add carton
        </Button>
      </div>

      {value.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border-default px-4 py-5 text-sm text-muted-text">
          {hasFallback
            ? `No carton options. Buyers get the box above: ${fallback.length} × ${fallback.width} × ${fallback.height} cm, ${fallback.units} per box.`
            : 'No carton options and no box size, so quotations use the CBM per unit instead.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {value.map((row, index) => {
            const errors = cartonRowErrors(row);
            const show = (message?: string) => (showErrors ? message : undefined);
            const cbm = cartonRowCbm(row);
            const pcs = Number(row.pcs);
            const id = `${groupId}-${index}`;
            return (
              <li key={row.key || `new-${index}`} className="space-y-3 rounded-lg bg-surface-foreground p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm text-primaryText">
                    <input
                      type="radio"
                      name={`${groupId}-default`}
                      className="h-4 w-4"
                      checked={row.isDefault}
                      onChange={() => setDefault(index)}
                    />
                    Default carton
                  </label>
                  <IconButton icon="trash" variant="ghost" size="sm" label={`Remove carton ${index + 1}`} onClick={() => remove(index)} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(5,minmax(0,1fr))]">
                  <FormField label="Name (optional)" htmlFor={`${id}-label`}>
                    <FormInput
                      id={`${id}-label`}
                      value={row.label.en ?? ''}
                      maxLength={60}
                      placeholder="e.g. Export carton"
                      onChange={(event) => update(index, { label: { ...row.label, en: event.target.value } })}
                    />
                  </FormField>
                  {(
                    [
                      ['length', 'L (cm)'],
                      ['width', 'W (cm)'],
                      ['height', 'H (cm)'],
                    ] as const
                  ).map(([field, label]) => (
                    <FormField key={field} label={label} htmlFor={`${id}-${field}`} error={show(errors[field])}>
                      <FormInput
                        id={`${id}-${field}`}
                        type="number"
                        min={0.1}
                        max={500}
                        step="0.1"
                        inputMode="decimal"
                        value={row[field]}
                        aria-invalid={(showErrors && Boolean(errors[field])) || undefined}
                        onChange={(event) => update(index, { [field]: event.target.value })}
                      />
                    </FormField>
                  ))}
                  <FormField label="Pieces / carton" htmlFor={`${id}-pcs`} error={show(errors.pcs)}>
                    <FormInput
                      id={`${id}-pcs`}
                      type="number"
                      min={1}
                      step={1}
                      inputMode="numeric"
                      value={row.pcs}
                      aria-invalid={(showErrors && Boolean(errors.pcs)) || undefined}
                      onChange={(event) => update(index, { pcs: event.target.value })}
                    />
                  </FormField>
                  <FormField label="Gross kg" htmlFor={`${id}-weight`} error={show(errors.weight)}>
                    <FormInput
                      id={`${id}-weight`}
                      type="number"
                      min={0}
                      step="0.1"
                      inputMode="decimal"
                      placeholder="Optional"
                      value={row.weight}
                      aria-invalid={(showErrors && Boolean(errors.weight)) || undefined}
                      onChange={(event) => update(index, { weight: event.target.value })}
                    />
                  </FormField>
                </div>
                <p className="text-xs tabular-nums text-secondary-text" aria-live="polite">
                  {cbm == null
                    ? 'Enter L, W and H to see the volume.'
                    : `${cbmText(cbm)} m³ per carton${Number.isInteger(pcs) && pcs >= 1 ? ` · ${cbmText(cbm / pcs)} m³ per piece` : ''}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </fieldset>
  );
}
