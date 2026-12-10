import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { apiSlice } from '@/services/api/apiSlice';
import authReducer from './authSlice';
import localeReducer from './localeSlice';
import consentReducer from './consentSlice';
import guestCartReducer from './guestCartSlice';
import quoteReducer from './quoteSlice';
import { DEFAULT_CURRENCY } from '@/utils/constants';
import type { Language } from '@/types';
import '@/services/api';

export const makeStore = (language: Language = 'en') => {
  const store = configureStore({
    reducer: {
      [apiSlice.reducerPath]: apiSlice.reducer,
      auth: authReducer,
      locale: localeReducer,
      consent: consentReducer,
      guestCart: guestCartReducer,
      quote: quoteReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(apiSlice.middleware),
    preloadedState: {
      locale: {
        language,
        currency: DEFAULT_CURRENCY,
      },
    },
  });

  setupListeners(store.dispatch);
  return store;
};

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
