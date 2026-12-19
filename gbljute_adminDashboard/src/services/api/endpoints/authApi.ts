import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  AuthResponse,
  LoginRequest,
  TwoFactorChallenge,
  TwoFactorSetup,
  TwoFactorStatus,
  User,
} from '@/types';

export const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation<ApiSuccessResponse<AuthResponse | TwoFactorChallenge>, LoginRequest>({
      query: (body) => ({
        url: '/users/login',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['User'],
    }),
    loginTwoFactor: builder.mutation<ApiSuccessResponse<AuthResponse>, { challengeToken: string; code: string }>({
      query: (body) => ({ url: '/users/login/2fa', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),
    getTwoFactorStatus: builder.query<ApiSuccessResponse<TwoFactorStatus>, void>({
      query: () => '/users/me/2fa',
      providesTags: ['User'],
    }),
    startTwoFactorSetup: builder.mutation<ApiSuccessResponse<TwoFactorSetup>, void>({
      query: () => ({ url: '/users/me/2fa/setup', method: 'POST' }),
    }),
    enableTwoFactor: builder.mutation<ApiSuccessResponse<AuthResponse & { recoveryCodes: string[] }>, { code: string }>({
      query: (body) => ({ url: '/users/me/2fa/enable', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),
    disableTwoFactor: builder.mutation<ApiSuccessResponse<AuthResponse>, { password: string; code: string }>({
      query: (body) => ({ url: '/users/me/2fa/disable', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),
    regenerateRecoveryCodes: builder.mutation<ApiSuccessResponse<{ recoveryCodes: string[] }>, { code: string }>({
      query: (body) => ({ url: '/users/me/2fa/recovery-codes', method: 'POST', body }),
      invalidatesTags: ['User'],
    }),
    resetUserTwoFactor: builder.mutation<ApiSuccessResponse<User>, string>({
      query: (id) => ({ url: `/users/${id}/2fa`, method: 'DELETE' }),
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
  useLoginTwoFactorMutation,
  useGetTwoFactorStatusQuery,
  useStartTwoFactorSetupMutation,
  useEnableTwoFactorMutation,
  useDisableTwoFactorMutation,
  useRegenerateRecoveryCodesMutation,
  useResetUserTwoFactorMutation,
  useLogoutMutation,
  useGetMeQuery,
  useRefreshTokenMutation,
} = authApi;
