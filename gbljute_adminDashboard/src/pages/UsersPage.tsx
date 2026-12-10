import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useDeleteUserMutation,
  useGetUsersQuery,
  useUpdateUserMutation,
} from '@/services/api';
import type { User, UserRole } from '@/types';
import { getErrorMessage } from '@/utils';
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { Pagination } from '@/components/ui/Pagination';
import { FormInput } from '@/components/forms/FormInput';
import { DeleteConfirmToast } from '@/components/categories/DeleteConfirmToast';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';

const PAGE_SIZE = 8;
const confirmToastOptions = {
  autoClose: false as const,
  closeOnClick: false,
  draggable: false,
  closeButton: false,
  className: '!w-[22rem] !max-w-[90vw]',
};

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [drawerId, setDrawerId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isError } = useGetUsersQuery({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    role: (role || undefined) as UserRole | undefined,
    isActive: status === 'all' ? undefined : status === 'active',
  });
  const [updateUser] = useUpdateUserMutation();
  const [deleteUser] = useDeleteUserMutation();

  const users = data?.data.data ?? [];
  const total = data?.data.total ?? 0;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const handleDelete = (user: User) => {
    toast.warning(
      ({ closeToast }) => (
        <DeleteConfirmToast
          title={`Delete “${user.name}”?`}
          message="This removes the customer account. Orders already placed stay in the system."
          onConfirm={async () => {
            try {
              await deleteUser(user._id).unwrap();
              toast.success('Customer deleted');
              closeToast?.();
            } catch (error) {
              toast.error(getErrorMessage(error, 'Failed to delete customer'));
            }
          }}
          onCancel={() => closeToast?.()}
        />
      ),
      { ...confirmToastOptions, toastId: `delete-user-${user._id}` },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-page-title">Customers</h2>
        <p className="text-page-subtitle">
          Accounts of people who browse, add to cart, and buy. Open a profile for orders, cart, wishlist, and reviews.
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="md:col-span-2">
          <FormInput
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search name, email, or phone"
            aria-label="Search customers"
          />
        </div>
        <AnimatedSelect
          aria-label="Filter by role"
          value={role}
          onChange={(value) => {
            setRole(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All roles' },
            { value: 'customer', label: 'Customer' },
            { value: 'vendor', label: 'Vendor' },
            { value: 'admin', label: 'Admin' },
            { value: 'super_admin', label: 'Super admin' },
          ]}
        />
        <AnimatedSelect
          aria-label="Filter by status"
          value={status}
          onChange={(value) => {
            setStatus(value as 'all' | 'active' | 'inactive');
            setPage(1);
          }}
          options={[
            { value: 'all', label: 'All statuses' },
            { value: 'active', label: 'Active' },
            { value: 'inactive', label: 'Inactive' },
          ]}
        />
      </div>

      {isLoading && <p className="text-slate-500">Loading customers...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Failed to load customers.</div>
      )}

      {!isLoading && !isError && (
        <div className="surface-table">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Phone</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Joined</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No customers found
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user._id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="font-medium text-slate-900 hover:underline"
                          onClick={() => setDrawerId(user._id)}
                        >
                          {user.name}
                        </button>
                        <p className="text-xs text-slate-500">{user.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{user.phone || '—'}</td>
                      <td className="px-4 py-3 capitalize text-slate-600">{user.role.replace('_', ' ')}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            user.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{new Date(user.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <ActionDropdown
                          items={[
                            { label: 'View profile', onClick: () => setDrawerId(user._id) },
                            {
                              label: user.isActive ? 'Deactivate' : 'Activate',
                              onClick: () => {
                                void updateUser({ id: user._id, body: { isActive: !user.isActive } })
                                  .unwrap()
                                  .then(() => toast.success(user.isActive ? 'Customer deactivated' : 'Customer activated'))
                                  .catch((error) => toast.error(getErrorMessage(error, 'Update failed')));
                              },
                            },
                            { label: 'Delete', variant: 'danger', onClick: () => handleDelete(user) },
                          ]}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} />
      <CustomerDrawer userId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
