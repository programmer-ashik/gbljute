import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetAdminCartsQuery,
  useGetAdminWishlistsQuery,
  useGetCartStatsQuery,
  useProcessAbandonedCartsMutation,
  useRemindCartMutation,
} from '@/services/api';
import type { Cart } from '@/types';
import { getErrorMessage } from '@/utils';
import { formatPrice } from '@/utils/product';
import {
  ActionDropdown,
  Alert,
  Badge,
  Button,
  EmptyState,
  Icon,
  IconButton,
  PageHeader,
  Pagination,
  TableContainer,
  TableSkeleton,
  useConfirm,
} from '@/components/ui';
import { StatCard } from '@/components/dashboard/StatCard';
import { FormInput } from '@/components/forms/FormInput';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';
import {
  catalogName,
  cartValue,
  personEmail,
  personId,
  personName,
} from '@/components/customers/customerDisplay';
import { EditOnly } from '@/components/auth/ReadOnly';

const PAGE_SIZE = 10;
const dateTime = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dateOnly = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

type CartTab = 'all' | 'active' | 'abandoned' | 'followup' | 'wishlists';

export function CartsPage() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<CartTab>('followup');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const confirm = useConfirm();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const { data: statsData } = useGetCartStatsQuery();
  const cartsQuery = useGetAdminCartsQuery(
    {
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      status: tab === 'wishlists' || tab === 'all' ? 'all' : tab,
    },
    { skip: tab === 'wishlists', refetchOnMountOrArgChange: true },
  );
  const wishlistsQuery = useGetAdminWishlistsQuery(
    { page, limit: PAGE_SIZE, search: search || undefined },
    { skip: tab !== 'wishlists', refetchOnMountOrArgChange: true },
  );
  const [remindCart] = useRemindCartMutation();
  const [processAbandoned, { isLoading: processing }] = useProcessAbandonedCartsMutation();

  const stats = statsData?.data;
  const carts = cartsQuery.data?.data.data ?? [];
  const wishlists = wishlistsQuery.data?.data.data ?? [];
  const total = tab === 'wishlists' ? (wishlistsQuery.data?.data.total ?? 0) : (cartsQuery.data?.data.total ?? 0);
  const isLoading = tab === 'wishlists' ? wishlistsQuery.isLoading : cartsQuery.isLoading;
  const isError = tab === 'wishlists' ? wishlistsQuery.isError : cartsQuery.isError;
  const isFetching = tab === 'wishlists' ? wishlistsQuery.isFetching : cartsQuery.isFetching;
  const refetch = tab === 'wishlists' ? wishlistsQuery.refetch : cartsQuery.refetch;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const sendReminder = async (cart: Cart, reminder: 1 | 2) => {
    const alreadySent = (cart.abandonedRemindersSent ?? 0) >= reminder;
    const ok = await confirm({
      title: `Send ${reminder === 1 ? 'first' : 'second'} follow-up to ${personName(cart.user)}?`,
      message: alreadySent
        ? 'This follow-up was already sent once. The customer will get it again.'
        : `An email about the ${cart.items.length} ${cart.items.length === 1 ? 'item' : 'items'} in their cart goes to ${personEmail(cart.user)}.`,
      confirmLabel: alreadySent ? 'Send again' : 'Send email',
    });
    if (!ok) return;
    try {
      await remindCart({ id: cart._id, reminder }).unwrap();
      toast.success(`Follow-up sent to ${personName(cart.user)}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to send follow-up'));
    }
  };

  const runProcess = async () => {
    const ok = await confirm({
      title: 'Email all abandoned carts?',
      message:
        'Every customer whose cart has had no activity for 6 hours or more gets a reminder email, and those carts are marked abandoned. Customers who opted out of marketing emails are skipped.',
      confirmLabel: 'Send reminders',
    });
    if (!ok) return;
    try {
      const result = await processAbandoned({ hours: 6 }).unwrap();
      toast.success(`${result.data.processed} ${result.data.processed === 1 ? 'cart' : 'carts'} processed`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to process carts'));
    }
  };

  const tabs = [
    { id: 'followup', label: 'Needs follow-up', count: stats?.followup },
    { id: 'abandoned', label: 'Abandoned', count: stats?.abandoned },
    { id: 'active', label: 'Active' },
    { id: 'all', label: 'All with items', count: stats?.withItems },
    { id: 'wishlists', label: 'Wishlists' },
  ] as const;

  const toolbar = (
    <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center">
      <div role="tablist" aria-label="Views" className="flex gap-1 overflow-x-auto">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(item.id);
                setPage(1);
              }}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                active ? 'bg-forest text-white' : 'text-secondary-text hover:bg-surface-foreground hover:text-heading'
              }`}
            >
              {item.label}
              {'count' in item && typeof item.count === 'number' && (
                <span className={`rounded-full px-1.5 text-xs tabular-nums ${active ? 'bg-white/20' : 'bg-surface-foreground'}`}>{item.count}</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="relative min-w-0 flex-1 lg:ml-auto lg:max-w-xs">
        <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
        <FormInput
          type="search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Customer name, email or phone"
          aria-label="Search carts"
          className="pl-9"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Carts & wishlists"
        description="Items customers added but did not order yet. Follow up by email; wishlists show what they are interested in."
        actions={
          <EditOnly>
          <Button icon="mail" loading={processing} loadingText="Sending…" onClick={() => void runProcess()}>
            Email abandoned carts
          </Button>
          </EditOnly>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="alertCircle" title="Needs follow-up" value={stats?.followup ?? '—'} />
        <StatCard icon="cart" title="Carts with items" value={stats?.withItems ?? '—'} />
        <StatCard icon="refresh" title="Abandoned" value={stats?.abandoned ?? '—'} />
        <StatCard icon="layers" title="All carts" value={stats?.total ?? '—'} />
      </div>

      {isLoading ? (
        <TableSkeleton columns={5} label="Loading…" />
      ) : isError ? (
        <Alert
          tone="danger"
          title="This list could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <TableContainer
          label={tab === 'wishlists' ? 'Wishlists' : 'Carts'}
          toolbar={toolbar}
          className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}
          footer={<Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel={tab === 'wishlists' ? 'wishlists' : 'carts'} />}
        >
          {tab !== 'wishlists' ? (
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Customer</th>
                  <th scope="col">Items</th>
                  <th scope="col" className="text-right">Value</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last activity</th>
                  <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {carts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="!p-0">
                      <EmptyState
                        compact
                        icon={tab === 'followup' ? 'checkCircle' : 'cart'}
                        title={search ? 'No carts match' : tab === 'followup' ? 'No carts need a follow-up' : 'No carts here'}
                      />
                    </td>
                  </tr>
                ) : (
                  carts.map((cart) => {
                    const sent = cart.abandonedRemindersSent ?? 0;
                    const names = cart.items.map((item) => catalogName(item.product));
                    return (
                      <tr key={cart._id}>
                        <td className="min-w-48">
                          <button type="button" className="font-medium text-heading hover:underline" onClick={() => setCustomerId(personId(cart.user))}>
                            {personName(cart.user)}
                          </button>
                          <p className="text-xs text-muted-text">{personEmail(cart.user)}</p>
                        </td>
                        <td className="max-w-72">
                          <p className="font-medium text-heading">
                            {cart.items.length} {cart.items.length === 1 ? 'item' : 'items'}
                          </p>
                          <p className="truncate text-xs text-muted-text" title={names.join(', ')}>
                            {names.slice(0, 2).join(', ')}
                            {names.length > 2 ? ` +${names.length - 2}` : ''}
                          </p>
                        </td>
                        <td className="whitespace-nowrap text-right font-medium tabular-nums text-heading">{formatPrice(cartValue(cart.items))}</td>
                        <td>
                          <Badge tone={cart.isAbandoned ? 'warning' : 'success'} dot>
                            {cart.isAbandoned ? 'Abandoned' : 'Active'}
                          </Badge>
                          <p className="mt-1 text-xs text-muted-text">{sent === 0 ? 'No follow-up yet' : `${sent} of 2 follow-ups sent`}</p>
                        </td>
                        <td className="whitespace-nowrap text-secondary-text">
                          <time dateTime={cart.lastActivity}>{dateTime.format(new Date(cart.lastActivity))}</time>
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-0.5">
                            <IconButton icon="user" size="sm" label={`Open ${personName(cart.user)}`} onClick={() => setCustomerId(personId(cart.user))} />
                            <ActionDropdown
                              iconOnly
                              label={`Follow up with ${personName(cart.user)}`}
                              items={[
                                { label: 'View customer', icon: 'user', onClick: () => setCustomerId(personId(cart.user)) },
                                {
                                  label: sent >= 1 ? 'First follow-up (sent)' : 'Send first follow-up',
                                  icon: 'mail',
                                  onClick: () => void sendReminder(cart, 1),
                                },
                                {
                                  label: sent >= 2 ? 'Second follow-up (sent)' : 'Send second follow-up',
                                  icon: 'mail',
                                  onClick: () => void sendReminder(cart, 2),
                                },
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
          ) : (
            <table className="table-base">
              <thead>
                <tr>
                  <th scope="col">Customer</th>
                  <th scope="col">Saved products</th>
                  <th scope="col">Updated</th>
                  <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {wishlists.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="!p-0">
                      <EmptyState compact icon="star" title={search ? 'No wishlists match' : 'No wishlists yet'} />
                    </td>
                  </tr>
                ) : (
                  wishlists.map((wishlist) => {
                    const names = wishlist.products.map((product) => catalogName(product));
                    return (
                      <tr key={wishlist._id}>
                        <td className="min-w-48">
                          <button type="button" className="font-medium text-heading hover:underline" onClick={() => setCustomerId(personId(wishlist.user))}>
                            {personName(wishlist.user)}
                          </button>
                          <p className="text-xs text-muted-text">{personEmail(wishlist.user)}</p>
                        </td>
                        <td className="max-w-80">
                          <p className="font-medium text-heading">
                            {wishlist.products.length} {wishlist.products.length === 1 ? 'product' : 'products'}
                          </p>
                          <p className="truncate text-xs text-muted-text" title={names.join(', ')}>
                            {names.slice(0, 3).join(', ')}
                            {names.length > 3 ? ` +${names.length - 3}` : ''}
                          </p>
                        </td>
                        <td className="whitespace-nowrap text-secondary-text">{dateOnly.format(new Date(wishlist.updatedAt))}</td>
                        <td className="text-right">
                          <IconButton icon="user" size="sm" label={`Open ${personName(wishlist.user)}`} onClick={() => setCustomerId(personId(wishlist.user))} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </TableContainer>
      )}

      <CustomerDrawer userId={customerId} onClose={() => setCustomerId(null)} />
    </div>
  );
}
