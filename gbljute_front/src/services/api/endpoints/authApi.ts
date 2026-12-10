import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  User,
} from '@/types';

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<ApiSuccessResponse<AuthResponse>, LoginRequest>({
      query: (body) => ({ url: '/users/login', method: 'POST', body }),
      invalidatesTags: ['User', 'Cart', 'Wishlist', 'Orders'],
    }),
    register: builder.mutation<ApiSuccessResponse<User>, RegisterRequest>({
      query: (body) => ({ url: '/users/register', method: 'POST', body }),
    }),
    logout: builder.mutation<ApiSuccessResponse<{ message?: string }>, void>({
      query: () => ({ url: '/users/logout', method: 'POST' }),
      invalidatesTags: ['User', 'Cart', 'Wishlist', 'Orders'],
    }),
    getMe: builder.query<ApiSuccessResponse<User>, void>({
      query: () => '/users/me',
      providesTags: ['User'],
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useGetMeQuery,
} = authApi;
