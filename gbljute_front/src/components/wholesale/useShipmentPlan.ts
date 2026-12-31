'use client';

import { useMemo } from 'react';
import { useGetAppSettingsQuery, useGetPortsQuery } from '@/services/api';
import { containersFromSettings } from '@/utils/cbm';
import { normalizeFxRates } from '@/utils/money';
import { boqLoad, containerFills, planFor, portChargeLines, suggestPlan } from '@/utils/shipping';
import { useShipmentChoice } from '@/utils/shipmentChoice';
import type { QuoteDraftItem } from '@/types';

/** Everything the shipment planner, the landed-cost calculator and the RFQ need. */
export function useShipmentPlan(items: QuoteDraftItem[]) {
  const [choice, updateChoice] = useShipmentChoice();
  const { data: settingsData } = useGetAppSettingsQuery();
  const { data: portsData, isLoading: portsLoading } = useGetPortsQuery();
  const settings = settingsData?.data;
  const ports = useMemo(() => portsData?.data ?? [], [portsData]);
  const usdPerEur = normalizeFxRates(settings?.fxRates).usdPerEur;

  return useMemo(() => {
    const load = boqLoad(items);
    const fills = containerFills(load, containersFromSettings(settings?.container));
    const suggested = suggestPlan(load, fills);
    const plan = load.cbm > 0 ? (choice.planType ? planFor(choice.planType, fills) : suggested) : null;
    const port = ports.find((item) => item._id === choice.portId) ?? ports.find((item) => item.isDefault) ?? ports[0] ?? null;
    const toEur = port?.currency === 'USD' && usdPerEur > 0 ? 1 / usdPerEur : 1;
    const charges = portChargeLines(port, { cbm: load.cbm, cartons: load.cartons, plan }, toEur);
    return {
      choice,
      updateChoice,
      hasItems: items.length > 0,
      load,
      fills,
      suggested,
      plan,
      ports,
      portsLoading,
      port,
      charges,
      usdPerEur: port?.currency === 'USD' ? usdPerEur : null,
    };
  }, [items, settings?.container, choice, updateChoice, ports, portsLoading, usdPerEur]);
}

export type ShipmentPlan = ReturnType<typeof useShipmentPlan>;
