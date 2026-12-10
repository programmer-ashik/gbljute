import {
  fetchBaseQuery,
  createApi,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '@/utils';
import { clearAuthTokens, getAccessToken } from '@/utils/storage';
import { logout } from '@/store/authSlice';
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
    return headers;
  },
});

const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  if (result.error?.status === 401) {
    clearAuthTokens();
    api.dispatch(logout());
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
  ],
  endpoints: () => ({}),
});
