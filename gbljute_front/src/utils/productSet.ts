import type { Language, Product, SetContents, SetPiece } from '@/types';
import { t } from '@/i18n/dictionary';
import { LOCALE_INTL } from '@/i18n/locales';

/** Pieces in one set, or 0 when the product is not sold as a set with contents. */
export function setPieceCount(product: Pick<Product, 'unitType' | 'setContents'>): number {
  if (product.unitType !== 'set' || !product.setContents?.pieces?.length) return 0;
  return product.setContents.pieces.reduce((sum, piece) => sum + (piece.quantity || 0), 0);
}

/** "Large", "Placemat" (the admin's own name is shown as typed). */
export function setPieceName(piece: SetPiece, language: Language): string {
  if (piece.name === 'custom') return piece.label?.trim() || t(language).product.setPieceNames.piece;
  return t(language).product.setPieceNames[piece.name];
}

/** "40 × 40 × 35 cm · 1.2 kg": only the sizes the admin entered. */
export function setPieceDetails(piece: SetPiece, language: Language): string {
  const number = (value: number) => value.toLocaleString(LOCALE_INTL[language], { maximumFractionDigits: 2 });
  const sizes = [piece.widthCm, piece.heightCm, piece.depthCm].filter((value): value is number => Boolean(value));
  return [
    sizes.length ? `${sizes.map(number).join(' × ')} cm` : '',
    piece.weightKg ? `${number(piece.weightKg)} kg` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Total pieces in set contents. */
export const setContentsCount = (contents?: SetContents | null): number =>
  contents?.pieces?.reduce((sum, piece) => sum + (piece.quantity || 0), 0) ?? 0;

/**
 * One line for quote lists and PDFs:
 * "Set of 3: 1 × Large 40 × 40 × 35 cm, 1 × Medium 35 × 35 × 30 cm, 1 × Small".
 */
export function setSummary(contents: SetContents | null | undefined, language: Language): string {
  const count = setContentsCount(contents);
  if (!contents || count < 2) return '';
  const pieces = contents.pieces
    .map((piece) => {
      const details = setPieceDetails(piece, language);
      return `${piece.quantity} × ${setPieceName(piece, language)}${details ? ` ${details}` : ''}`;
    })
    .join(', ');
  return `${t(language).product.setOf.replace('{n}', String(count))}: ${pieces}`;
}
