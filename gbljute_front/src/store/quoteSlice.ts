import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { QuoteDraftItem } from '@/types';

const STORAGE_KEY = 'gbljute_front_quote';

const read = (): QuoteDraftItem[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as QuoteDraftItem[]) : [];
  } catch {
    return [];
  }
};

const write = (items: QuoteDraftItem[]) => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
};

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
      const existing = state.items.find((item) => item.productId === action.payload.productId);
      if (existing) {
        existing.quantity += action.payload.quantity;
      } else {
        state.items.push(action.payload);
      }
      write(state.items);
    },
    setQuoteItems: (state, action: PayloadAction<QuoteDraftItem[]>) => {
      const merged = [...state.items];
      for (const next of action.payload) {
        const existing = merged.find((item) => item.productId === next.productId);
        if (existing) {
          existing.quantity = Math.max(existing.quantity, next.quantity);
          existing.name = next.name || existing.name;
          existing.itemCode = next.itemCode ?? existing.itemCode;
          existing.unitType = next.unitType || existing.unitType;
          existing.unitPrice = next.unitPrice || existing.unitPrice;
          existing.cbmPerUnit = next.cbmPerUnit ?? existing.cbmPerUnit;
          existing.image = next.image ?? existing.image;
          existing.containerCapacity = next.containerCapacity ?? existing.containerCapacity;
          existing.boxSize = next.boxSize ?? existing.boxSize;
          existing.unitsPerBox = next.unitsPerBox ?? existing.unitsPerBox;
          existing.cartonWeightKg = next.cartonWeightKg ?? existing.cartonWeightKg;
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
      action: PayloadAction<{ productId: string; quantity?: number; unitType?: QuoteDraftItem['unitType'] }>,
    ) => {
      const item = state.items.find((entry) => entry.productId === action.payload.productId);
      if (!item) return;
      if (action.payload.quantity != null) item.quantity = Math.max(1, action.payload.quantity);
      if (action.payload.unitType) item.unitType = action.payload.unitType;
      write(state.items);
    },
    removeQuoteItem: (state, action: PayloadAction<string>) => {
      state.items = state.items.filter((item) => item.productId !== action.payload);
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
