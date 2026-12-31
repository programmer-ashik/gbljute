import type { ContainerPlan, ContainerPlanType, PortChargeBasis, PublicPort, QuoteDraftItem } from '@/types';
import { hasCarton, lineCartons, lineCbm, lineQuantity, type ContainerSpec } from '@/utils/cbm';

const round2 = (value: number) => Math.round(value * 100) / 100;
const round4 = (value: number) => Math.round(value * 10000) / 10000;
const safe = (value: number) => (Number.isFinite(value) && value > 0 ? value : 0);

/* ------------------------------------------------------------------ load */

export interface BoqLoad {
  cbm: number;
  /** True when every line has a known volume, so cbm is the whole shipment. */
  cbmComplete: boolean;
  cartons: number;
  /** Gross weight of the lines whose carton weight is known. */
  weightKg: number;
  /** True when every line has a carton weight, so weightKg is the whole shipment. */
  weightComplete: boolean;
}

/** Volume, cartons and weight of the quotation, from each line's carton. */
export function boqLoad(items: QuoteDraftItem[]): BoqLoad {
  let cbm = 0;
  let cartons = 0;
  let weightKg = 0;
  let cbmComplete = items.length > 0;
  let weightComplete = items.length > 0;
  for (const item of items) {
    const volume = lineCbm(item);
    cbm += volume;
    if (volume <= 0) cbmComplete = false;
    const packed = hasCarton(item);
    const count = packed ? lineCartons(item) : 0;
    cartons += count;
    if (packed && Number(item.cartonWeightKg) > 0) weightKg += count * Number(item.cartonWeightKg);
    else weightComplete = false;
  }
  return { cbm: Math.round(cbm * 1_000_000) / 1_000_000, cbmComplete, cartons, weightKg: round2(weightKg), weightComplete };
}

/* ------------------------------------------------------- container fill */

export interface ContainerFill {
  type: Exclude<ContainerPlanType, 'lcl'>;
  label: string;
  /** Containers needed for this volume (and weight, when known). */
  count: number;
  /** How full the containers are on average, by volume. */
  fillPct: number;
  /** How much of the payload the weight takes, when known. */
  weightPct: number | null;
  usableCbm: number;
}

export function containerFills(load: BoqLoad, containers: ContainerSpec[]): ContainerFill[] {
  return containers.map((container) => {
    const byVolume = container.usableCbm > 0 ? Math.ceil(load.cbm / container.usableCbm) : 0;
    const byWeight = load.weightKg > 0 && container.maxWeightKg > 0 ? Math.ceil(load.weightKg / container.maxWeightKg) : 0;
    const count = Math.max(1, byVolume, byWeight);
    return {
      type: container.id,
      label: container.label,
      count,
      fillPct: round2((load.cbm / (count * container.usableCbm)) * 100),
      weightPct: load.weightKg > 0 ? round2((load.weightKg / (count * container.maxWeightKg)) * 100) : null,
      usableCbm: container.usableCbm,
    };
  });
}

/**
 * A starting point, not advice: below half a 20′ container's usable volume a shared (LCL)
 * shipment is worth comparing; above it, the fewest containers, then the smallest.
 */
export function suggestPlan(load: BoqLoad, fills: ContainerFill[]): ContainerPlan | null {
  if (load.cbm <= 0) return null;
  const twenty = fills.find((fill) => fill.type === 'twentyFoot');
  if (twenty && load.cbm < twenty.usableCbm / 2 && (load.weightKg === 0 || twenty.weightPct === null || twenty.weightPct < 50)) {
    return { type: 'lcl', count: 1 };
  }
  const best = [...fills].sort((a, b) => a.count - b.count || a.usableCbm - b.usableCbm)[0];
  return best ? { type: best.type, count: best.count } : null;
}

/** The plan's container count, kept in step with the load when the buyer only picked a type. */
export function planFor(type: ContainerPlanType, fills: ContainerFill[]): ContainerPlan {
  if (type === 'lcl') return { type, count: 1 };
  return { type, count: fills.find((fill) => fill.type === type)?.count ?? 1 };
}

/* --------------------------------------------------------- port charges */

export interface PortChargeLine {
  label: PublicPort['charges'][number]['label'];
  basis: PortChargeBasis;
  rate: number;
  quantity: number;
  total: number;
}

/**
 * Same rule as the server: container charges count only containers of the chosen type.
 * `toEur` converts the port's currency into euro (1 for euro ports).
 */
export function portChargeLines(
  port: PublicPort | null | undefined,
  shipment: { cbm: number; cartons: number; plan: ContainerPlan | null },
  toEur: number,
): { lines: PortChargeLine[]; total: number; complete: boolean } {
  if (!port) return { lines: [], total: 0, complete: true };
  const complete = port.charges.every((charge) => typeof charge.amount === 'number');
  const quantityFor = (basis: PortChargeBasis) => {
    if (basis === 'shipment') return 1;
    if (basis === 'cbm') return round4(Math.max(0, shipment.cbm));
    if (basis === 'carton') return Math.max(0, Math.round(shipment.cartons));
    return shipment.plan && shipment.plan.type === basis ? shipment.plan.count : 0;
  };
  const lines = port.charges
    .filter((charge) => typeof charge.amount === 'number')
    .map((charge) => {
      const rate = round4((charge.amount ?? 0) * toEur);
      const quantity = quantityFor(charge.basis);
      return { label: charge.label, basis: charge.basis, rate, quantity, total: round2(rate * quantity) };
    })
    .filter((line) => line.quantity > 0);
  return { lines, total: round2(lines.reduce((sum, line) => sum + line.total, 0)), complete };
}

/* ---------------------------------------------------------- landed cost */

export type FreightMode = 'sea' | 'air';

/** The buyer's own figures, all in euro. Percentages are 0–100. */
export interface LandedInputs {
  mode: FreightMode;
  /** Sea: the freight quote for the whole shipment. */
  seaFreight: number;
  /** Air: rate per chargeable kg. */
  airRatePerKg: number;
  /** Air: actual gross weight; pre-filled from the cartons when known. */
  airActualKg: number;
  /** Air: volumetric divisor in cm³ per kg (IATA standard 6000). */
  airDivisor: number;
  insurance: number;
  dutyPct: number;
  clearance: number;
  inland: number;
  other: number;
  vatPct: number;
}

export const DEFAULT_AIR_DIVISOR = 6000;

export const EMPTY_LANDED_INPUTS: LandedInputs = {
  mode: 'sea',
  seaFreight: 0,
  airRatePerKg: 0,
  airActualKg: 0,
  airDivisor: DEFAULT_AIR_DIVISOR,
  insurance: 0,
  dutyPct: 0,
  clearance: 0,
  inland: 0,
  other: 0,
  vatPct: 0,
};

export interface LandedLineInput {
  key: string;
  quantity: number;
  cbm: number;
  /** FOB value of the line in euro, or null when it has no price yet. */
  fob: number | null;
}

export interface LandedLine {
  key: string;
  quantity: number;
  cbm: number;
  fob: number | null;
  /** This line's part of the shared costs (split by CBM). */
  sharedCost: number;
  /** FOB + shared costs, excl. VAT; null without a price. */
  landed: number | null;
  perUnit: number | null;
}

export interface LandedResult {
  fob: number;
  portCharges: number;
  freight: number;
  /** Air only. */
  volumetricKg: number;
  chargeableKg: number;
  insurance: number;
  /** FOB + port charges + freight + insurance. */
  customsValue: number;
  duty: number;
  clearance: number;
  inland: number;
  other: number;
  /** Everything except VAT. */
  landedExVat: number;
  /** Customs value + duty. */
  vatBase: number;
  vat: number;
  lines: LandedLine[];
  /** Lines without a price are left out of the FOB and landed totals. */
  unpricedLines: number;
}

/**
 * Landed cost from FOB to the buyer's warehouse with the buyer's own figures. Freight,
 * insurance, duty, port and other costs are shared out by each line's CBM; VAT stays apart
 * because VAT-registered businesses usually reclaim it.
 */
export function landedCost(lines: LandedLineInput[], portCharges: number, input: LandedInputs): LandedResult {
  const fob = round2(lines.reduce((sum, line) => sum + (line.fob ?? 0), 0));
  const totalCbm = lines.reduce((sum, line) => sum + safe(line.cbm), 0);
  const divisor = safe(input.airDivisor) || DEFAULT_AIR_DIVISOR;
  const volumetricKg = input.mode === 'air' ? round2((totalCbm * 1_000_000) / divisor) : 0;
  const chargeableKg = input.mode === 'air' ? round2(Math.max(safe(input.airActualKg), volumetricKg)) : 0;
  const freight = round2(input.mode === 'air' ? safe(input.airRatePerKg) * chargeableKg : safe(input.seaFreight));
  const insurance = round2(safe(input.insurance));
  const port = round2(safe(portCharges));
  const customsValue = round2(fob + port + freight + insurance);
  const duty = round2((customsValue * safe(input.dutyPct)) / 100);
  const clearance = round2(safe(input.clearance));
  const inland = round2(safe(input.inland));
  const other = round2(safe(input.other));
  const shared = port + freight + insurance + duty + clearance + inland + other;
  const landedExVat = round2(fob + shared);
  const vatBase = round2(customsValue + duty);
  const vat = round2((vatBase * safe(input.vatPct)) / 100);

  // Without any volume, share by quantity so nothing is lost.
  const weightOf = (line: LandedLineInput) => (totalCbm > 0 ? safe(line.cbm) : safe(line.quantity));
  const totalWeight = lines.reduce((sum, line) => sum + weightOf(line), 0);
  const result: LandedLine[] = lines.map((line) => {
    const sharedCost = totalWeight > 0 ? round2((shared * weightOf(line)) / totalWeight) : 0;
    const landed = line.fob == null ? null : round2(line.fob + sharedCost);
    return {
      key: line.key,
      quantity: line.quantity,
      cbm: line.cbm,
      fob: line.fob,
      sharedCost,
      landed,
      perUnit: landed != null && line.quantity > 0 ? round4(landed / line.quantity) : null,
    };
  });

  return {
    fob,
    portCharges: port,
    freight,
    volumetricKg,
    chargeableKg,
    insurance,
    customsValue,
    duty,
    clearance,
    inland,
    other,
    landedExVat,
    vatBase,
    vat,
    lines: result,
    unpricedLines: lines.filter((line) => line.fob == null).length,
  };
}

/** Landed-cost lines from the quotation; lines without a price (or price on request) carry no FOB. */
export function landedLinesFromItems(items: QuoteDraftItem[]): LandedLineInput[] {
  return items.map((item) => {
    const quantity = lineQuantity(item);
    const priced = !item.priceOnRequest && Number(item.unitPrice) > 0;
    return {
      key: item.key || item.productId,
      quantity,
      cbm: lineCbm(item),
      fob: priced ? round2(Number(item.unitPrice) * quantity) : null,
    };
  });
}
