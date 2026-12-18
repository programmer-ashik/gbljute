import { apiSlice } from '../apiSlice';
import type {
  ApiSuccessResponse,
  PaginatedResponse,
  UpdateUserRequest,
  User,
  UsersQueryParams,
} from '@/types';

const buildUsersQuery = (params: UsersQueryParams = {}): string => {
  const searchParams = new URLSearchParams();
  if (params.page) searchParams.set('page', String(params.page));
  if (params.limit) searchParams.set('limit', String(params.limit));
  if (params.search) searchParams.set('search', params.search);
  if (params.role) searchParams.set('role', params.role);
  if (params.isActive !== undefined) searchParams.set('isActive', String(params.isActive));
  if (params.buyerStatus) searchParams.set('buyerStatus', params.buyerStatus);
  if (params.staff) searchParams.set('staff', 'true');
  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const usersApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query<ApiSuccessResponse<PaginatedResponse<User>>, UsersQueryParams | void>({
      query: (params = {}) => `/users${buildUsersQuery(params ?? {})}`,
      providesTags: (result) =>
        result
          ? [
              ...result.data.data.map(({ _id }) => ({
                type: 'User' as const,
                id: _id,
              })),
              { type: 'Users', id: 'LIST' },
            ]
          : [{ type: 'Users', id: 'LIST' }],
    }),
    getUserById: builder.query<ApiSuccessResponse<User>, string>({
      query: (id) => `/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'User', id }],
    }),
    updateUser: builder.mutation<
      ApiSuccessResponse<User>,
      { id: string; body: UpdateUserRequest }
    >({
      query: ({ id, body }) => ({
        url: `/users/${id}`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'User', id },
        { type: 'Users', id: 'LIST' },
        { type: 'Customer', id },
      ],
    }),
    setBuyerStatus: builder.mutation<
      ApiSuccessResponse<User>,
      { id: string; status: 'approved' | 'rejected'; note?: string }
    >({
      query: ({ id, status, note }) => ({
        url: `/users/${id}/buyer-status`,
        method: 'PATCH',
        body: { status, note },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'User', id },
        { type: 'Users', id: 'LIST' },
        { type: 'Customer', id },
        'Dashboard',
      ],
    }),
    deleteUser: builder.mutation<void, string>({
      query: (id) => ({
        url: `/users/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Users', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetUsersQuery,
  useGetUserByIdQuery,
  useUpdateUserMutation,
  useSetBuyerStatusMutation,
  useDeleteUserMutation,
} = usersApi;
