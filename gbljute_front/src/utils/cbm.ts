import type { QuoteDraftItem, UnitType } from '@/types';

/** Six decimals, like the server: rounding a small carton to four adds up over many cartons. */
const round6 = (value: number) => Math.round(value * 1_000_000) / 1_000_000;
const round2 = (value: number) => Math.round(value * 100) / 100;

export type ContainerId = 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';

export interface ContainerSpec {
  id: ContainerId;
  label: string;
  /** Inside volume, m³. */
  maxCbm: number;
  /** Inside volume minus the admin's free-space allowance, m³. */
  usableCbm: number;
  /** Maximum cargo weight, kg. */
  maxWeightKg: number;
  freeSpacePct: number;
}

type Dims = { length: number; width: number; height: number };

/** Container settings as the admin saves them (Settings → Containers). */
export interface ContainerSettings {
  twentyFoot: Dims;
  fortyFoot: Dims;
  fortyHighCube?: Dims;
  freeSpacePct: number;
  payloadKg?: { twentyFoot: number; fortyFoot: number; fortyHighCube: number };
}

/** Same defaults as the server (gbljute_backend/src/utils/container.ts); used until settings load. */
export const DEFAULT_CONTAINER_SETTINGS: Required<ContainerSettings> = {
  twentyFoot: { length: 589, width: 235, height: 239 },
  fortyFoot: { length: 1203, width: 235, height: 239 },
  fortyHighCube: { length: 1203, width: 235, height: 269 },
  freeSpacePct: 20,
  payloadKg: { twentyFoot: 28200, fortyFoot: 26700, fortyHighCube: 26500 },
};

const CONTAINER_LABEL: Record<ContainerId, string> = {
  twentyFoot: '20′ GP',
  fortyFoot: '40′ GP',
  fortyHighCube: '40′ HC',
};

const validDims = (dims?: Dims | null): dims is Dims =>
  Boolean(dims && dims.length > 0 && dims.width > 0 && dims.height > 0);

/** The three container types, sized from the admin's settings (falls back to the defaults). */
export function containersFromSettings(settings?: Partial<ContainerSettings> | null): ContainerSpec[] {
  const defaults = DEFAULT_CONTAINER_SETTINGS;
  const free = Number.isFinite(settings?.freeSpacePct)
    ? Math.min(90, Math.max(0, Number(settings?.freeSpacePct)))
    : defaults.freeSpacePct;
  return (['twentyFoot', 'fortyFoot', 'fortyHighCube'] as ContainerId[]).map((id) => {
    const dims = validDims(settings?.[id]) ? settings![id]! : defaults[id];
    const payload = Number(settings?.payloadKg?.[id]) > 0 ? Number(settings!.payloadKg![id]) : defaults.payloadKg[id];
    const maxCbm = round2((dims.length * dims.width * dims.height) / 1_000_000);
    return {
      id,
      label: CONTAINER_LABEL[id],
      maxCbm,
      usableCbm: round2(maxCbm * (1 - free / 100)),
      maxWeightKg: payload,
      freeSpacePct: free,
    };
  });
}

/** Default container list, for code that runs before settings are available. */
export const CONTAINERS: ContainerSpec[] = containersFromSettings(null);


export function cartonCbm(box?: { length: number; width: number; height: number } | null): number {
  if (!box) return 0;
  const length = Number(box.length) || 0;
  const width = Number(box.width) || 0;
  const height = Number(box.height) || 0;
  if (length <= 0 || width <= 0 || height <= 0) return 0;
  return round6((length * width * height) / 1_000_000);
}

function unitToPieces(unitType: UnitType | undefined): number {
  return unitType === 'dozen' ? 12 : 1;
}

export function packingUnitsPerCarton(item: Pick<QuoteDraftItem, 'unitsPerBox'>): number {
  return Math.max(1, Number(item.unitsPerBox) || 1);
}

export function cbmFromCapacity(
  capacity?: { twentyFoot?: number; fortyFoot?: number } | null,
): number {
  const twenty = Number(capacity?.twentyFoot) || 0;
  if (twenty > 0) return round6(CONTAINERS[0]!.usableCbm / twenty);
  const forty = Number(capacity?.fortyFoot) || 0;
  if (forty > 0) return round6(CONTAINERS[1]!.usableCbm / forty);
  return 0;
}

/** True when the line has a real export carton: outer size and pieces inside. */
export function hasCarton(item: Pick<QuoteDraftItem, 'boxSize' | 'unitsPerBox'>): boolean {
  return cartonCbm(item.boxSize) > 0 && Number(item.unitsPerBox) > 0;
}

export function lineQuantity(item: QuoteDraftItem): number {
  return Math.max(0, Math.round(Number(item.quantity) || 0));
}

/** Pieces on the line: a dozen is 12, as on the server. */
function linePieces(item: QuoteDraftItem): number {
  return lineQuantity(item) * unitToPieces(item.unitType);
}

export function lineCartons(item: QuoteDraftItem): number {
  return Math.ceil(linePieces(item) / packingUnitsPerCarton(item));
}

/**
 * CBM of one quotation line, by the same rule as the server's quotation: whole cartons ×
 * carton CBM (cartons = pieces ÷ pieces per carton, rounded up); part-filled cartons still
 * take a full carton's space. Without a carton it falls back to the product's CBM per unit.
 * 0 means the volume is not known yet.
 */
export function lineCbm(item: QuoteDraftItem): number {
  if (hasCarton(item)) return round6(lineCartons(item) * cartonCbm(item.boxSize));
  const perPiece = Number(item.cbmPerUnit) > 0 ? Number(item.cbmPerUnit) : cbmFromCapacity(item.containerCapacity);
  return round6(perPiece * linePieces(item));
}

export type QtyMode = 'units' | 'cartons';

export interface WholesaleCalcLine {
  id: string;
  /** Set when the row comes from a product in the quotation; rows typed by hand have none. */
  productId?: string;
  /** Minimum order quantity in pieces, if the product has one. */
  minUnits?: number;
  name: string;
  unitType: UnitType;
  /** Pieces (or sets) in one carton, whatever unit the line is ordered in. */
  unitsPerCarton: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  cartonWeightKg: number;
  fobPerUnit: number;
  desiredQty: number;
  qtyMode: QtyMode;
}

export interface CartonMetrics {
  unitsPerCarton: number;
  cartonCbm: number;
  cartonWeightKg: number;
  cartonValue: number;
  desiredUnits: number;
  desiredCartons: number;
  /** FOB value generated per cubic metre of this SKU. */
  valueDensity: number;
}

export function calcLineMetrics(line: WholesaleCalcLine): CartonMetrics {
  const unitsPerCarton = Math.max(1, Math.round(Number(line.unitsPerCarton) || 1));
  const volume = cartonCbm({
    length: line.lengthCm,
    width: line.widthCm,
    height: line.heightCm,
  });
  const cartonWeightKg = Math.max(0, Number(line.cartonWeightKg) || 0);
  // The price is per ordered unit; a carton holds pieces.
  const perUnit = unitToPieces(line.unitType);
  const cartonValue = (Math.max(0, Number(line.fobPerUnit) || 0) * unitsPerCarton) / perUnit;
  const rawQty = Math.max(0, Number(line.desiredQty) || 0);
  const desiredUnits = line.qtyMode === 'cartons' ? (rawQty * unitsPerCarton) / perUnit : rawQty;
  const desiredCartons = Math.ceil(line.qtyMode === 'cartons' ? rawQty : (rawQty * perUnit) / unitsPerCarton);
  const valueDensity = volume > 0 ? round2(cartonValue / volume) : 0;
  return {
    unitsPerCarton,
    cartonCbm: volume,
    cartonWeightKg,
    cartonValue,
    desiredUnits: round2(desiredUnits),
    desiredCartons,
    valueDensity,
  };
}

/** Whole ordered units (pieces, sets or dozens) that go into these cartons. */
const unitsInCartons = (cartons: number, metrics: CartonMetrics, unitType: UnitType) =>
  Math.floor((cartons * metrics.unitsPerCarton) / unitToPieces(unitType));

export interface OptimizedWholesaleLine {
  id: string;
  name: string;
  unitType: UnitType;
  cartons: number;
  units: number;
  cbm: number;
  weightKg: number;
  fobValue: number;
  valueDensity: number;
}

export interface OptimizedWholesalePlan {
  container: ContainerSpec;
  lines: OptimizedWholesaleLine[];
  totalCbm: number;
  totalWeightKg: number;
  totalValue: number;
  fillPct: number;
  weightPct: number;
  remainingCbm: number;
  remainingKg: number;
}

const fitsCarton = (
  metrics: CartonMetrics,
  remainingCbm: number,
  remainingKg: number,
) => {
  if (metrics.cartonCbm <= 0) return false;
  if (metrics.cartonCbm > remainingCbm + 1e-9) return false;
  if (metrics.cartonWeightKg > 0 && metrics.cartonWeightKg > remainingKg + 1e-9) return false;
  return true;
};

export function currentWholesaleLoad(
  lines: WholesaleCalcLine[],
  container: ContainerSpec,
): OptimizedWholesalePlan {
  const planned: OptimizedWholesaleLine[] = [];
  for (const line of lines) {
    if (!line.name.trim()) continue;
    const metrics = calcLineMetrics(line);
    const cartons = metrics.desiredCartons;
    if (cartons <= 0 || metrics.cartonCbm <= 0) continue;
    planned.push({
      id: line.id,
      name: line.name.trim(),
      unitType: line.unitType,
      cartons,
      units: unitsInCartons(cartons, metrics, line.unitType),
      cbm: round6(cartons * metrics.cartonCbm),
      weightKg: round2(cartons * metrics.cartonWeightKg),
      fobValue: round2(cartons * metrics.cartonValue),
      valueDensity: metrics.valueDensity,
    });
  }
  const totalCbm = round6(planned.reduce((sum, row) => sum + row.cbm, 0));
  const totalWeightKg = round2(planned.reduce((sum, row) => sum + row.weightKg, 0));
  const totalValue = round2(planned.reduce((sum, row) => sum + row.fobValue, 0));
  return {
    container,
    lines: planned,
    totalCbm,
    totalWeightKg,
    totalValue,
    fillPct: round2((totalCbm / container.usableCbm) * 100),
    weightPct: round2((totalWeightKg / container.maxWeightKg) * 100),
    remainingCbm: round6(container.usableCbm - totalCbm),
    remainingKg: round2(container.maxWeightKg - totalWeightKg),
  };
}

/**
 * Greedy integer knapsack on **cartons**.
 *
 * Ranking key = value density (carton FOB / carton CBM). Weight is a hard
 * payload cap, so a dense-but-heavy SKU is skipped once kg is exhausted.
 *
 * Pass 1 honours the user's desired carton counts (highest density first),
 * raised to each product's minimum order.
 * Pass 2 scales all requested lines up by the same factor to fill the spare
 * CBM/kg, then tops up one carton at a time, taking turns between lines.
 */
export function optimizeWholesaleLoad(
  lines: WholesaleCalcLine[],
  container: ContainerSpec,
): OptimizedWholesalePlan {
  const usable = lines
    .map((line) => ({ line, metrics: calcLineMetrics(line) }))
    .filter(({ line, metrics }) => line.name.trim() && metrics.cartonCbm > 0 && metrics.cartonValue > 0)
    .sort((a, b) => b.metrics.valueDensity - a.metrics.valueDensity);

  const cartons: Record<string, number> = {};
  for (const { line } of usable) cartons[line.id] = 0;

  let remainingCbm = container.usableCbm;
  let remainingKg = container.maxWeightKg;

  const addCarton = (id: string, metrics: CartonMetrics) => {
    cartons[id] = (cartons[id] ?? 0) + 1;
    remainingCbm = round6(remainingCbm - metrics.cartonCbm);
    remainingKg = round2(remainingKg - metrics.cartonWeightKg);
  };

  const fits = (counts: Record<string, number>) => {
    let cbm = 0;
    let kg = 0;
    for (const { line, metrics } of usable) {
      const count = counts[line.id] ?? 0;
      cbm += count * metrics.cartonCbm;
      kg += count * metrics.cartonWeightKg;
    }
    return cbm <= container.usableCbm + 1e-9 && kg <= container.maxWeightKg + 1e-9;
  };

  // Pass 1: the buyer's own order, raised to the minimum order where there is one.
  // Highest FOB per CBM goes in first, so if space runs out the most valuable lines are kept.
  const wanted: Record<string, number> = {};
  for (const { line, metrics } of usable) {
    const minCartons = line.minUnits ? Math.ceil(line.minUnits / metrics.unitsPerCarton) : 0;
    const target = Math.max(metrics.desiredCartons, metrics.desiredCartons > 0 ? minCartons : 0);
    wanted[line.id] = target;
    let placed = 0;
    while (placed < target && fitsCarton(metrics, remainingCbm, remainingKg)) {
      addCarton(line.id, metrics);
      placed += 1;
    }
  }

  // Pass 2: fill the spare space while keeping the buyer's ratio between products.
  // An order that is already larger than the container stays as pass 1 packed it.
  // Only lines the buyer asked for are scaled; one product never takes all the space.
  const base = { ...cartons };
  const scaled = (factor: number) => {
    const next: Record<string, number> = {};
    for (const { line } of usable) {
      next[line.id] = Math.max(base[line.id] ?? 0, Math.floor((wanted[line.id] ?? 0) * factor));
    }
    return next;
  };
  if (usable.some(({ line }) => (wanted[line.id] ?? 0) > 0) && fits(scaled(1))) {
    let low = 1;
    let high = 2;
    while (high < 1e6 && fits(scaled(high))) high *= 2;
    for (let step = 0; step < 40; step += 1) {
      const mid = (low + high) / 2;
      if (fits(scaled(mid))) low = mid;
      else high = mid;
    }
    Object.assign(cartons, scaled(low));
    remainingCbm = container.usableCbm;
    remainingKg = container.maxWeightKg;
    for (const { line, metrics } of usable) {
      remainingCbm = round6(remainingCbm - (cartons[line.id] ?? 0) * metrics.cartonCbm);
      remainingKg = round2(remainingKg - (cartons[line.id] ?? 0) * metrics.cartonWeightKg);
    }
    // Top up with single cartons, taking turns between the requested lines.
    let added = true;
    while (added) {
      added = false;
      for (const { line, metrics } of usable) {
        if ((wanted[line.id] ?? 0) <= 0) continue;
        if (fitsCarton(metrics, remainingCbm, remainingKg)) {
          addCarton(line.id, metrics);
          added = true;
        }
      }
    }
  }

  const planned: OptimizedWholesaleLine[] = usable
    .map(({ line, metrics }) => {
      const count = cartons[line.id] ?? 0;
      if (count <= 0) return null;
      return {
        id: line.id,
        name: line.name.trim(),
        unitType: line.unitType,
        cartons: count,
        units: unitsInCartons(count, metrics, line.unitType),
        cbm: round6(count * metrics.cartonCbm),
        weightKg: round2(count * metrics.cartonWeightKg),
        fobValue: round2(count * metrics.cartonValue),
        valueDensity: metrics.valueDensity,
      };
    })
    .filter((row): row is OptimizedWholesaleLine => Boolean(row));

  const totalCbm = round6(planned.reduce((sum, row) => sum + row.cbm, 0));
  const totalWeightKg = round2(planned.reduce((sum, row) => sum + row.weightKg, 0));
  const totalValue = round2(planned.reduce((sum, row) => sum + row.fobValue, 0));

  return {
    container,
    lines: planned,
    totalCbm,
    totalWeightKg,
    totalValue,
    fillPct: round2((totalCbm / container.usableCbm) * 100),
    weightPct: round2((totalWeightKg / container.maxWeightKg) * 100),
    remainingCbm: round6(container.usableCbm - totalCbm),
    remainingKg: round2(container.maxWeightKg - totalWeightKg),
  };
}

export function emptyCalcLine(): WholesaleCalcLine {
  return {
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: '',
    unitType: 'piece',
    unitsPerCarton: 1,
    lengthCm: 0,
    widthCm: 0,
    heightCm: 0,
    cartonWeightKg: 0,
    fobPerUnit: 0,
    desiredQty: 1,
    qtyMode: 'units',
  };
}

export function quoteItemToCalcLine(item: QuoteDraftItem): WholesaleCalcLine {
  return {
    id: item.key || item.productId || emptyCalcLine().id,
    productId: item.productId || undefined,
    minUnits: item.minimumOrderQty ? item.minimumOrderQty * unitToPieces(item.nativeUnitType) : undefined,
    name: item.name,
    unitType: item.unitType ?? 'piece',
    unitsPerCarton: Math.max(1, item.unitsPerBox ?? 1),
    lengthCm: item.boxSize?.length ?? 0,
    widthCm: item.boxSize?.width ?? 0,
    heightCm: item.boxSize?.height ?? 0,
    cartonWeightKg: item.cartonWeightKg ?? 0,
    fobPerUnit: item.unitPrice ?? 0,
    desiredQty: Math.max(1, item.quantity ?? 1),
    qtyMode: 'units',
  };
}

