import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Language, QuoteDraftItem } from '@/types';
import { quoteLineKey } from '@/utils/quoteLine';

const STORAGE_KEY = 'gbljute_front_quote';

const read = (): QuoteDraftItem[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const items = raw ? (JSON.parse(raw) as QuoteDraftItem[]) : [];
    // Drafts saved before lines had keys: give each one its product id as key.
    // Older drafts could hold the product's own size as its carton: drop it, the wholesale page
    // loads the real carton again.
    return items.map((item) => ({
      ...item,
      key: quoteLineKey(item),
      ...(item.packingChecked || item.cartonKey
        ? {}
        : { boxSize: undefined, unitsPerBox: undefined, cbmPerUnit: 0, containerCapacity: undefined }),
    }));
  } catch {
    return [];
  }
};

const write = (items: QuoteDraftItem[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
};

/** The packing fields of a line; they always change together. */
export type QuotePacking = Pick<
  QuoteDraftItem,
  'boxSize' | 'unitsPerBox' | 'cartonWeightKg' | 'cbmPerUnit' | 'containerCapacity' | 'cartonKey' | 'cartonLabel' | 'packingChecked'
>;

export const packingOf = (item: QuoteDraftItem): QuotePacking => ({
  boxSize: item.boxSize,
  unitsPerBox: item.unitsPerBox,
  cartonWeightKg: item.cartonWeightKg,
  cbmPerUnit: item.cbmPerUnit,
  containerCapacity: item.containerCapacity,
  cartonKey: item.cartonKey,
  cartonLabel: item.cartonLabel,
  packingChecked: item.packingChecked,
});

interface QuoteState {
  items: QuoteDraftItem[];
}

const quoteSlice = createSlice({
  name: 'quote',
  initialState: { items: [] } as QuoteState,
  reducers: {
    hydrateQuote: (state, action: PayloadAction<QuoteDraftItem[]>) => {
      if (action.payload.length > 0) {
        state.items = action.payload;
        return;
      }
      if (state.items.length === 0) {
        state.items = [];
      }
    },
    addQuoteItem: (state, action: PayloadAction<QuoteDraftItem>) => {
      const key = quoteLineKey(action.payload);
      const existing = state.items.find((item) => quoteLineKey(item) === key);
      if (existing) {
        existing.quantity += action.payload.quantity;
        existing.names = action.payload.names ?? existing.names;
      } else {
        state.items.push(action.payload);
      }
      write(state.items);
    },
    setQuoteItems: (state, action: PayloadAction<QuoteDraftItem[]>) => {
      const merged = [...state.items];
      for (const next of action.payload) {
        const existing = merged.find((item) => quoteLineKey(item) === quoteLineKey(next));
        if (existing) {
          existing.names = next.names ?? existing.names;
          existing.quantity = Math.max(existing.quantity, next.quantity);
          existing.name = next.name || existing.name;
          existing.itemCode = next.itemCode ?? existing.itemCode;
          existing.unitType = next.unitType || existing.unitType;
          existing.unitPrice = next.unitPrice || existing.unitPrice;
          existing.image = next.image ?? existing.image;
          if (next.packingChecked) Object.assign(existing, packingOf(next));
          existing.minimumOrderQty = next.minimumOrderQty ?? existing.minimumOrderQty;
          existing.nativeUnitType = next.nativeUnitType ?? existing.nativeUnitType;
        } else {
          merged.push(next);
        }
      }
      state.items = merged;
      write(state.items);
    },
    replaceQuoteItems: (state, action: PayloadAction<QuoteDraftItem[]>) => {
      state.items = action.payload;
      write(state.items);
    },
    updateQuoteItem: (
      state,
      action: PayloadAction<{
        key: string;
        quantity?: number;
        unitType?: QuoteDraftItem['unitType'];
        names?: Partial<Record<Language, string>>;
        setContents?: QuoteDraftItem['setContents'];
        packing?: QuotePacking;
      }>,
    ) => {
      const item = state.items.find((entry) => quoteLineKey(entry) === action.payload.key);
      if (!item) return;
      if (action.payload.names) item.names = { ...item.names, ...action.payload.names };
      if (action.payload.packing) Object.assign(item, action.payload.packing);
      if (action.payload.setContents) item.setContents = action.payload.setContents;
      if (action.payload.quantity != null) item.quantity = Math.max(1, action.payload.quantity);
      if (action.payload.unitType) item.unitType = action.payload.unitType;
      write(state.items);
    },
    removeQuoteItem: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => quoteLineKey(item) !== action.payload);
      write(state.items);
    },
    clearQuote: (state) => {
      state.items = [];
      write([]);
    },
  },
});

export const {
  hydrateQuote,
  addQuoteItem,
  setQuoteItems,
  replaceQuoteItems,
  updateQuoteItem,
  removeQuoteItem,
  clearQuote,
} = quoteSlice.actions;
export const readQuoteDraft = read;
export default quoteSlice.reducer;
