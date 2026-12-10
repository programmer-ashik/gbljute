export type BoxSize = {
  length?: number;
  width?: number;
  height?: number;
};

/** Cubic metres from centimetres: (L × W × H) / 1,000,000 */
export function cbmFromCm(length = 0, width = 0, height = 0): number {
  if (length <= 0 || width <= 0 || height <= 0) return 0;
  return Number(((length * width * height) / 1_000_000).toFixed(6));
}

export function cbmFromBoxSize(box?: BoxSize | null): number {
  if (!box) return 0;
  return cbmFromCm(box.length, box.width, box.height);
}

export function totalCbm(units: number, cbmPerUnit: number): number {
  return Number((Math.max(0, units) * Math.max(0, cbmPerUnit)).toFixed(6));
}

export function boxesNeeded(units: number, unitsPerBox: number): number {
  const perBox = Math.max(1, unitsPerBox || 1);
  return Math.ceil(Math.max(0, units) / perBox);
}

export function calculateCBM(
  length: number,
  width: number,
  height: number,
  unit: "cm" | "m" = "cm",
): number {
  if (unit === "m") return Number((length * width * height).toFixed(6));
  return cbmFromCm(length, width, height);
}

export const calculateBoxCBM = cbmFromBoxSize;
export const calculateTotalCBM = totalCbm;

export function boxCbm(boxSize: BoxSize | undefined, unitsPerBox: number, cbmPerUnit: number): number {
  const fromBox = cbmFromBoxSize(boxSize);
  if (fromBox > 0) return fromBox;
  return totalCbm(Math.max(1, unitsPerBox || 1), cbmPerUnit);
}
