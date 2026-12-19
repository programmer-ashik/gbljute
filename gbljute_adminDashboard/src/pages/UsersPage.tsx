import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useDeleteUserMutation,
  useGetUsersQuery,
  useResetUserTwoFactorMutation,
  useSetBuyerStatusMutation,
  useUpdateUserMutation,
} from '@/services/api';
import type { BuyerStatus, User, UserRole } from '@/types';
import { getErrorMessage } from '@/utils';
import { useAppSelector } from '@/store';
import {
  ActionDropdown,
  Alert,
  AnimatedSelect,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  Modal,
  PageHeader,
  Pagination,
  TableContainer,
  TableSkeleton,
  useConfirm,
} from '@/components/ui';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { FormField } from '@/components/forms/FormField';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';
import { EditOnly } from '@/components/auth/ReadOnly';

const PAGE_SIZE = 10;
const STAFF_ROLES = ['admin', 'super_admin'];
const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Accounts from before the price lock have no status and count as approved. */
const buyerStatusOf = (user: User): BuyerStatus => user.buyerStatus ?? 'approved';
const buyerTone = { pending: 'warning', approved: 'success', rejected: 'danger' } as const;
const buyerLabel = { pending: 'Waiting for approval', approved: 'Approved', rejected: 'Rejected' } as const;

const initials = (name?: string, email?: string) => {
  const parts = (name || email || '?').trim().split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')).toUpperCase();
};

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');
  const [buyer, setBuyer] = useState<'' | BuyerStatus>('');
  const [rejecting, setRejecting] = useState<User | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [drawerId, setDrawerId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const confirm = useConfirm();
  const currentUserId = useAppSelector((state) => state.auth.user?._id);
  const currentRole = useAppSelector((state) => state.auth.user?.role);
  const { data, isLoading, isFetching, isError, refetch } = useGetUsersQuery({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    role: (role || undefined) as UserRole | undefined,
    isActive: status === 'all' ? undefined : status === 'active',
    buyerStatus: buyer || undefined,
  });
  const { data: pendingData } = useGetUsersQuery({ page: 1, limit: 1, buyerStatus: 'pending' });
  const pendingCount = pendingData?.data.total ?? 0;
  const [setBuyerStatus, { isLoading: reviewing }] = useSetBuyerStatusMutation();
  const [updateUser] = useUpdateUserMutation();
  const [deleteUser] = useDeleteUserMutation();
  const [resetTwoFactor] = useResetUserTwoFactorMutation();

  const users = data?.data.data ?? [];
  const total = data?.data.total ?? 0;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const handleDelete = async (user: User) => {
    const staff = STAFF_ROLES.includes(user.role);
    const ok = await confirm({
      title: `Delete ${user.name || user.email}?`,
      message: staff
        ? 'This is a staff account with admin access. Deleting it removes their access to the admin panel. Orders stay in the system.'
        : 'This removes the customer account. Orders already placed stay in the system.',
      confirmLabel: staff ? 'Delete staff account' : 'Delete customer',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteUser(user._id).unwrap();
      toast.success('Account deleted');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete account'));
    }
  };

  const resetUserTwoFactor = async (user: User) => {
    const ok = await confirm({
      title: `Reset two-step verification for ${user.name || user.email}?`,
      message:
        'Use this only when they have lost their phone and recovery codes, and you have confirmed who they are. They will be signed out everywhere and can sign in with their password only until they set it up again.',
      confirmLabel: 'Reset two-step verification',
      danger: true,
    });
    if (!ok) return;
    try {
      await resetTwoFactor(user._id).unwrap();
      toast.success('Two-step verification reset. Ask them to set it up again straight away.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not reset two-step verification'));
    }
  };

  const toggleActive = async (user: User) => {
    if (user.isActive && STAFF_ROLES.includes(user.role)) {
      const ok = await confirm({
        title: `Deactivate ${user.name || user.email}?`,
        message: 'This staff account will no longer be able to sign in.',
        confirmLabel: 'Deactivate',
        danger: true,
      });
      if (!ok) return;
    }
    try {
      await updateUser({ id: user._id, body: { isActive: !user.isActive } }).unwrap();
      toast.success(user.isActive ? 'Account deactivated' : 'Account activated');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Update failed'));
    }
  };

  const approve = async (user: User) => {
    const ok = await confirm({
      title: `Approve ${user.companyName || user.name || user.email}?`,
      message: 'This buyer will see wholesale prices and can check out. They get an email saying their account is approved.',
      confirmLabel: 'Approve buyer',
    });
    if (!ok) return;
    try {
      await setBuyerStatus({ id: user._id, status: 'approved' }).unwrap();
      toast.success('Buyer approved. An email is on its way to them.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not approve the buyer'));
    }
  };

  const reject = async () => {
    if (!rejecting) return;
    try {
      await setBuyerStatus({ id: rejecting._id, status: 'rejected', note: rejectNote.trim() || undefined }).unwrap();
      toast.success('Buyer rejected. They have been told by email.');
      setRejecting(null);
      setRejectNote('');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not reject the buyer'));
    }
  };

  const filtersActive = Boolean(search || role || status !== 'all' || buyer);
  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setRole('');
    setStatus('all');
    setBuyer('');
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Customers"
        description="Everyone with an account. Approve new trade buyers here so they can see prices."
      />

      {pendingCount > 0 && buyer !== 'pending' && (
        <Alert
          tone="warning"
          title={`${pendingCount} trade buyer${pendingCount === 1 ? '' : 's'} waiting for approval`}
          action={
            <Button size="sm" variant="secondary" onClick={() => { setBuyer('pending'); setPage(1); }}>
              Review now
            </Button>
          }
        >
          They cannot see prices or check out until you approve them.
        </Alert>
      )}

      {isLoading ? (
        <TableSkeleton columns={5} label="Loading customers…" />
      ) : isError ? (
        <Alert
          tone="danger"
          title="Customers could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <TableContainer
          label="Customers"
          className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}
          toolbar={
            <div className="flex w-full flex-col gap-2 md:flex-row md:items-center">
              <div className="relative min-w-0 flex-1">
                <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
                <FormInput
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Name, email, company or VAT number"
                  aria-label="Search customers"
                  className="pl-9"
                />
              </div>
              <div className="md:w-44">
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
              </div>
              <div className="md:w-48">
                <AnimatedSelect
                  aria-label="Filter by buyer approval"
                  value={buyer}
                  onChange={(value) => {
                    setBuyer(value as '' | BuyerStatus);
                    setPage(1);
                  }}
                  options={[
                    { value: '', label: 'Any approval' },
                    { value: 'pending', label: `Waiting${pendingCount ? ` (${pendingCount})` : ''}` },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' },
                  ]}
                />
              </div>
              <div className="md:w-40">
                <AnimatedSelect
                  aria-label="Filter by status"
                  value={status}
                  onChange={(value) => {
                    setStatus(value as 'all' | 'active' | 'inactive');
                    setPage(1);
                  }}
                  options={[
                    { value: 'all', label: 'Any status' },
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                  ]}
                />
              </div>
              {filtersActive && (
                <Button variant="ghost" size="sm" icon="x" onClick={clearFilters}>
                  Clear
                </Button>
              )}
            </div>
          }
          footer={<Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="accounts" />}
        >
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Company</th>
                <th scope="col">Role</th>
                <th scope="col">Trade buyer</th>
                <th scope="col">Status</th>
                <th scope="col">Joined</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="!p-0">
                    {filtersActive ? (
                      <EmptyState
                        compact
                        icon="search"
                        title="No accounts match"
                        action={<Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>}
                      />
                    ) : (
                      <EmptyState compact icon="users" title="No customers yet" description="Accounts appear here when buyers register." />
                    )}
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const isSelf = user._id === currentUserId;
                  // Mirrors the server rule: only a super admin can change a super admin's account.
                  const locked = isSelf || (user.role === 'super_admin' && currentRole !== 'super_admin');
                  const staff = STAFF_ROLES.includes(user.role);
                  const buyerState = buyerStatusOf(user);
                  const isCustomer = user.role === 'customer';
                  return (
                    <tr key={user._id}>
                      <td className="min-w-56">
                        <div className="flex items-center gap-3">
                          <span
                            aria-hidden="true"
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                              staff ? 'bg-forest text-white' : 'bg-sand text-ink'
                            }`}
                          >
                            {initials(user.name, user.email)}
                          </span>
                          <div className="min-w-0">
                            <button type="button" className="block truncate font-medium text-heading hover:underline" onClick={() => setDrawerId(user._id)}>
                              {user.name || 'No name'}
                              {isSelf && <span className="ml-1.5 text-xs font-normal text-muted-text">(you)</span>}
                            </button>
                            <p className="truncate text-xs text-muted-text">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="min-w-40">
                        {user.companyName ? (
                          <>
                            <span className="block truncate text-heading">{user.companyName}</span>
                            <span className="block truncate text-xs text-muted-text">
                              {[user.country, user.vatNumber && `VAT ${user.vatNumber}`].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-text">—</span>
                        )}
                      </td>
                      <td>
                        <Badge tone={staff ? 'brand' : user.role === 'vendor' ? 'jute' : 'neutral'} className="capitalize">
                          {user.role.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td>
                        {isCustomer ? (
                          <Badge tone={buyerTone[buyerState]} dot>{buyerLabel[buyerState]}</Badge>
                        ) : (
                          <Badge tone={user.twoFactorEnabled ? 'success' : 'warning'}>
                            {user.twoFactorEnabled ? 'Staff · 2-step on' : 'Staff · 2-step off'}
                          </Badge>
                        )}
                      </td>
                      <td>
                        <Badge tone={user.isActive ? 'success' : 'neutral'} dot>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap text-secondary-text">
                        <time dateTime={user.createdAt}>{dateFormat.format(new Date(user.createdAt))}</time>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-0.5">
                          {isCustomer && buyerState === 'pending' && (
                            <EditOnly>
                            <Button size="sm" variant="secondary" icon="check" disabled={reviewing} onClick={() => void approve(user)}>
                              Approve
                            </Button>
                            </EditOnly>
                          )}
                          <IconButton icon="eye" size="sm" label={`Open profile of ${user.name || user.email}`} onClick={() => setDrawerId(user._id)} />
                          <ActionDropdown
                            iconOnly
                            label={`More actions for ${user.name || user.email}`}
                            items={[
                              { label: 'View profile', icon: 'user', onClick: () => setDrawerId(user._id) },
                              { label: 'Email', icon: 'mail', onClick: () => window.open(`mailto:${user.email}`) },
                              {
                                label: 'Reset two-step verification',
                                icon: 'shield',
                                hidden: currentRole !== 'super_admin' || isSelf || !user.twoFactorEnabled,
                                onClick: () => void resetUserTwoFactor(user),
                              },
                              {
                                label: 'Approve as trade buyer',
                                icon: 'checkCircle',
                                hidden: !isCustomer || buyerState === 'approved',
                                onClick: () => void approve(user),
                              },
                              {
                                label: buyerState === 'approved' ? 'Revoke price access' : 'Reject trade buyer',
                                icon: 'x',
                                hidden: !isCustomer || buyerState === 'rejected',
                                onClick: () => { setRejectNote(''); setRejecting(user); },
                              },
                              {
                                label: user.isActive ? 'Deactivate' : 'Activate',
                                icon: user.isActive ? 'lock' : 'checkCircle',
                                hidden: locked,
                                onClick: () => void toggleActive(user),
                              },
                              { label: 'Delete', icon: 'trash', variant: 'danger', hidden: locked, onClick: () => void handleDelete(user) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </TableContainer>
      )}

      <Modal
        open={Boolean(rejecting)}
        title={rejecting && buyerStatusOf(rejecting) === 'approved' ? 'Revoke price access?' : 'Reject this trade buyer?'}
        description={rejecting ? `${rejecting.companyName || rejecting.name} · ${rejecting.email}` : undefined}
        onClose={() => setRejecting(null)}
        role="alertdialog"
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button variant="danger" loading={reviewing} loadingText="Saving…" onClick={() => void reject()}>
              {rejecting && buyerStatusOf(rejecting) === 'approved' ? 'Revoke access' : 'Reject buyer'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary-text">
            They will no longer see prices or be able to check out, and they get an email in their language. They can still send quotation requests.
          </p>
          <FormField label="Note to the buyer" htmlFor="reject-note" hint="Optional. Included in the email, e.g. what is missing.">
            <FormTextarea id="reject-note" rows={4} maxLength={1000} value={rejectNote} onChange={(event) => setRejectNote(event.target.value)} />
          </FormField>
        </div>
      </Modal>

      <CustomerDrawer userId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}
