'use client';

import { useCallback, useSyncExternalStore } from 'react';
import type { ContainerPlanType } from '@/types';
import { EMPTY_LANDED_INPUTS, type LandedInputs } from '@/utils/shipping';

/**
 * The buyer's port, container choice and own cost figures. Kept in this browser only
 * (localStorage), shared by the quotation page and the import calculator.
 */
export interface ShipmentChoice {
  portId: string | null;
  /** null: follow the suggestion for the current load. */
  planType: ContainerPlanType | null;
  costs: LandedInputs;
  /** True once the buyer typed a figure, so the admin's rates no longer overwrite them. */
  costsEdited: boolean;
}

const KEY = 'gbljute_shipment';
const EMPTY: ShipmentChoice = { portId: null, planType: null, costs: EMPTY_LANDED_INPUTS, costsEdited: false };
const PLAN_TYPES: ContainerPlanType[] = ['lcl', 'twentyFoot', 'fortyFoot', 'fortyHighCube'];

let current: ShipmentChoice | null = null;
const listeners = new Set<() => void>();

const num = (value: unknown, fallback: number) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback);

function read(): ShipmentChoice {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<ShipmentChoice>;
    const costs = (parsed.costs ?? {}) as Partial<LandedInputs>;
    return {
      portId: typeof parsed.portId === 'string' && /^[0-9a-f]{24}$/i.test(parsed.portId) ? parsed.portId : null,
      planType: PLAN_TYPES.includes(parsed.planType as ContainerPlanType) ? (parsed.planType as ContainerPlanType) : null,
      costsEdited: parsed.costsEdited === true,
      costs: {
        mode: costs.mode === 'air' ? 'air' : 'sea',
        seaFreight: num(costs.seaFreight, 0),
        airRatePerKg: num(costs.airRatePerKg, 0),
        airActualKg: num(costs.airActualKg, 0),
        airDivisor: num(costs.airDivisor, EMPTY_LANDED_INPUTS.airDivisor) || EMPTY_LANDED_INPUTS.airDivisor,
        insurance: num(costs.insurance, 0),
        dutyPct: Math.min(100, num(costs.dutyPct, 0)),
        clearance: num(costs.clearance, 0),
        inland: num(costs.inland, 0),
        other: num(costs.other, 0),
        vatPct: Math.min(100, num(costs.vatPct, 0)),
      },
    };
  } catch {
    return EMPTY;
  }
}

function snapshot(): ShipmentChoice {
  if (!current) current = read();
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useShipmentChoice() {
  const choice = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  const update = useCallback((patch: Partial<ShipmentChoice>) => {
    current = { ...snapshot(), ...patch };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [choice, update] as const;
}
