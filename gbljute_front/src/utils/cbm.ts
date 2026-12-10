import type { QuoteDraftItem, UnitType } from '@/types';

export type ContainerId = 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';

export interface ContainerSpec {
  id: ContainerId;
  label: string;
  maxCbm: number;
  usableCbm: number;
  maxWeightKg: number;
  freightFactor: number;
}

export const CONTAINERS: ContainerSpec[] = [
  { id: 'twentyFoot', label: '20ft', maxCbm: 33.2, usableCbm: 28, maxWeightKg: 28_000, freightFactor: 1 },
  { id: 'fortyFoot', label: '40ft', maxCbm: 67.7, usableCbm: 58, maxWeightKg: 29_000, freightFactor: 1.65 },
  { id: 'fortyHighCube', label: '40HC', maxCbm: 76.4, usableCbm: 68, maxWeightKg: 29_000, freightFactor: 1.8 },
];

const round4 = (value: number) => Math.round(value * 10000) / 10000;
const round2 = (value: number) => Math.round(value * 100) / 100;

export function cartonCbm(box?: { length: number; width: number; height: number } | null): number {
  if (!box) return 0;
  const length = Number(box.length) || 0;
  const width = Number(box.width) || 0;
  const height = Number(box.height) || 0;
  if (length <= 0 || width <= 0 || height <= 0) return 0;
  return round4((length * width * height) / 1_000_000);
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
  if (twenty > 0) return round4(CONTAINERS[0]!.usableCbm / twenty);
  const forty = Number(capacity?.fortyFoot) || 0;
  if (forty > 0) return round4(CONTAINERS[1]!.usableCbm / forty);
  return 0;
}

export function cbmPerSoldUnit(item: QuoteDraftItem): number {
  const packedPerCarton = packingUnitsPerCarton(item);
  const derivedFromCarton = cartonCbm(item.boxSize) / packedPerCarton;
  const native =
    derivedFromCarton > 0
      ? derivedFromCarton
      : Number(item.cbmPerUnit) > 0
        ? Number(item.cbmPerUnit)
        : cbmFromCapacity(item.containerCapacity);
  const nativeUnit = item.nativeUnitType ?? item.unitType ?? 'piece';
  const selected = item.unitType ?? nativeUnit;
  const factor = unitToPieces(selected) / unitToPieces(nativeUnit);
  return round4(native * factor);
}

export function pricePerSoldUnit(item: QuoteDraftItem): number {
  const nativeUnit = item.nativeUnitType ?? item.unitType ?? 'piece';
  const selected = item.unitType ?? nativeUnit;
  const factor = unitToPieces(selected) / unitToPieces(nativeUnit);
  return round2((Number(item.unitPrice) || 0) * factor);
}

export function lineQuantity(item: QuoteDraftItem): number {
  return Math.max(0, Math.round(Number(item.quantity) || 0));
}

export function lineCartons(item: QuoteDraftItem): number {
  const qty = lineQuantity(item);
  const perCarton = packingUnitsPerCarton(item);
  const nativeUnit = item.nativeUnitType ?? item.unitType ?? 'piece';
  const selected = item.unitType ?? nativeUnit;
  const packedQty = qty * (unitToPieces(selected) / unitToPieces(nativeUnit));
  return Math.ceil(packedQty / perCarton);
}

export function lineCbm(item: QuoteDraftItem): number {
  return round4(cbmPerSoldUnit(item) * lineQuantity(item));
}

export function lineValue(item: QuoteDraftItem): number {
  return round2(pricePerSoldUnit(item) * lineQuantity(item));
}

export interface CbmLineBreakdown {
  productId: string;
  name: string;
  itemCode?: string;
  unitType: UnitType;
  quantity: number;
  cartons: number;
  cbmPerUnit: number;
  lineCbm: number;
  unitPrice: number;
  lineValue: number;
  valuePerCbm: number;
}

export function breakdownLines(items: QuoteDraftItem[]): CbmLineBreakdown[] {
  return items.map((item) => {
    const cbmUnit = cbmPerSoldUnit(item);
    const volume = lineCbm(item);
    const value = lineValue(item);
    return {
      productId: item.productId,
      name: item.name,
      itemCode: item.itemCode,
      unitType: item.unitType,
      quantity: lineQuantity(item),
      cartons: lineCartons(item),
      cbmPerUnit: cbmUnit,
      lineCbm: volume,
      unitPrice: pricePerSoldUnit(item),
      lineValue: value,
      valuePerCbm: volume > 0 ? round2(value / volume) : 0,
    };
  });
}

export interface ContainerFit {
  container: ContainerSpec;
  totalCbm: number;
  fillPct: number;
  remainingCbm: number;
  fits: boolean;
  score: number;
}

export function fitContainer(totalCbm: number, container: ContainerSpec): ContainerFit {
  const fillPct = container.usableCbm > 0 ? (totalCbm / container.usableCbm) * 100 : 0;
  const remainingCbm = round4(container.usableCbm - totalCbm);
  const fits = totalCbm <= container.usableCbm + 0.0001;
  const fillScore = fits ? Math.min(fillPct, 100) : 0;
  const overflowPenalty = fits ? 0 : (totalCbm - container.usableCbm) * 8;
  const score = fillScore - overflowPenalty;
  return {
    container,
    totalCbm: round4(totalCbm),
    fillPct: round2(fillPct),
    remainingCbm,
    fits,
    score,
  };
}

export function recommendContainer(totalCbm: number): ContainerFit {
  const fits = CONTAINERS.map((container) => fitContainer(totalCbm, container)).filter(
    (item) => item.fits,
  );
  if (fits.length) {
    return [...fits].sort((a, b) => {
      const aBand = a.fillPct >= 55 && a.fillPct <= 96 ? 1 : 0;
      const bBand = b.fillPct >= 55 && b.fillPct <= 96 ? 1 : 0;
      if (aBand !== bBand) return bBand - aBand;
      return a.container.usableCbm - b.container.usableCbm;
    })[0]!;
  }
  return fitContainer(totalCbm, CONTAINERS[CONTAINERS.length - 1]!);
}

export interface OptimizedLine {
  productId: string;
  quantity: number;
}

export interface OptimizedPlan {
  container: ContainerSpec;
  quantities: OptimizedLine[];
  totalCbm: number;
  totalValue: number;
  fillPct: number;
  remainingCbm: number;
  profitScore: number;
}

function itemById(items: QuoteDraftItem[], productId: string): QuoteDraftItem | undefined {
  return items.find((item) => item.productId === productId);
}

function cloneWithQty(item: QuoteDraftItem, quantity: number): QuoteDraftItem {
  return { ...item, quantity };
}

export function optimizeContainerLoad(
  items: QuoteDraftItem[],
  container: ContainerSpec,
): OptimizedPlan {
  const usable = container.usableCbm;
  const qty: Record<string, number> = {};
  for (const item of items) {
    qty[item.productId] = 0;
  }

  const densityRank = [...items].sort((a, b) => {
    const aCbm = cbmPerSoldUnit(a);
    const bCbm = cbmPerSoldUnit(b);
    const aDen = aCbm > 0 ? pricePerSoldUnit(a) / aCbm : 0;
    const bDen = bCbm > 0 ? pricePerSoldUnit(b) / bCbm : 0;
    return bDen - aDen;
  });

  const usedCbm = () =>
    items.reduce((sum, item) => sum + cbmPerSoldUnit(item) * (qty[item.productId] ?? 0), 0);

  for (const item of densityRank) {
    const minQty = Math.max(1, item.minimumOrderQty ?? 1);
    const unitCbm = cbmPerSoldUnit(item);
    if (unitCbm <= 0) continue;
    if (usedCbm() + unitCbm * minQty <= usable) {
      qty[item.productId] = minQty;
    }
  }

  const stepFor = (item: QuoteDraftItem) => packingUnitsPerCarton(item);

  let guard = 0;
  while (guard < 20_000) {
    guard += 1;
    let added = false;
    for (const item of densityRank) {
      const unitCbm = cbmPerSoldUnit(item);
      if (unitCbm <= 0) continue;
      const step = stepFor(item);
      if (usedCbm() + unitCbm * step <= usable) {
        qty[item.productId] = (qty[item.productId] ?? 0) + step;
        added = true;
        break;
      }
    }
    if (added) continue;
    for (const item of densityRank) {
      const unitCbm = cbmPerSoldUnit(item);
      if (unitCbm <= 0) continue;
      if (usedCbm() + unitCbm <= usable) {
        qty[item.productId] = (qty[item.productId] ?? 0) + 1;
        added = true;
        break;
      }
    }
    if (!added) break;
  }

  const planned = items
    .map((item) => cloneWithQty(item, qty[item.productId] ?? 0))
    .filter((item) => item.quantity > 0);
  const totalCbm = round4(planned.reduce((sum, item) => sum + lineCbm(item), 0));
  const totalValue = round2(planned.reduce((sum, item) => sum + lineValue(item), 0));
  const fillPct = round2((totalCbm / usable) * 100);
  const remainingCbm = round4(usable - totalCbm);
  const profitScore = round2(totalValue / container.freightFactor);

  return {
    container,
    quantities: planned.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    totalCbm,
    totalValue,
    fillPct,
    remainingCbm,
    profitScore,
  };
}

export function bestProfitPlan(items: QuoteDraftItem[]): OptimizedPlan | null {
  if (!items.length) return null;
  const plans = CONTAINERS.map((container) => optimizeContainerLoad(items, container));
  return [...plans].sort((a, b) => {
    if (b.profitScore !== a.profitScore) return b.profitScore - a.profitScore;
    return b.fillPct - a.fillPct;
  })[0] ?? null;
}

export function applyQuantities(
  items: QuoteDraftItem[],
  quantities: OptimizedLine[],
): QuoteDraftItem[] {
  return quantities
    .map((row) => {
      const item = itemById(items, row.productId);
      if (!item) return null;
      return { ...item, quantity: Math.max(1, row.quantity) };
    })
    .filter((item): item is QuoteDraftItem => Boolean(item));
}

export function loadTotals(items: QuoteDraftItem[]) {
  const lines = breakdownLines(items);
  const totalCbm = round4(lines.reduce((sum, line) => sum + line.lineCbm, 0));
  const totalValue = round2(lines.reduce((sum, line) => sum + line.lineValue, 0));
  const cartons = lines.reduce((sum, line) => sum + line.cartons, 0);
  return { lines, totalCbm, totalValue, cartons };
}

export type QtyMode = 'units' | 'cartons';

export interface WholesaleCalcLine {
  id: string;
  name: string;
  unitType: UnitType;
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
  const cartonValue = round2(Math.max(0, Number(line.fobPerUnit) || 0) * unitsPerCarton);
  const rawQty = Math.max(0, Number(line.desiredQty) || 0);
  const desiredUnits = line.qtyMode === 'cartons' ? rawQty * unitsPerCarton : rawQty;
  const desiredCartons = Math.ceil(desiredUnits / unitsPerCarton);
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
      units: cartons * metrics.unitsPerCarton,
      cbm: round4(cartons * metrics.cartonCbm),
      weightKg: round2(cartons * metrics.cartonWeightKg),
      fobValue: round2(cartons * metrics.cartonValue),
      valueDensity: metrics.valueDensity,
    });
  }
  const totalCbm = round4(planned.reduce((sum, row) => sum + row.cbm, 0));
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
    remainingCbm: round4(container.usableCbm - totalCbm),
    remainingKg: round2(container.maxWeightKg - totalWeightKg),
  };
}

/**
 * Greedy integer knapsack on **cartons**.
 *
 * Ranking key = value density (carton FOB / carton CBM). Weight is a hard
 * payload cap, so a dense-but-heavy SKU is skipped once kg is exhausted.
 *
 * Pass 1 honours the user's desired carton counts (highest density first).
 * Pass 2 spends leftover CBM/kg on more cartons of the best remaining SKUs
 * so the box is filled for maximum FOB.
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
    remainingCbm = round4(remainingCbm - metrics.cartonCbm);
    remainingKg = round2(remainingKg - metrics.cartonWeightKg);
  };

  for (const { line, metrics } of usable) {
    const target = Math.max(metrics.desiredCartons, metrics.desiredCartons > 0 ? metrics.desiredCartons : 0);
    let placed = 0;
    while (placed < target && fitsCarton(metrics, remainingCbm, remainingKg)) {
      addCarton(line.id, metrics);
      placed += 1;
    }
  }

  let guard = 0;
  while (guard < 50_000) {
    guard += 1;
    const next = usable.find(({ line, metrics }) =>
      fitsCarton(metrics, remainingCbm, remainingKg) && (cartons[line.id] ?? 0) >= 0,
    );
    if (!next) break;
    addCarton(next.line.id, next.metrics);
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
        units: count * metrics.unitsPerCarton,
        cbm: round4(count * metrics.cartonCbm),
        weightKg: round2(count * metrics.cartonWeightKg),
        fobValue: round2(count * metrics.cartonValue),
        valueDensity: metrics.valueDensity,
      };
    })
    .filter((row): row is OptimizedWholesaleLine => Boolean(row));

  const totalCbm = round4(planned.reduce((sum, row) => sum + row.cbm, 0));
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
    remainingCbm: round4(container.usableCbm - totalCbm),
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
    id: item.productId || emptyCalcLine().id,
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

