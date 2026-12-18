'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useAppSelector } from '@/store';
import { API_BASE_URL } from '@/utils/constants';
import { getAccessToken } from '@/utils/storage';
import { usePriceAccess } from '@/hooks/usePriceAccess';
import type { Product } from '@/types';

/*
 * Pages are rendered on the server without a session, so they never carry prices
 * under the price lock. For approved buyers the browser asks for the missing price
 * fields of the products on screen (batched into one request) and fills them in.
 */

type PricePatch = Partial<Product> & { _id: string };

const cache = new Map<string, PricePatch | null>();
const queue = new Set<string>();
const listeners = new Set<() => void>();
let owner: string | null = null;
let version = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

const notify = () => {
  version += 1;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

async function flush() {
  timer = null;
  const ids = [...queue];
  queue.clear();
  const token = getAccessToken();
  for (let start = 0; start < ids.length; start += 60) {
    const chunk = ids.slice(start, start + 60);
    try {
      const response = await fetch(`${API_BASE_URL}/products/prices?ids=${chunk.join(',')}`, {
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'fetch',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const body = response.ok ? ((await response.json()) as { data?: PricePatch[] }) : null;
      const rows = new Map((body?.data ?? []).map((row) => [String(row._id), row]));
      chunk.forEach((id) => cache.set(id, rows.get(id) ?? null));
    } catch {
      chunk.forEach((id) => cache.set(id, null));
    }
  }
  notify();
}

const request = (ids: string[]) => {
  let added = false;
  ids.forEach((id) => {
    if (!cache.has(id) && !queue.has(id)) {
      queue.add(id);
      added = true;
    }
  });
  if (added && !timer) timer = setTimeout(() => void flush(), 30);
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const matchKey = (item: unknown) =>
  isPlainObject(item) ? ((item.sku ?? item.key ?? item._id) as string | undefined) : undefined;

/** Adds keys the page is missing (the stripped prices) without touching what it has. */
export function fillMissing<T>(target: T, source: unknown): T {
  if (Array.isArray(target) && Array.isArray(source)) {
    const byKey = new Map(source.map((item) => [matchKey(item), item]));
    return target.map((item, index) => {
      const key = matchKey(item);
      return fillMissing(item, key !== undefined && byKey.has(key) ? byKey.get(key) : source[index]);
    }) as T;
  }
  if (!isPlainObject(target) || !isPlainObject(source)) return target;
  const result: Record<string, unknown> = { ...target };
  Object.entries(source).forEach(([key, value]) => {
    result[key] = result[key] == null ? value : fillMissing(result[key], value);
  });
  return result as T;
}

export const hasPrice = (product?: Pick<Product, 'basePrice'> | null) =>
  typeof product?.basePrice === 'number' && Number.isFinite(product.basePrice);

export type PriceState = 'shown' | 'loading' | 'locked' | 'onRequest';

export function usePricedProducts<T extends Product>(products: T[]): { products: T[]; state: (product: T) => PriceState } {
  const { canSee, ready } = usePriceAccess();
  const userId = useAppSelector((state) => state.auth.user?._id ?? null);
  const current = useSyncExternalStore(subscribe, () => version, () => 0);

  if (owner !== userId) {
    // A different account may see different prices: start a fresh cache.
    owner = userId;
    cache.clear();
  }

  const missing = useMemo(
    () => (canSee ? products.filter((item) => item?._id && !hasPrice(item)).map((item) => item._id) : []),
    [canSee, products],
  );
  const missingKey = missing.join(',');

  useEffect(() => {
    if (missingKey) request(missingKey.split(','));
  }, [missingKey]);

  const merged = useMemo(() => {
    void current;
    return products.map((item) => {
      const patch = item?._id ? cache.get(item._id) : undefined;
      return patch && !hasPrice(item) ? fillMissing(item, patch) : item;
    });
  }, [products, current]);

  const state = (product: T): PriceState => {
    if (hasPrice(product)) return 'shown';
    if (!canSee) return ready ? 'locked' : 'loading';
    const patch = cache.get(product._id);
    return patch === undefined ? 'loading' : 'onRequest';
  };

  return { products: merged, state };
}

export function usePricedProduct<T extends Product>(product: T): { product: T; priceState: PriceState } {
  const list = useMemo(() => [product], [product]);
  const { products, state } = usePricedProducts(list);
  const merged = products[0] ?? product;
  return { product: merged, priceState: state(merged) };
}
