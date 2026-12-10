export type ShippingMethod = "sea" | "air" | "rail";
export type ContainerType = "twentyFoot" | "fortyFoot";

export type DutyRate = {
  hsCode: string;
  dutyPercentage: number;
  description?: string;
};

export type ImportCostRates = {
  vatRate: number;
  insurancePercentage: number;
  handlingFee: number;
  documentationFee: number;
  agentCommission: number;
  seaFreightTwenty: number;
  seaFreightForty: number;
  airFreightPerCbm: number;
  railFreightPerCbm: number;
};

export type LandedCostInput = {
  fobPrice: number;
  quantity: number;
  cbm: number;
  shippingMethod: ShippingMethod;
  containerType: ContainerType;
  hsCode?: string;
  dutyPercentage?: number;
  currency?: "USD" | "EUR";
  rates: ImportCostRates;
};

export type LandedCostResult = {
  subtotal: number;
  shippingCost: number;
  insuranceCost: number;
  customsDuty: number;
  vatAmount: number;
  handlingFees: number;
  agentCommission: number;
  totalLandedCost: number;
  costPerUnit: number;
  dutyPercentage: number;
  currency: "USD" | "EUR";
  breakdown: Array<{ label: string; amount: number }>;
};

const round2 = (value: number) => Number(Math.max(0, value).toFixed(2));

export function lookupDuty(hsCode: string | undefined, rates: DutyRate[]): number {
  if (!hsCode) return 0;
  const needle = hsCode.replace(/\s+/g, "");
  const exact = rates.find((item) => item.hsCode.replace(/\s+/g, "") === needle);
  if (exact) return exact.dutyPercentage;
  const prefix = rates
    .filter((item) => needle.startsWith(item.hsCode.replace(/\s+/g, "")))
    .sort((a, b) => b.hsCode.length - a.hsCode.length)[0];
  return prefix?.dutyPercentage ?? 0;
}

export function calculateLandedCost(input: LandedCostInput): LandedCostResult {
  const qty = Math.max(1, input.quantity);
  const subtotal = round2(input.fobPrice * qty);
  const cbm = Math.max(0, input.cbm);
  let shippingCost = 0;
  if (input.shippingMethod === "air") {
    shippingCost = round2(cbm * input.rates.airFreightPerCbm);
  } else if (input.shippingMethod === "rail") {
    shippingCost = round2(cbm * input.rates.railFreightPerCbm);
  } else {
    shippingCost =
      input.containerType === "fortyFoot"
        ? round2(input.rates.seaFreightForty)
        : round2(input.rates.seaFreightTwenty);
  }
  const insuranceCost = round2(
    (subtotal + shippingCost) * (input.rates.insurancePercentage / 100),
  );
  const cif = subtotal + shippingCost + insuranceCost;
  const dutyPercentage = input.dutyPercentage ?? 0;
  const customsDuty = round2(cif * (dutyPercentage / 100));
  const handlingFees = round2(input.rates.handlingFee + input.rates.documentationFee);
  const agentCommission = round2(subtotal * (input.rates.agentCommission / 100));
  const vatBase = cif + customsDuty + handlingFees;
  const vatAmount = round2(vatBase * (input.rates.vatRate / 100));
  const totalLandedCost = round2(
    cif + customsDuty + vatAmount + handlingFees + agentCommission,
  );
  const currency = input.currency ?? "EUR";
  return {
    subtotal,
    shippingCost,
    insuranceCost,
    customsDuty,
    vatAmount,
    handlingFees,
    agentCommission,
    totalLandedCost,
    costPerUnit: round2(totalLandedCost / qty),
    dutyPercentage,
    currency,
    breakdown: [
      { label: "FOB subtotal", amount: subtotal },
      { label: "Freight", amount: shippingCost },
      { label: "Insurance", amount: insuranceCost },
      { label: "Customs duty", amount: customsDuty },
      { label: "VAT", amount: vatAmount },
      { label: "Handling & docs", amount: handlingFees },
      { label: "Agent commission", amount: agentCommission },
      { label: "Total landed cost", amount: totalLandedCost },
    ],
  };
}
