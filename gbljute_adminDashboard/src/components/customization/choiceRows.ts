import type { CustomizationChoice } from '@/types';

export const OTHER_LANGUAGES = [
  { code: 'es', label: 'Spanish' },
  { code: 'nl', label: 'Dutch' },
  { code: 'de', label: 'German' },
  { code: 'ar', label: 'Arabic' },
] as const;

export type RowLabel = { en: string; es: string; nl: string; de: string; ar: string };

/** One editable choice. The price is text so an empty field can mean "no price rule". */
export interface ChoiceRow {
  /** Stable id for React lists; not sent to the server. */
  rowId: string;
  key: string;
  label: RowLabel;
  hex: string;
  price: string;
  active: boolean;
}

let counter = 0;
const nextRowId = () => `row-${Date.now().toString(36)}-${(counter++).toString(36)}`;

export const emptyLabel = (): RowLabel => ({ en: '', es: '', nl: '', de: '', ar: '' });

export const newChoiceRow = (): ChoiceRow => ({ rowId: nextRowId(), key: '', label: emptyLabel(), hex: '', price: '', active: true });

export function toChoiceRow(choice: {
  key: string;
  label?: Partial<RowLabel>;
  hex?: string;
  extraPrice?: number | null;
  active?: boolean;
}): ChoiceRow {
  return {
    rowId: nextRowId(),
    key: choice.key,
    label: { ...emptyLabel(), ...choice.label },
    hex: choice.hex ?? '',
    price: choice.extraPrice == null ? '' : String(choice.extraPrice),
    active: choice.active !== false,
  };
}

/** "Natural jute" → "natural-jute"; unique within the list. */
export function keyFor(label: string, taken: Set<string>): string {
  const base =
    label
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 36) || 'option';
  const safe = base === 'other' ? 'other-option' : base;
  let key = safe;
  for (let n = 2; taken.has(key); n += 1) key = `${safe}-${n}`;
  taken.add(key);
  return key;
}

/** Keys stay as saved (quotes refer to them); new rows get one from their English name. */
export function withKeys(rows: ChoiceRow[]): ChoiceRow[] {
  const taken = new Set(rows.map((row) => row.key).filter(Boolean));
  return rows.map((row) => (row.key ? row : { ...row, key: keyFor(row.label.en, taken) }));
}

export const priceValue = (price: string): number | null => (price.trim() === '' ? null : Number(price));

export function rowError(row: ChoiceRow, withHex: boolean): string | undefined {
  if (!row.label.en.trim()) return 'Enter a name in English';
  if (row.price.trim() !== '') {
    const value = Number(row.price);
    if (!Number.isFinite(value) || value < 0) return 'Enter an extra price of 0 or more, or leave it empty';
  }
  if (withHex && row.hex && !/^#[0-9a-fA-F]{6}$/.test(row.hex)) return 'Use a colour code like #C4A574';
  return undefined;
}

export function toChoice(row: ChoiceRow, withHex: boolean): CustomizationChoice {
  const label = Object.fromEntries(
    Object.entries(row.label).map(([code, text]) => [code, text.trim()]),
  ) as RowLabel;
  return {
    key: row.key,
    label,
    ...(withHex && row.hex ? { hex: row.hex.toUpperCase() } : {}),
    extraPrice: priceValue(row.price),
  };
}
