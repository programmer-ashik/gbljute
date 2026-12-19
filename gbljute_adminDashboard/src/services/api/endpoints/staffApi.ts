import { apiSlice } from '../apiSlice';
import type { ApiSuccessResponse, Permission, PermissionAreaInfo, StaffRole, User } from '@/types';

type RoleBody = { name: string; description?: string; permissions: Permission[] };

export const staffApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getPermissionCatalog: builder.query<ApiSuccessResponse<PermissionAreaInfo[]>, void>({
      query: () => '/staff-roles/permissions',
    }),
    getStaffRoles: builder.query<ApiSuccessResponse<StaffRole[]>, void>({
      query: () => '/staff-roles',
      providesTags: ['StaffRoles'],
    }),
    createStaffRole: builder.mutation<ApiSuccessResponse<StaffRole>, RoleBody>({
      query: (body) => ({ url: '/staff-roles', method: 'POST', body }),
      invalidatesTags: ['StaffRoles'],
    }),
    updateStaffRole: builder.mutation<ApiSuccessResponse<StaffRole>, { id: string } & Partial<RoleBody>>({
      query: ({ id, ...body }) => ({ url: `/staff-roles/${id}`, method: 'PATCH', body }),
      invalidatesTags: ['StaffRoles'],
    }),
    deleteStaffRole: builder.mutation<ApiSuccessResponse<{ deleted: boolean }>, string>({
      query: (id) => ({ url: `/staff-roles/${id}`, method: 'DELETE' }),
      invalidatesTags: ['StaffRoles'],
    }),
    assignStaffRole: builder.mutation<ApiSuccessResponse<User>, { userId: string; staffRoleId: string | null }>({
      query: ({ userId, staffRoleId }) => ({ url: `/users/${userId}/staff-role`, method: 'PATCH', body: { staffRoleId } }),
      invalidatesTags: ['StaffRoles', 'User', { type: 'Users', id: 'LIST' }],
    }),
    inviteStaff: builder.mutation<
      ApiSuccessResponse<{ user: User; emailed: boolean }>,
      { name: string; email: string; staffRoleId: string }
    >({
      query: (body) => ({ url: '/users/staff', method: 'POST', body }),
      invalidatesTags: ['StaffRoles', { type: 'Users', id: 'LIST' }],
    }),
    resendStaffInvite: builder.mutation<ApiSuccessResponse<{ emailed: boolean }>, string>({
      query: (id) => ({ url: `/users/${id}/invite`, method: 'POST' }),
    }),
    getInviteInfo: builder.query<ApiSuccessResponse<{ name: string; email: string }>, string>({
      query: (token) => `/users/invite?token=${encodeURIComponent(token)}`,
    }),
    acceptInvite: builder.mutation<ApiSuccessResponse<{ email: string }>, { token: string; password: string }>({
      query: (body) => ({ url: '/users/accept-invite', method: 'POST', body }),
    }),
  }),
});

export const {
  useGetPermissionCatalogQuery,
  useGetStaffRolesQuery,
  useCreateStaffRoleMutation,
  useUpdateStaffRoleMutation,
  useDeleteStaffRoleMutation,
  useAssignStaffRoleMutation,
  useInviteStaffMutation,
  useResendStaffInviteMutation,
  useGetInviteInfoQuery,
  useAcceptInviteMutation,
} = staffApi;
