import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetCartStatsQuery,
  useGetDashboardQuery,
  useGetOrderStatsQuery,
  useGetQuotationsQuery,
} from '@/services/api';
import { useGetBestSellingProductsQuery } from '@/services/api/endpoints/productsApi';
import { useAppSelector } from '@/store';
import { usePermissions } from '@/hooks/usePermissions';
import { StatCard } from '@/components/dashboard/StatCard';
import { customerName } from '@/components/orders/orderDisplay';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Icon,
  PageHeader,
  Skeleton,
  StatSkeleton,
  StatusBadge,
  buttonClass,
  type IconName,
} from '@/components/ui';
import type { Quotation } from '@/types';

/*
 * Dashboard home. Every number here comes straight from the API.
 * Nothing is estimated or interpolated: if a figure is not available,
 * the card says so instead of showing a guess.
 */

const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const euroCents = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
};

interface BestSellerProduct {
  _id: string;
  name: string;
  localizedName?: string;
  translations?: { en?: { name?: string } };
  salesCount?: number;
}

const bestSellerName = (product: BestSellerProduct) =>
  product.localizedName || product.translations?.en?.name || product.name || 'Untitled product';

const quotationClient = (quotation: Quotation) =>
  quotation.client?.company || quotation.client?.name || quotation.client?.email || 'Unknown client';

export function DashboardHomePage() {
  const user = useAppSelector((state) => state.auth.user);
  const firstName = user?.name?.trim().split(/\s+/)[0];

  const dashboard = useGetDashboardQuery();
  // Only load what this role may see (the server refuses the rest).
  const { can } = usePermissions();
  const orderStats = useGetOrderStatsQuery(undefined, { skip: !can('orders') });
  const cartStats = useGetCartStatsQuery(undefined, { skip: !can('orders') });
  const pendingQuotes = useGetQuotationsQuery({ page: 1, limit: 1, status: 'pending' }, { skip: !can('quotations') });
  const latestQuotes = useGetQuotationsQuery({ page: 1, limit: 5 }, { skip: !can('quotations') });
  const bestSellers = useGetBestSellingProductsQuery({ limit: 6 });

  const stats = dashboard.data?.data;
  const orders = orderStats.data?.data;
  const carts = cartStats.data?.data;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={longDate.format(new Date())}
        title={`${greeting()}${firstName ? `, ${firstName}` : ''}`}
        description="What needs your attention, and how the business is doing."
        actions={
          <>
            {can('products', 'edit') && (
              <Link to="/products/new" className={buttonClass('secondary')}>
                <Icon name="plus" size={16} /> Add product
              </Link>
            )}
            {can('quotations') && (
              <Link to="/quotations" className={buttonClass('primary')}>
                <Icon name="clipboard" size={16} /> Quotations
              </Link>
            )}
          </>
        }
      />

      {user && !user.twoFactorEnabled && (
        <Alert
          tone="warning"
          title="Turn on two-step verification"
          action={
            <Link to="/settings#profile" className={buttonClass('secondary', 'sm')}>
              Set it up
            </Link>
          }
        >
          Your account can change prices, buyers and the website. A code from your phone keeps it safe if your password leaks.
        </Alert>
      )}

      {/* ── Needs attention ─────────────────────────────────────────────── */}
      <section aria-labelledby="attention-heading" className="space-y-4">
        <SectionHeading id="attention-heading" title="Needs attention" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {can('quotations') && <TaskCard
            icon="clipboard"
            label="New quotation requests"
            help="Waiting for your price"
            count={pendingQuotes.data?.data.total}
            loading={pendingQuotes.isLoading}
            failed={pendingQuotes.isError}
            to="/quotations?status=pending"
          />}
          {can('orders') && (<>
          <TaskCard
            icon="truck"
            label="Orders to fulfil"
            help="Paid or processing, not yet shipped"
            count={orders?.pendingFulfillment}
            loading={orderStats.isLoading}
            failed={orderStats.isError}
            to="/orders"
          />
          <TaskCard
            icon="euro"
            label="Awaiting payment"
            help="Orders with payment still open"
            count={orders?.awaitingPayment}
            loading={orderStats.isLoading}
            failed={orderStats.isError}
            to="/orders"
          />
          <TaskCard
            icon="cart"
            label="Carts to follow up"
            help="Abandoned carts with items"
            count={carts?.followup}
            loading={cartStats.isLoading}
            failed={cartStats.isError}
            to="/carts"
          />
          </>)}
        </div>

        {orders && (orders.overdue > 0 || orders.returnsRequested > 0) && (
          <Alert
            tone="warning"
            title={[
              orders.overdue > 0 ? `${orders.overdue} ${orders.overdue === 1 ? 'order is' : 'orders are'} overdue` : null,
              orders.returnsRequested > 0
                ? `${orders.returnsRequested} ${orders.returnsRequested === 1 ? 'return' : 'returns'} requested`
                : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            action={
              <Link to="/orders" className={buttonClass('secondary', 'sm')}>
                Open orders
              </Link>
            }
          >
            Check these first so buyers are not kept waiting.
          </Alert>
        )}
      </section>

      {/* ── Key figures ─────────────────────────────────────────────────── */}
      <section aria-labelledby="figures-heading" className="space-y-4">
        <SectionHeading id="figures-heading" title="Key figures" />
        {dashboard.isLoading ? (
          <StatSkeleton />
        ) : dashboard.isError || !stats ? (
          <Alert
            tone="danger"
            title="Figures could not be loaded"
            action={
              <Button variant="secondary" size="sm" icon="refresh" onClick={() => void dashboard.refetch()}>
                Try again
              </Button>
            }
          >
            Check that the backend is running, then try again.
          </Alert>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard icon="euro" title="Paid revenue" value={euro.format(stats.revenue)} subtitle="All time, paid orders only" />
            <StatCard icon="truck" title="Orders" value={stats.orders.toLocaleString('en-GB')} subtitle={`${stats.pendingOrders} pending`} />
            <StatCard icon="package" title="Active products" value={stats.products.toLocaleString('en-GB')} subtitle="Visible in the catalogue" />
            <StatCard icon="users" title="Registered accounts" value={stats.users.toLocaleString('en-GB')} subtitle={`${stats.reviews} product reviews`} />
          </div>
        )}
      </section>

      {/* ── Latest activity ─────────────────────────────────────────────── */}
      <div className="grid gap-6 xl:grid-cols-2">
        {can('quotations') && (<Card flush>
          <CardHeader
            title="Latest quotation requests"
            headingLevel={2}
            actions={<ViewAll to="/quotations" label="quotations" />}
          />
          {latestQuotes.isLoading ? (
            <ListSkeleton />
          ) : latestQuotes.isError ? (
            <InlineError onRetry={() => void latestQuotes.refetch()} />
          ) : (latestQuotes.data?.data.data ?? []).length === 0 ? (
            <EmptyState compact icon="clipboard" title="No quotation requests yet" description="New RFQs from buyers will appear here." />
          ) : (
            <ul className="divide-y divide-border-default">
              {(latestQuotes.data?.data.data ?? []).map((quotation) => (
                <ActivityRow
                  key={quotation._id}
                  to={`/quotations?search=${encodeURIComponent(quotation.quotationNumber)}`}
                  primary={quotationClient(quotation)}
                  secondary={`${quotation.quotationNumber} · ${quotation.items.length} ${quotation.items.length === 1 ? 'item' : 'items'}`}
                  amount={quotation.total ? euroCents.format(quotation.total) : '—'}
                  status={quotation.status}
                  date={quotation.createdAt}
                />
              ))}
            </ul>
          )}
        </Card>)}

        <Card flush>
          <CardHeader title="Recent orders" headingLevel={2} actions={<ViewAll to="/orders" label="orders" />} />
          {dashboard.isLoading ? (
            <ListSkeleton />
          ) : dashboard.isError ? (
            <InlineError onRetry={() => void dashboard.refetch()} />
          ) : (stats?.recentOrders ?? []).length === 0 ? (
            <EmptyState compact icon="truck" title="No orders yet" description="Orders appear here as soon as they are placed." />
          ) : (
            <ul className="divide-y divide-border-default">
              {(stats?.recentOrders ?? []).slice(0, 5).map((order) => (
                <ActivityRow
                  key={order._id}
                  to="/orders"
                  primary={customerName(order) || 'Guest'}
                  secondary={`#${order.orderNumber} · payment ${order.paymentStatus}`}
                  amount={euroCents.format(order.total)}
                  status={order.status}
                  date={order.createdAt}
                />
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* ── Best sellers ────────────────────────────────────────────────── */}
      <Card flush>
        <CardHeader
          title="Best-selling products"
          description="Ranked by units sold, all time"
          headingLevel={2}
          actions={<ViewAll to="/products" label="products" />}
        />
        <BestSellers
          products={(bestSellers.data?.data.data ?? []) as BestSellerProduct[]}
          loading={bestSellers.isLoading}
          failed={bestSellers.isError}
          onRetry={() => void bestSellers.refetch()}
        />
      </Card>
    </div>
  );
}

/* ─── Pieces ──────────────────────────────────────────────────────────── */

function SectionHeading({ id, title }: { id: string; title: string }) {
  return (
    <h2 id={id} className="text-eyebrow">
      {title}
    </h2>
  );
}

function TaskCard({
  icon,
  label,
  help,
  count,
  loading,
  failed,
  to,
}: {
  icon: IconName;
  label: string;
  help: string;
  count: number | undefined;
  loading: boolean;
  failed: boolean;
  to: string;
}) {
  const hasWork = typeof count === 'number' && count > 0;
  return (
    <Link
      to={to}
      className={`group surface-card relative flex flex-col gap-4 p-5 transition-colors hover:border-border-strong ${hasWork ? 'border-l-[3px] border-l-jute' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-lg ${hasWork ? 'bg-[var(--accent-secondary-muted)] text-jute-dark' : 'bg-surface-foreground text-secondary-text'}`}
        >
          <Icon name={icon} size={18} />
        </span>
        <Icon name="chevronRight" size={18} className="text-muted-text transition-transform group-hover:translate-x-0.5 group-hover:text-heading" />
      </div>
      <div>
        {loading ? (
          <Skeleton className="mb-1 h-8 w-12" />
        ) : (
          <p className="font-display text-3xl font-semibold tabular-nums text-heading">
            {failed || count === undefined ? '—' : count.toLocaleString('en-GB')}
          </p>
        )}
        <p className="mt-1 text-sm font-medium text-heading">{label}</p>
        <p className="text-xs text-secondary-text">
          {failed ? 'Could not load this figure' : !loading && count === 0 ? 'All clear' : help}
        </p>
      </div>
    </Link>
  );
}

function ActivityRow({
  to,
  primary,
  secondary,
  amount,
  status,
  date,
}: {
  to: string;
  primary: ReactNode;
  secondary: ReactNode;
  amount: string;
  status: string;
  date: string;
}) {
  return (
    <li>
      <Link to={to} className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-muted">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-heading">{primary}</p>
          <p className="truncate text-xs text-secondary-text">{secondary}</p>
        </div>
        <div className="hidden sm:block">
          <StatusBadge status={status} />
        </div>
        <div className="w-24 shrink-0 text-right">
          <p className="text-sm font-medium tabular-nums text-heading">{amount}</p>
          <p className="text-xs text-muted-text">
            <time dateTime={date}>{shortDate.format(new Date(date))}</time>
          </p>
        </div>
      </Link>
    </li>
  );
}

function ViewAll({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
      View all<span className="sr-only"> {label}</span>
      <Icon name="chevronRight" size={14} />
    </Link>
  );
}

function ListSkeleton() {
  return (
    <div role="status" aria-busy="true" className="divide-y divide-border-default">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

function InlineError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="p-5">
      <Alert
        tone="danger"
        title="This list could not be loaded"
        action={
          <Button variant="secondary" size="sm" icon="refresh" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

function BestSellers({
  products,
  loading,
  failed,
  onRetry,
}: {
  products: BestSellerProduct[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}) {
  if (loading) return <ListSkeleton />;
  if (failed) return <InlineError onRetry={onRetry} />;

  const ranked = products.filter((product) => (product.salesCount ?? 0) > 0);
  if (ranked.length === 0) {
    return <EmptyState compact icon="trendingUp" title="No sales recorded yet" description="Products appear here once they have sold." />;
  }

  const max = Math.max(...ranked.map((product) => product.salesCount ?? 0));
  return (
    <ol className="space-y-3 px-5 py-4">
      {ranked.map((product, index) => {
        const sold = product.salesCount ?? 0;
        return (
          <li key={product._id} className="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
            <span className="text-sm font-medium tabular-nums text-muted-text">{index + 1}</span>
            <Link to={`/products/${product._id}`} className="truncate text-sm font-medium text-heading hover:underline">
              {bestSellerName(product)}
            </Link>
            <span className="text-sm tabular-nums text-secondary-text">{sold.toLocaleString('en-GB')} sold</span>
            <span aria-hidden="true" className="col-start-2 col-end-4 h-1.5 overflow-hidden rounded-full bg-surface-foreground">
              <span className="block h-full rounded-full bg-sage-dark" style={{ width: `${Math.max(4, (sold / max) * 100)}%` }} />
            </span>
          </li>
        );
      })}
    </ol>
  );
}
