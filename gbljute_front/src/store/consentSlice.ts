import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CookieConsent } from '@/types';
import { writeConsent } from '@/utils/storage';

interface ConsentState {
  value: CookieConsent | null;
  preferencesOpen: boolean;
}

const initialState: ConsentState = {
  value: null,
  preferencesOpen: false,
};

const nowIso = () => new Date().toISOString();

const consentSlice = createSlice({
  name: 'consent',
  initialState,
  reducers: {
    hydrateConsent: (state, action: PayloadAction<CookieConsent | null>) => {
      state.value = action.payload;
    },
    acceptAll: (state) => {
      state.value = {
        necessary: true,
        analytics: true,
        marketing: true,
        updatedAt: nowIso(),
      };
      writeConsent(state.value);
      state.preferencesOpen = false;
    },
    rejectNonEssential: (state) => {
      state.value = {
        necessary: true,
        analytics: false,
        marketing: false,
        updatedAt: nowIso(),
      };
      writeConsent(state.value);
      state.preferencesOpen = false;
    },
    savePreferences: (
      state,
      action: PayloadAction<{ analytics: boolean; marketing: boolean }>,
    ) => {
      state.value = {
        necessary: true,
        analytics: action.payload.analytics,
        marketing: action.payload.marketing,
        updatedAt: nowIso(),
      };
      writeConsent(state.value);
      state.preferencesOpen = false;
    },
    openPreferences: (state) => {
      state.preferencesOpen = true;
    },
    closePreferences: (state) => {
      state.preferencesOpen = false;
    },
  },
});

export const {
  hydrateConsent,
  acceptAll,
  rejectNonEssential,
  savePreferences,
  openPreferences,
  closePreferences,
} = consentSlice.actions;
export default consentSlice.reducer;
