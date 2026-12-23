import {
  fetchBaseQuery,
  createApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '@/utils';
import { getAccessToken } from '@/utils/storage';
import { hydrateSession, logout } from '@/store/authSlice';
import { refreshSession } from '@/services/session';
import type { Language } from '@/types';

interface StoreSliceState {
  auth: { accessToken: string | null };
  locale: { language: Language };
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers, { getState }) => {
    const state = getState() as StoreSliceState;
    const token = state.auth.accessToken ?? getAccessToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    headers.set('Accept', 'application/json');
    headers.set('x-language', state.locale.language);
    // Marks requests as coming from our own site (checked by the server's CSRF guard).
    headers.set('X-Requested-With', 'fetch');
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === 'string' ? args : args.url;
  const isAuthCall = /\/users\/(login|register|refresh|logout)$/.test(url);
  if (result.error?.status === 401 && !isAuthCall) {
    // The access token expired: get a new one from the refresh cookie and retry once.
    const token = await refreshSession();
    if (token) {
      api.dispatch(hydrateSession(token));
      result = await rawBaseQuery(args, api, extraOptions);
      if (result.error?.status === 401) api.dispatch(logout());
    } else {
      api.dispatch(logout());
    }
  }
  return result;
};

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: [
    'Product',
    'Products',
    'Categories',
    'Cart',
    'Orders',
    'User',
    'Wishlist',
    'Reviews',
    'Cms',
    'AppSettings',
    'Templates',
    'Quotations',
    'QuotationMessages',
  ],
  endpoints: () => ({}),
});
