import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CurrencyCode, Language } from '@/types';
import {
  DEFAULT_CURRENCY,
  DEFAULT_LANGUAGE,
} from '@/utils/constants';
import {
  readCurrency,
  readLanguage,
  writeCurrency,
  writeLanguage,
} from '@/utils/storage';

interface LocaleState {
  language: Language;
  currency: CurrencyCode;
}

const initialState: LocaleState = {
  language: typeof window === 'undefined' ? DEFAULT_LANGUAGE : readLanguage(),
  currency: typeof window === 'undefined' ? DEFAULT_CURRENCY : readCurrency(),
};

const localeSlice = createSlice({
  name: 'locale',
  initialState,
  reducers: {
    setLanguage: (state, action: PayloadAction<Language>) => {
      state.language = action.payload;
      writeLanguage(action.payload);
    },
    setCurrency: (state, action: PayloadAction<CurrencyCode>) => {
      state.currency = action.payload;
      writeCurrency(action.payload);
    },
  },
});

export const { setLanguage, setCurrency } = localeSlice.actions;
export default localeSlice.reducer;
