import type { SupportedLocale } from "../constants/locales.js";
import type { ISetContents, SetPieceName } from "../models/product.model.js";

type Words = { setOf: string; nested: string; pieces: Record<Exclude<SetPieceName, "custom">, string> };

// Same wording as the storefront dictionary (product.setOf / setPieceNames).
const WORDS: Record<SupportedLocale, Words> = {
  en: { setOf: "Set of {n}", nested: "nested", pieces: { large: "Large", medium: "Medium", small: "Small", extraSmall: "Extra small", piece: "Piece" } },
  es: { setOf: "Juego de {n}", nested: "encajables", pieces: { large: "Grande", medium: "Mediano", small: "Pequeño", extraSmall: "Extra pequeño", piece: "Pieza" } },
  nl: { setOf: "Set van {n}", nested: "nestbaar", pieces: { large: "Groot", medium: "Middel", small: "Klein", extraSmall: "Extra klein", piece: "Stuk" } },
  de: { setOf: "{n}er-Set", nested: "ineinander stapelbar", pieces: { large: "Groß", medium: "Mittel", small: "Klein", extraSmall: "Extra klein", piece: "Teil" } },
  ar: { setOf: "طقم من {n} قطع", nested: "متداخلة", pieces: { large: "كبير", medium: "متوسط", small: "صغير", extraSmall: "صغير جداً", piece: "قطعة" } },
};

const number = (value: number) => Number(value.toFixed(2)).toString();

/** Pieces in one set; 0 when there are no contents. */
export const setPieceTotal = (contents?: ISetContents | null): number =>
  (contents?.pieces ?? []).reduce((sum, piece) => sum + (piece.quantity || 0), 0);

/**
 * One line for quotations, catalogues and PDFs:
 * "Set of 3: 1 × Large 40 × 40 × 35 cm, 1 × Medium, 1 × Small (nested)".
 * Empty when the product is not a set with at least 2 pieces.
 */
export function setContentsSummary(contents?: ISetContents | null, language: SupportedLocale = "en"): string {
  const count = setPieceTotal(contents);
  if (!contents || count < 2) return "";
  const words = WORDS[language] ?? WORDS.en;
  const list = contents.pieces
    .map((piece) => {
      const name = piece.name === "custom" ? piece.label?.trim() || words.pieces.piece : words.pieces[piece.name];
      const sizes = [piece.widthCm, piece.heightCm, piece.depthCm].filter((value): value is number => Boolean(value));
      const details = [
        sizes.length ? `${sizes.map(number).join(" × ")} cm` : "",
        piece.weightKg ? `${number(piece.weightKg)} kg` : "",
      ].filter(Boolean).join(", ");
      return `${piece.quantity} × ${name}${details ? ` ${details}` : ""}`;
    })
    .join(", ");
  return `${words.setOf.replace("{n}", String(count))}: ${list}${contents.nested ? ` (${words.nested})` : ""}`;
}

const SHORT_SIZES: Partial<Record<SetPieceName, string>> = { large: "L", medium: "M", small: "S", extraSmall: "XS" };

/** One table row per kind of piece: "L" / "Basket × 4", its size in cm and weight. */
export interface SetPieceRow {
  size: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weightKg?: number;
}

/** Rows for a set's piece table; empty when the product is not a set with at least 2 pieces. */
export function setPieceRows(contents?: ISetContents | null, language: SupportedLocale = "en"): SetPieceRow[] {
  if (!contents || setPieceTotal(contents) < 2) return [];
  const words = WORDS[language] ?? WORDS.en;
  return contents.pieces.map((piece) => {
    const name = piece.name === "custom"
      ? piece.label?.trim() || words.pieces.piece
      : SHORT_SIZES[piece.name] ?? words.pieces[piece.name];
    return {
      size: piece.quantity > 1 ? `${name} × ${piece.quantity}` : name,
      widthCm: piece.widthCm || undefined,
      heightCm: piece.heightCm || undefined,
      depthCm: piece.depthCm || undefined,
      weightKg: piece.weightKg || undefined,
    };
  });
}

/** Short line when the sizes are shown elsewhere: "Set of 3, nested". */
export function setContentsShort(contents?: ISetContents | null, language: SupportedLocale = "en"): string {
  const count = setPieceTotal(contents);
  if (!contents || count < 2) return "";
  const words = WORDS[language] ?? WORDS.en;
  return `${words.setOf.replace("{n}", String(count))}${contents.nested ? `, ${words.nested}` : ""}`;
}
