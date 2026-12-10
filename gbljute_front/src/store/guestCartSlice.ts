import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LocalCartItem } from '@/types';
import { clearGuestCart, writeGuestCart } from '@/utils/storage';

interface GuestCartState {
  items: LocalCartItem[];
}

const persist = (items: LocalCartItem[]) => {
  writeGuestCart(items);
  return items;
};

const initialState: GuestCartState = {
  items: [],
};

const guestCartSlice = createSlice({
  name: 'guestCart',
  initialState,
  reducers: {
    hydrateGuestCart: (state, action: PayloadAction<LocalCartItem[]>) => {
      state.items = action.payload;
    },
    addGuestItem: (state, action: PayloadAction<LocalCartItem>) => {
      const existing = state.items.find(
        (item) =>
          item.productId === action.payload.productId &&
          item.variant.sku === action.payload.variant.sku &&
          (item.variant.customization ?? 'blank') ===
            (action.payload.variant.customization ?? 'blank') &&
          [...(item.variant.customizationSides ?? [])].sort().join(',') ===
            [...(action.payload.variant.customizationSides ?? [])].sort().join(','),
      );
      if (existing) {
        existing.quantity += action.payload.quantity;
      } else {
        state.items.push(action.payload);
      }
      persist(state.items);
    },
    updateGuestQuantity: (
      state,
      action: PayloadAction<{ sku: string; quantity: number }>,
    ) => {
      if (action.payload.quantity <= 0) {
        state.items = persist(
          state.items.filter((item) => item.variant.sku !== action.payload.sku),
        );
        return;
      }
      const item = state.items.find((entry) => entry.variant.sku === action.payload.sku);
      if (item) {
        item.quantity = action.payload.quantity;
        persist(state.items);
      }
    },
    removeGuestItem: (state, action: PayloadAction<string>) => {
      state.items = persist(
        state.items.filter((item) => item.variant.sku !== action.payload),
      );
    },
    clearGuestItems: (state) => {
      state.items = [];
      clearGuestCart();
    },
  },
});

export const {
  hydrateGuestCart,
  addGuestItem,
  updateGuestQuantity,
  removeGuestItem,
  clearGuestItems,
} = guestCartSlice.actions;
export default guestCartSlice.reducer;
