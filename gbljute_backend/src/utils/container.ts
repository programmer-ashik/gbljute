import { cbmFromCm, totalCbm } from "./cbm.js";

export type ContainerDims = {
  length: number;
  width: number;
  height: number;
};

export type ContainerPayloads = {
  twentyFoot: number;
  fortyFoot: number;
  fortyHighCube: number;
};

export type ContainerConfig = {
  twentyFoot: ContainerDims;
  fortyFoot: ContainerDims;
  /** 40' high cube; optional so older saved settings still load. */
  fortyHighCube?: ContainerDims;
  freeSpacePct: number;
  /** Maximum cargo weight per container in kg. Typical ISO figures; carriers differ, so the admin can change them. */
  payloadKg?: ContainerPayloads;
};

export const DEFAULT_CONTAINER_CONFIG: Required<ContainerConfig> = {
  twentyFoot: { length: 589, width: 235, height: 239 },
  fortyFoot: { length: 1203, width: 235, height: 239 },
  fortyHighCube: { length: 1203, width: 235, height: 269 },
  freeSpacePct: 20,
  payloadKg: { twentyFoot: 28200, fortyFoot: 26700, fortyHighCube: 26500 },
};

export function containerCbm(dims: ContainerDims): number {
  return cbmFromCm(dims.length, dims.width, dims.height);
}

export function availableContainerCbm(dims: ContainerDims, freeSpacePct = 20): number {
  const total = containerCbm(dims);
  const usable = 1 - Math.min(90, Math.max(0, freeSpacePct)) / 100;
  return Number((total * usable).toFixed(4));
}

export function unitsThatFit(availableCbm: number, cbmPerUnit: number): number {
  if (cbmPerUnit <= 0) return 0;
  return Math.floor(availableCbm / cbmPerUnit);
}

export function calculateContainerCapacity(
  cbmPerUnit: number,
  config: ContainerConfig = DEFAULT_CONTAINER_CONFIG,
): { twentyFoot: number; fortyFoot: number } {
  const twenty = availableContainerCbm(config.twentyFoot, config.freeSpacePct);
  const forty = availableContainerCbm(config.fortyFoot, config.freeSpacePct);
  return {
    twentyFoot: unitsThatFit(twenty, cbmPerUnit),
    fortyFoot: unitsThatFit(forty, cbmPerUnit),
  };
}

export function calculateContainerLoad(input: {
  totalCBM: number;
  containerType: "twentyFoot" | "fortyFoot";
  freeSpace?: number;
  cbmPerBox?: number;
  config?: ContainerConfig;
}) {
  const config = input.config ?? DEFAULT_CONTAINER_CONFIG;
  const freeSpacePct = input.freeSpace ?? config.freeSpacePct;
  const dims = input.containerType === "fortyFoot" ? config.fortyFoot : config.twentyFoot;
  const total = containerCbm(dims);
  const available = availableContainerCbm(dims, freeSpacePct);
  const usedSpace = Math.min(input.totalCBM, available);
  const twentyAvail = availableContainerCbm(config.twentyFoot, freeSpacePct);
  const fortyAvail = availableContainerCbm(config.fortyFoot, freeSpacePct);
  const recommendedContainer: "twentyFoot" | "fortyFoot" =
    input.totalCBM > twentyAvail && fortyAvail >= input.totalCBM
      ? "fortyFoot"
      : input.totalCBM > fortyAvail
        ? "fortyFoot"
        : "twentyFoot";
  const perBox = input.cbmPerBox && input.cbmPerBox > 0 ? input.cbmPerBox : 0;
  return {
    boxesFit: perBox > 0 ? Math.floor(available / perBox) : 0,
    usedSpace: Number(usedSpace.toFixed(4)),
    freeSpace: Number(Math.max(0, available - input.totalCBM).toFixed(4)),
    availableCbm: available,
    containerCbm: total,
    recommendedContainer,
  };
}

export function shipmentSummary(units: number, cbmPerUnit: number, config: ContainerConfig) {
  const total = totalCbm(units, cbmPerUnit);
  const twentyAvail = availableContainerCbm(config.twentyFoot, config.freeSpacePct);
  const fortyAvail = availableContainerCbm(config.fortyFoot, config.freeSpacePct);
  return {
    totalCbm: total,
    twentyFootCbm: containerCbm(config.twentyFoot),
    fortyFootCbm: containerCbm(config.fortyFoot),
    twentyFootAvailable: twentyAvail,
    fortyFootAvailable: fortyAvail,
    twentyFootLoads: twentyAvail > 0 ? Number((total / twentyAvail).toFixed(2)) : 0,
    fortyFootLoads: fortyAvail > 0 ? Number((total / fortyAvail).toFixed(2)) : 0,
  };
}
