import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useGetCustomerProfileQuery } from '@/services/api';
import { formatPrice } from '@/utils/product';
import {
  catalogImage,
  catalogName,
  cartValue,
} from '@/components/customers/customerDisplay';

interface CustomerDrawerProps {
  userId: string | null;
  onClose: () => void;
}

export function CustomerDrawer({ userId, onClose }: CustomerDrawerProps) {
  const { data, isLoading, isError } = useGetCustomerProfileQuery(userId ?? '', {
    skip: !userId,
  });
  const profile = data?.data;

  useEffect(() => {
    if (!userId) return;
    const { overflow, paddingRight } = document.body.style;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [userId, onClose]);

  if (!userId) return null;

  const user = profile?.user;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close drawer" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-page-title text-xl">{user?.name ?? 'Customer'}</h2>
            <p className="text-page-subtitle">{user?.email ?? 'Loading profile'}</p>
          </div>
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="space-y-6 p-6">
          {isLoading && <p className="text-secondaryText">Loading customer...</p>}
          {isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
              Failed to load customer.
            </div>
          )}
          {profile && user && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Stat label="Orders" value={String(profile.stats.orderCount)} />
                <Stat label="Spent" value={formatPrice(profile.stats.totalSpent)} />
                <Stat label="Cart items" value={String(profile.stats.cartItems)} />
                <Stat label="Wishlist" value={String(profile.stats.wishlistItems)} />
              </div>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Profile</h3>
                <dl className="grid gap-2 text-sm md:grid-cols-2">
                  <Info label="Phone" value={user.phone || '—'} />
                  <Info label="Role" value={user.role.replace('_', ' ')} />
                  <Info label="Status" value={user.isActive ? 'Active' : 'Inactive'} />
                  <Info label="Language" value={user.preferredLanguage.toUpperCase()} />
                  <Info label="Currency" value={user.currency} />
                  <Info label="Marketing" value={user.marketingEmailsEnabled ? 'Enabled' : 'Opted out'} />
                  <Info label="Joined" value={new Date(user.createdAt).toLocaleString()} />
                  <Info label="Tax ID" value={user.taxId || '—'} />
                </dl>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Addresses</h3>
                {user.addresses.length === 0 ? (
                  <p className="text-sm text-slate-500">No saved addresses.</p>
                ) : (
                  <ul className="grid gap-3 md:grid-cols-2">
                    {user.addresses.map((address, index) => (
                      <li key={`${address.label}-${index}`} className="rounded-lg bg-slate-50 p-3 text-sm">
                        <p className="font-medium text-slate-900">
                          {address.label}
                          {address.isDefault ? ' · Default' : ''}
                        </p>
                        <p>{address.fullName}</p>
                        <p className="text-slate-500">
                          {address.street}, {address.city} {address.postalCode}, {address.country}
                        </p>
                        <p className="text-slate-500">{address.phone}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Orders</h3>
                {profile.orders.length === 0 ? (
                  <p className="text-sm text-slate-500">No purchases yet.</p>
                ) : (
                  <ul className="space-y-2 text-sm">
                    {profile.orders.map((order) => (
                      <li key={order._id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
                        <div>
                          <p className="font-medium text-slate-900">{order.orderNumber}</p>
                          <p className="text-xs text-slate-500">
                            {order.status} · {order.paymentStatus} · {new Date(order.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <p className="font-medium">{formatPrice(order.total)}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <Link to="/orders" className="btn-secondary mt-3 inline-flex">
                  Open orders
                </Link>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Open cart</h3>
                {!profile.cart || profile.cart.items.length === 0 ? (
                  <p className="text-sm text-slate-500">Cart is empty.</p>
                ) : (
                  <>
                    <ul className="space-y-2">
                      {profile.cart.items.map((item) => (
                        <li key={item.variant.sku} className="flex items-center gap-3 text-sm">
                          {catalogImage(item.product) ? (
                            <img
                              src={catalogImage(item.product)}
                              alt={catalogName(item.product)}
                              className="h-10 w-10 rounded object-cover"
                            />
                          ) : (
                            <div className="h-10 w-10 rounded bg-slate-100" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{catalogName(item.product)}</p>
                            <p className="text-xs text-slate-500">
                              {item.variant.sku} · x{item.quantity}
                            </p>
                          </div>
                          <p>{formatPrice(item.price * item.quantity)}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-sm font-semibold">
                      Cart total {formatPrice(cartValue(profile.cart.items))}
                    </p>
                    {profile.cart.isAbandoned && (
                      <p className="mt-1 text-xs font-medium text-amber-700">Marked abandoned for follow-up</p>
                    )}
                  </>
                )}
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Wishlist</h3>
                {!profile.wishlist || profile.wishlist.products.length === 0 ? (
                  <p className="text-sm text-slate-500">No saved products.</p>
                ) : (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {profile.wishlist.products.filter(Boolean).map((product, index) => (
                      <li key={typeof product === 'string' ? product : product._id ?? `wishlist-${index}`} className="flex items-center gap-3 text-sm">
                        {catalogImage(product) ? (
                          <img src={catalogImage(product)} alt={catalogName(product)} className="h-10 w-10 rounded object-cover" />
                        ) : (
                          <div className="h-10 w-10 rounded bg-slate-100" />
                        )}
                        <p className="truncate font-medium">{catalogName(product)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Reviews</h3>
                {profile.reviews.length === 0 ? (
                  <p className="text-sm text-slate-500">No reviews yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {profile.reviews.map((review) => (
                      <li key={review._id} className="rounded-lg bg-slate-50 p-3 text-sm">
                        <p className="font-medium">
                          {catalogName(review.product)} · {review.rating}/5
                        </p>
                        {review.comment && <p className="mt-1 text-slate-600">{review.comment}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card p-4">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="capitalize text-slate-800">{value}</dd>
    </div>
  );
}
