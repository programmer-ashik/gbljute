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
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { Pagination } from '@/components/ui/Pagination';
import { FormInput } from '@/components/forms/FormInput';
import { CustomerDrawer } from '@/components/customers/CustomerDrawer';
import {
  catalogName,
  cartValue,
  personEmail,
  personId,
  personName,
} from '@/components/customers/customerDisplay';

const PAGE_SIZE = 8;

type CartTab = 'all' | 'active' | 'abandoned' | 'followup' | 'wishlists';

export function CartsPage() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState<CartTab>('followup');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);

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
  const [processAbandoned] = useProcessAbandonedCartsMutation();

  const stats = statsData?.data;
  const carts = cartsQuery.data?.data.data ?? [];
  const wishlists = wishlistsQuery.data?.data.data ?? [];
  const total = tab === 'wishlists' ? (wishlistsQuery.data?.data.total ?? 0) : (cartsQuery.data?.data.total ?? 0);
  const isLoading = tab === 'wishlists' ? wishlistsQuery.isLoading : cartsQuery.isLoading;
  const isError = tab === 'wishlists' ? wishlistsQuery.isError : cartsQuery.isError;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  const sendReminder = async (cart: Cart, reminder: 1 | 2) => {
    try {
      await remindCart({ id: cart._id, reminder }).unwrap();
      toast.success(`Follow-up ${reminder} sent to ${personName(cart.user)}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to send follow-up'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-page-title">Carts & wishlists</h2>
          <p className="text-page-subtitle">
            Track items customers added but did not check out, then send a follow-up. Wishlists show purchase intent.
          </p>
        </div>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            void processAbandoned({ hours: 6 })
              .unwrap()
              .then((result) => toast.success(`Processed ${result.data.processed} abandoned carts`))
              .catch((error) => toast.error(getErrorMessage(error, 'Failed to process carts')));
          }}
        >
          Process abandoned carts
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi title="Carts with items" value={stats?.withItems ?? 0} />
        <Kpi title="Needs follow-up" value={stats?.followup ?? 0} />
        <Kpi title="Abandoned" value={stats?.abandoned ?? 0} />
        <Kpi title="All carts" value={stats?.total ?? 0} />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'followup', label: 'Needs follow-up' },
            { id: 'abandoned', label: 'Abandoned' },
            { id: 'active', label: 'Active carts' },
            { id: 'all', label: 'All with items' },
            { id: 'wishlists', label: 'Wishlists' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            className={tab === item.id ? 'btn-primary' : 'btn-secondary'}
            onClick={() => {
              setTab(item.id);
              setPage(1);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <FormInput
        value={searchInput}
        onChange={(event) => setSearchInput(event.target.value)}
        placeholder="Search customer name, email, or phone"
        aria-label="Search carts"
      />

      {isLoading && <p className="text-slate-500">Loading...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Failed to load data.</div>
      )}

      {!isLoading && !isError && tab !== 'wishlists' && (
        <div className="surface-table">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 font-medium">Value</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Last activity</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {carts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No carts found
                    </td>
                  </tr>
                ) : (
                  carts.map((cart) => (
                    <tr key={cart._id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="font-medium text-slate-900 hover:underline"
                          onClick={() => setCustomerId(personId(cart.user))}
                        >
                          {personName(cart.user)}
                        </button>
                        <p className="text-xs text-slate-500">{personEmail(cart.user)}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {cart.items.length} · {cart.items.map((item) => catalogName(item.product)).slice(0, 2).join(', ')}
                      </td>
                      <td className="px-4 py-3 font-medium">{formatPrice(cartValue(cart.items))}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                            cart.isAbandoned ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {cart.isAbandoned ? 'Abandoned' : 'Active'}
                        </span>
                        <p className="mt-1 text-xs text-slate-500">
                          Reminders {cart.abandonedRemindersSent ?? 0}/2
                        </p>
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(cart.lastActivity).toLocaleString()}
                      </td>
                      <td className="px-4 py-3">
                        <ActionDropdown
                          items={[
                            { label: 'View customer', onClick: () => setCustomerId(personId(cart.user)) },
                            { label: 'Send 6h follow-up', onClick: () => void sendReminder(cart, 1) },
                            { label: 'Send 24h follow-up', onClick: () => void sendReminder(cart, 2) },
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

      {!isLoading && !isError && tab === 'wishlists' && (
        <div className="surface-table">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Saved products</th>
                  <th className="px-4 py-3 font-medium">Updated</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {wishlists.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                      No wishlists found
                    </td>
                  </tr>
                ) : (
                  wishlists.map((wishlist) => (
                    <tr key={wishlist._id} className="border-t border-slate-100">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{personName(wishlist.user)}</p>
                        <p className="text-xs text-slate-500">{personEmail(wishlist.user)}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {wishlist.products.length} ·{' '}
                        {wishlist.products.map((product) => catalogName(product)).slice(0, 3).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {new Date(wishlist.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          className="btn-secondary px-3 py-1.5"
                          onClick={() => setCustomerId(personId(wishlist.user))}
                        >
                          View customer
                        </button>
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
      <CustomerDrawer userId={customerId} onClose={() => setCustomerId(null)} />
    </div>
  );
}

function Kpi({ title, value }: { title: string; value: number }) {
  return (
    <div className="surface-card p-5">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
