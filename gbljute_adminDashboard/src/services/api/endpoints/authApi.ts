import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  AuthResponse,
  LoginRequest,
  User,
} from '@/types';

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<ApiSuccessResponse<AuthResponse>, LoginRequest>({
      query: (body) => ({
        url: '/users/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
    logout: builder.mutation<ApiSuccessResponse<{ message: string }>, void>({
      query: () => ({
        url: '/users/logout',
        method: 'POST',
      }),
      invalidatesTags: ['User', 'Dashboard'],
    }),
    getMe: builder.query<ApiSuccessResponse<User>, void>({
      query: () => '/users/me',
      providesTags: ['User'],
    }),
    refreshToken: builder.mutation<
      ApiSuccessResponse<AuthResponse>,
      { refreshToken?: string }
    >({
      query: (body) => ({
        url: '/users/refresh',
        method: 'POST',
        body,
      }),
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useGetMeQuery,
  useRefreshTokenMutation,
} = authApi;
