import type { ICartonOption } from "../models/product.model.js";

export interface CartonChoice {
  key: string;
  label?: ICartonOption["label"];
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  pcsPerCarton: number;
  grossWeightKg?: number | null;
}

/** Carton CBM = L × W × H (cm) ÷ 1,000,000. */
export const cartonCbm = (carton: Pick<CartonChoice, "lengthCm" | "widthCm" | "heightCm">): number =>
  Number(((carton.lengthCm * carton.widthCm * carton.heightCm) / 1_000_000).toFixed(6));

/**
 * The cartons a buyer can choose. Products without carton options fall back to their box size
 * and units per box, when those are filled in.
 */
export function productCartonOptions(product: {
  cartonOptions?: ICartonOption[] | null;
  boxSize?: { length?: number; width?: number; height?: number } | null;
  unitsPerBox?: number | null;
}): CartonChoice[] {
  const options = (product.cartonOptions ?? []).filter((item) => item.pcsPerCarton > 0);
  if (options.length) {
    // The default carton first.
    return [...options].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
  }
  const box = product.boxSize;
  if (box?.length && box.width && box.height && product.unitsPerBox) {
    return [{ key: "standard", lengthCm: box.length, widthCm: box.width, heightCm: box.height, pcsPerCarton: product.unitsPerBox }];
  }
  return [];
}

/** Cartons = ceil(quantity ÷ pieces per carton). */
export function cartonsFor(pieces: number, carton: Pick<CartonChoice, "pcsPerCarton">): number {
  return Math.ceil(Math.max(0, pieces) / Math.max(1, carton.pcsPerCarton));
}
