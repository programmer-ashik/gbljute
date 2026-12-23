import { Link } from 'react-router-dom';
import { useGetCustomerProfileQuery } from '@/services/api';
import { formatPrice } from '@/utils/product';
import {
  catalogImage,
  catalogName,
  cartValue,
} from '@/components/customers/customerDisplay';
import {
  Alert,
  Badge,
  EmptyState,
  Icon,
  LoadingRegion,
  PanelSection,
  Skeleton,
  SlideOver,
  StatusBadge,
  buttonClass,
} from '@/components/ui';

interface CustomerDrawerProps {
  userId: string | null;
  onClose: () => void;
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export function CustomerDrawer({ userId, onClose }: CustomerDrawerProps) {
  const { data, isLoading, isError } = useGetCustomerProfileQuery(userId ?? '', {
    skip: !userId,
  });
  const profile = data?.data;
  const user = profile?.user;

  return (
    <SlideOver
      open={Boolean(userId)}
      onClose={onClose}
      title={user?.name || 'Customer'}
      description={user?.email ?? 'Loading…'}
      actions={
        user?.email && (
          <a href={`mailto:${user.email}`} className={buttonClass('secondary', 'sm')}>
            <Icon name="mail" size={14} /> Email
          </a>
        )
      }
      meta={
        user && (
          <>
            <Badge tone={user.isActive ? 'success' : 'neutral'} dot>
              {user.isActive ? 'Active' : 'Inactive'}
            </Badge>
            <Badge className="capitalize">{user.role.replace('_', ' ')}</Badge>
            <Badge>{user.preferredLanguage.toUpperCase()}</Badge>
            {!user.marketingEmailsEnabled && <Badge tone="warning">No marketing emails</Badge>}
          </>
        )
      }
    >
      {isLoading && (
        <LoadingRegion label="Loading customer…">
          <div className="grid gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="surface-card space-y-2 p-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-12" />
              </div>
            ))}
          </div>
        </LoadingRegion>
      )}
      {isError && <Alert tone="danger" title="This customer could not be loaded" />}
      {profile && user && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Orders" value={String(profile.stats.orderCount)} />
            <Stat label="Spent" value={formatPrice(profile.stats.totalSpent)} />
            <Stat label="In cart" value={String(profile.stats.cartItems)} />
            <Stat label="Wishlist" value={String(profile.stats.wishlistItems)} />
          </div>

          <PanelSection title="Profile">
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Info label="Company" value={user.companyName || '—'} />
              <Info label="Country" value={user.country || '—'} />
              <Info label="VAT number" value={user.vatNumber || user.taxId || '—'} />
              <Info label="EORI number" value={user.eoriNumber || '—'} />
              <Info label="Phone" value={user.phone || '—'} />
              <Info
                label="Trade buyer"
                value={
                  user.role !== 'customer'
                    ? 'Staff'
                    : user.buyerStatus === 'pending'
                      ? 'Waiting for approval'
                      : user.buyerStatus === 'rejected'
                        ? `Rejected${user.buyerReviewNote ? ` · ${user.buyerReviewNote}` : ''}`
                        : 'Approved'
                }
              />
              <Info label="Currency" value={user.currency} />
              <Info label="Joined" value={dateFormat.format(new Date(user.createdAt))} />
            </dl>
          </PanelSection>

          <PanelSection title="Addresses">
            {user.addresses.length === 0 ? (
              <p className="text-sm text-muted-text">No saved addresses.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {user.addresses.map((address, index) => (
                  <li key={`${address.label}-${index}`} className="rounded-lg border border-border-default p-3 text-sm">
                    <p className="flex items-center gap-2 font-medium text-heading">
                      {address.label}
                      {address.isDefault && <Badge tone="brand">Default</Badge>}
                    </p>
                    <address className="mt-1 not-italic leading-relaxed text-secondary-text">
                      {address.fullName}
                      <br />
                      {address.street}, {address.postalCode} {address.city}, {address.country}
                      {address.phone && (
                        <>
                          <br />
                          {address.phone}
                        </>
                      )}
                    </address>
                  </li>
                ))}
              </ul>
            )}
          </PanelSection>

          <PanelSection
            title={`Orders (${profile.orders.length})`}
            action={
              <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
                All orders <Icon name="chevronRight" size={14} />
              </Link>
            }
          >
            {profile.orders.length === 0 ? (
              <p className="text-sm text-muted-text">No purchases yet.</p>
            ) : (
              <ul className="divide-y divide-border-default">
                {profile.orders.map((order) => (
                  <li key={order._id} className="flex items-center gap-3 py-2.5 text-sm first:pt-0">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-heading">#{order.orderNumber}</p>
                      <p className="text-xs text-muted-text">{dateFormat.format(new Date(order.createdAt))}</p>
                    </div>
                    <StatusBadge status={order.status} />
                    <StatusBadge status={order.paymentStatus} />
                    <p className="w-20 text-right font-medium tabular-nums text-heading">{formatPrice(order.total)}</p>
                  </li>
                ))}
              </ul>
            )}
          </PanelSection>

          <PanelSection
            title="Open cart"
            note={profile.cart?.isAbandoned ? <Badge tone="warning">Abandoned · follow up</Badge> : undefined}
          >
            {!profile.cart || profile.cart.items.length === 0 ? (
              <p className="text-sm text-muted-text">Cart is empty.</p>
            ) : (
              <>
                <ul className="divide-y divide-border-default">
                  {profile.cart.items.map((item) => (
                    <li key={item.variant.sku} className="flex items-center gap-3 py-2.5 text-sm first:pt-0">
                      <Thumb src={catalogImage(item.product)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-heading">{catalogName(item.product)}</p>
                        <p className="text-xs text-muted-text">
                          {item.variant.sku} · × {item.quantity}
                        </p>
                      </div>
                      <p className="tabular-nums">{formatPrice(item.price * item.quantity)}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 flex justify-between border-t border-border-default pt-3 text-sm">
                  <span className="text-secondary-text">Cart value</span>
                  <span className="font-semibold tabular-nums text-heading">{formatPrice(cartValue(profile.cart.items))}</span>
                </p>
              </>
            )}
          </PanelSection>

          <PanelSection title="Wishlist">
            {!profile.wishlist || profile.wishlist.products.length === 0 ? (
              <p className="text-sm text-muted-text">No saved products.</p>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {profile.wishlist.products.filter(Boolean).map((product, index) => (
                  <li key={typeof product === 'string' ? product : product._id ?? `wishlist-${index}`} className="flex items-center gap-3 text-sm">
                    <Thumb src={catalogImage(product)} />
                    <p className="truncate font-medium text-heading">{catalogName(product)}</p>
                  </li>
                ))}
              </ul>
            )}
          </PanelSection>

          <PanelSection title="Reviews">
            {profile.reviews.length === 0 ? (
              <EmptyState compact icon="star" title="No reviews yet" />
            ) : (
              <ul className="space-y-3">
                {profile.reviews.map((review) => (
                  <li key={review._id} className="rounded-lg bg-surface-foreground p-3 text-sm">
                    <p className="flex items-center justify-between gap-2 font-medium text-heading">
                      <span className="truncate">{catalogName(review.product)}</span>
                      <span className="shrink-0 text-jute-dark" aria-label={`${review.rating} out of 5`}>
                        {'★'.repeat(review.rating)}
                        <span className="text-border-strong">{'★'.repeat(Math.max(0, 5 - review.rating))}</span>
                      </span>
                    </p>
                    {review.comment && <p className="mt-1 text-secondary-text">{review.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </PanelSection>
        </>
      )}
    </SlideOver>
  );
}

function Thumb({ src }: { src?: string }) {
  return src ? (
    <img src={src} alt="" className="h-12 w-10 shrink-0 rounded-md border border-border-default object-cover" />
  ) : (
    <span className="flex h-12 w-10 shrink-0 items-center justify-center rounded-md bg-surface-foreground text-muted-text">
      <Icon name="image" size={14} />
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-card p-4">
      <p className="text-xs font-medium text-secondary-text">{label}</p>
      <p className="mt-1 font-display text-xl font-semibold tabular-nums text-heading">{value}</p>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-text">{label}</dt>
      <dd className="break-words text-heading">{value}</dd>
    </div>
  );
}
