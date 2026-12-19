import type { CartonOption } from '@/types';

/** One carton option as the product form edits it (numbers kept as text while typing). */
export interface CartonRow {
  /** Empty for new rows; set on save and kept afterwards so quotations keep matching. */
  key: string;
  label: NonNullable<CartonOption['label']> & { en: string };
  length: string;
  width: string;
  height: string;
  pcs: string;
  weight: string;
  isDefault: boolean;
}

export const MAX_CARTONS = 10;

const text = (value: number | null | undefined) => (value == null ? '' : String(value));

export const cartonRowsFromProduct = (options?: CartonOption[]): CartonRow[] =>
  (options ?? []).map((option) => ({
    key: option.key,
    label: { ...(option.label ?? {}), en: option.label?.en ?? '' },
    length: text(option.lengthCm),
    width: text(option.widthCm),
    height: text(option.heightCm),
    pcs: text(option.pcsPerCarton),
    weight: text(option.grossWeightKg),
    isDefault: Boolean(option.isDefault),
  }));

export const emptyCartonRow = (first: boolean): CartonRow => ({
  key: '',
  label: { en: '' },
  length: '',
  width: '',
  height: '',
  pcs: '',
  weight: '',
  isDefault: first,
});

const dimension = (value: string) => {
  const number = Number(value);
  return value.trim() !== '' && Number.isFinite(number) && number > 0 && number <= 500 ? number : null;
};

/** Carton CBM = L × W × H (cm) ÷ 1,000,000; null until all three are valid. */
export function cartonRowCbm(row: CartonRow): number | null {
  const [l, w, h] = [dimension(row.length), dimension(row.width), dimension(row.height)];
  return l && w && h ? (l * w * h) / 1_000_000 : null;
}

/** Field errors for one row, keyed by field. */
export function cartonRowErrors(row: CartonRow) {
  const pcs = Number(row.pcs);
  const weight = Number(row.weight);
  return {
    length: dimension(row.length) ? undefined : 'Enter 0.1–500 cm',
    width: dimension(row.width) ? undefined : 'Enter 0.1–500 cm',
    height: dimension(row.height) ? undefined : 'Enter 0.1–500 cm',
    pcs: row.pcs.trim() !== '' && Number.isInteger(pcs) && pcs >= 1 && pcs <= 100_000 ? undefined : 'Enter a whole number from 1',
    weight: row.weight.trim() === '' || (Number.isFinite(weight) && weight >= 0 && weight <= 2000) ? undefined : 'Enter 0–2000 kg',
  };
}

/** First problem in the list, for the form's error summary. */
export function cartonListError(rows: CartonRow[]): string | undefined {
  if (rows.length > MAX_CARTONS) return `Offer at most ${MAX_CARTONS} cartons`;
  const index = rows.findIndex((row) => Object.values(cartonRowErrors(row)).some(Boolean));
  return index === -1 ? undefined : `Carton ${index + 1}: check the size, pieces and weight`;
}

const slug = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

/** Payload for the API. New rows get a key from their name; exactly one carton is the default. */
export function cartonRowsToPayload(rows: CartonRow[]): CartonOption[] {
  const used = new Set(rows.map((row) => row.key).filter(Boolean));
  const defaultIndex = Math.max(0, rows.findIndex((row) => row.isDefault));
  return rows.map((row, index) => {
    let key = row.key;
    if (!key) {
      const base = slug(row.label.en) || `carton-${index + 1}`;
      key = base;
      for (let n = 2; used.has(key); n += 1) key = `${base}-${n}`;
      used.add(key);
    }
    const label = { ...row.label, en: row.label.en.trim() };
    return {
      key,
      label: label.en || Object.values(label).some(Boolean) ? label : undefined,
      lengthCm: Number(row.length),
      widthCm: Number(row.width),
      heightCm: Number(row.height),
      pcsPerCarton: Number(row.pcs),
      grossWeightKg: row.weight.trim() === '' ? null : Number(row.weight),
      isDefault: index === defaultIndex,
    };
  });
}
