import type { IPortCharge, PortChargeBasis } from "../models/port.model.js";

export type ContainerPlanType = "lcl" | "twentyFoot" | "fortyFoot" | "fortyHighCube";

export interface ContainerPlan {
  type: ContainerPlanType;
  /** Number of containers (1 for LCL). */
  count: number;
}

export interface PortChargeLine {
  label: IPortCharge["label"];
  basis: PortChargeBasis;
  rate: number;
  quantity: number;
  total: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Port charges for one shipment. Container charges count only the containers of the plan's
 * type, so an LCL shipment pays no per-container charge.
 */
export function portChargeLines(
  charges: IPortCharge[],
  shipment: { cbm: number; cartons: number; plan?: ContainerPlan | null },
): { lines: PortChargeLine[]; total: number } {
  const plan = shipment.plan;
  const quantityFor = (basis: PortChargeBasis): number => {
    switch (basis) {
      case "shipment":
        return 1;
      case "cbm":
        return Math.round(Math.max(0, shipment.cbm) * 1000) / 1000;
      case "carton":
        return Math.max(0, Math.round(shipment.cartons));
      default:
        return plan && plan.type === basis ? Math.max(0, Math.round(plan.count)) : 0;
    }
  };
  const lines = charges
    .map((charge) => {
      const quantity = quantityFor(charge.basis);
      return { label: charge.label, basis: charge.basis, rate: charge.amount, quantity, total: round2(charge.amount * quantity) };
    })
    .filter((line) => line.quantity > 0);
  return { lines, total: round2(lines.reduce((sum, line) => sum + line.total, 0)) };
}
