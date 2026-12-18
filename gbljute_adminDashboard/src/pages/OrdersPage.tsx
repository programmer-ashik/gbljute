import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useGetAdminOrdersQuery,
  useGetOrderStatsQuery,
  useNotifyCustomerMutation,
  useUpdateOrderStatusMutation,
} from '@/services/api';
import type { AdminOrdersQueryParams, Order, OrderPreset, OrderStatus, PaymentMethod, PaymentStatus } from '@/types';
import { getErrorMessage } from '@/utils';
import { formatPrice } from '@/utils/product';
import {
  ActionDropdown,
  Alert,
  AnimatedSelect,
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
  type BadgeTone,
} from '@/components/ui';
import { StatCard } from '@/components/dashboard/StatCard';
import { FormInput } from '@/components/forms/FormInput';
import { OrderDrawer } from '@/components/orders/OrderDrawer';
import {
  CARRIERS,
  customerEmail,
  customerName,
  downloadBlob,
  escapeHtml,
  fulfillmentLabel,
  invoiceHtml,
  isOverdue,
  ORDER_STATUSES,
  ordersToCsv,
  packingSlipHtml,
  PAGE_SIZE,
  paymentLabel,
  paymentMethodLabel,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  printDocuments,
  shippingLabelHtml,
} from '@/components/orders/orderDisplay';

const PRESETS: Array<{ id: '' | OrderPreset; label: string }> = [
  { id: '', label: 'All orders' },
  { id: 'today_unfulfilled', label: "Today's unfulfilled" },
  { id: 'high_value', label: 'High value' },
  { id: 'pending_refunds', label: 'Pending refunds' },
  { id: 'overdue', label: 'Overdue' },
];

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const paymentTone = (status: PaymentStatus): BadgeTone =>
  status === 'paid' ? 'success' : status === 'failed' ? 'danger' : status === 'refunded' ? 'neutral' : 'warning';

const fulfillmentTone = (order: Order): BadgeTone => {
  if (order.status === 'cancelled') return 'neutral';
  if (order.status === 'delivered') return 'success';
  if (order.status === 'shipped') return 'info';
  if (order.partiallyFulfilled || order.status === 'processing') return 'brand';
  return 'warning';
};

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [preset, setPreset] = useState<'' | OrderPreset>('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [carrier, setCarrier] = useState('');
  const [country, setCountry] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [trackingOrderId, setTrackingOrderId] = useState<string | null>(null);
  const [moreFilters, setMoreFilters] = useState(false);
  const confirm = useConfirm();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query: AdminOrdersQueryParams = {
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    preset: preset || undefined,
    status: (status || undefined) as OrderStatus | undefined,
    paymentStatus: (paymentStatus || undefined) as PaymentStatus | undefined,
    paymentMethod: (paymentMethod || undefined) as PaymentMethod | undefined,
    carrier: carrier || undefined,
    country: country.trim() || undefined,
    from: from || undefined,
    to: to || undefined,
  };

  const { data, isLoading, isFetching, isError, refetch } = useGetAdminOrdersQuery(query, {
    refetchOnMountOrArgChange: true,
  });
  const { data: statsData } = useGetOrderStatsQuery();
  const [updateStatus] = useUpdateOrderStatusMutation();
  const [notifyCustomer] = useNotifyCustomerMutation();

  const orders = useMemo(() => data?.data.data ?? [], [data]);
  const total = data?.data.total ?? 0;
  const stats = statsData?.data;

  useEffect(() => {
    const totalPages = Math.ceil(total / PAGE_SIZE) || 1;
    if (page > totalPages) setPage(totalPages);
  }, [page, total]);

  useEffect(() => {
    setSelected((current) => current.filter((id) => orders.some((order) => order._id === id)));
  }, [orders]);

  const selectedOrders = useMemo(
    () => orders.filter((order) => selected.includes(order._id)),
    [orders, selected],
  );
  const allSelected = orders.length > 0 && selected.length === orders.length;

  const toggleAll = () => {
    setSelected(allSelected ? [] : orders.map((order) => order._id));
  };

  const toggleOne = (id: string) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  };

  const bulkStatus = async (nextStatus: OrderStatus) => {
    const count = selected.length;
    const ok = await confirm({
      title: `Mark ${count} ${count === 1 ? 'order' : 'orders'} as ${nextStatus}?`,
      message: 'The status changes immediately. Customers are only emailed if you send a notification.',
      confirmLabel: `Mark as ${nextStatus}`,
      danger: nextStatus === 'cancelled',
    });
    if (!ok) return;
    const results = await Promise.allSettled(
      selected.map((id) => updateStatus({ id, body: { status: nextStatus } }).unwrap()),
    );
    const failed = results.filter((result) => result.status === 'rejected');
    if (failed.length === 0) {
      toast.success(`${count} ${count === 1 ? 'order' : 'orders'} marked as ${nextStatus}`);
      setSelected([]);
    } else {
      const first = failed[0] as PromiseRejectedResult;
      toast.error(
        `${count - failed.length} updated, ${failed.length} failed: ${getErrorMessage(first.reason, 'status update failed')}`,
      );
    }
  };

  const exportSelected = (format: 'csv' | 'xlsx') => {
    const rows = selectedOrders.length > 0 ? selectedOrders : orders;
    if (rows.length === 0) {
      toast.error('No orders to export');
      return;
    }
    const csv = ordersToCsv(rows);
    if (format === 'csv') {
      downloadBlob('orders.csv', csv, 'text/csv;charset=utf-8;');
    } else {
      const header =
        '<tr><th>Order</th><th>Date</th><th>Customer</th><th>Email</th><th>Status</th><th>Payment</th><th>Total</th></tr>';
      const body = rows
        .map(
          (order) =>
            `<tr><td>${escapeHtml(order.orderNumber)}</td><td>${new Date(order.createdAt).toISOString()}</td><td>${escapeHtml(customerName(order))}</td><td>${escapeHtml(customerEmail(order))}</td><td>${escapeHtml(order.status)}</td><td>${escapeHtml(order.paymentStatus)}</td><td>${order.total.toFixed(2)}</td></tr>`,
        )
        .join('');
      downloadBlob(
        'orders.xls',
        `<html><head><meta charset="utf-8"></head><body><table>${header}${body}</table></body></html>`,
        'application/vnd.ms-excel',
      );
    }
    toast.success(`Exported ${rows.length} orders`);
  };

  const printSelected = (kind: 'invoice' | 'packing' | 'label') => {
    const rows = selectedOrders.length > 0 ? selectedOrders : [];
    if (rows.length === 0) {
      toast.error('Select orders first');
      return;
    }
    const html = rows
      .map((order) => {
        if (kind === 'invoice') return invoiceHtml(order);
        if (kind === 'packing') return packingSlipHtml(order);
        return shippingLabelHtml(order);
      })
      .join('');
    if (!printDocuments(`Orders ${kind}`, html)) toast.error('Allow pop-ups for this site to print.');
  };

  const filtersActive = Boolean(search || preset || status || paymentStatus || paymentMethod || carrier || country || from || to);
  const extraFilters = [paymentMethod, carrier, country, from, to].filter(Boolean).length;
  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setPreset('');
    setStatus('');
    setPaymentStatus('');
    setPaymentMethod('');
    setCarrier('');
    setCountry('');
    setFrom('');
    setTo('');
    setPage(1);
  };
  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const toolbar =
    selected.length > 0 ? (
      <div className="flex w-full flex-wrap items-center gap-2" role="region" aria-label="Bulk actions">
        <p className="mr-2 text-sm font-medium text-heading">{selected.length} selected</p>
        <ActionDropdown
          label="Change status"
          items={ORDER_STATUSES.map((item) => ({
            label: `Mark as ${item}`,
            variant: item === 'cancelled' ? ('danger' as const) : undefined,
            onClick: () => void bulkStatus(item),
          }))}
        />
        <ActionDropdown
          label="Print"
          items={[
            { label: 'Invoices', icon: 'fileText', onClick: () => printSelected('invoice') },
            { label: 'Packing slips', icon: 'clipboard', onClick: () => printSelected('packing') },
            { label: 'Shipping labels', icon: 'tag', onClick: () => printSelected('label') },
          ]}
        />
        <ActionDropdown
          label="Export"
          items={[
            { label: 'CSV file', icon: 'download', onClick: () => exportSelected('csv') },
            { label: 'Excel file (.xls)', icon: 'download', onClick: () => exportSelected('xlsx') },
          ]}
        />
        <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setSelected([])}>
          Clear selection
        </Button>
      </div>
    ) : (
      <div className="w-full space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div role="radiogroup" aria-label="Quick views" className="flex gap-1 overflow-x-auto">
            {PRESETS.map((item) => {
              const active = preset === item.id;
              return (
                <button
                  key={item.id || 'all'}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setPreset(item.id);
                    setPage(1);
                  }}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    active ? 'bg-forest text-white' : 'text-secondary-text hover:bg-surface-foreground hover:text-heading'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <div className="relative min-w-0 flex-1 lg:ml-auto lg:max-w-sm">
            <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-text" />
            <FormInput
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Order, customer, email, SKU or tracking"
              aria-label="Search orders"
              className="pl-9"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-52">
            <AnimatedSelect
              aria-label="Fulfilment status"
              value={status}
              onChange={resetPage(setStatus)}
              options={[
                { value: '', label: 'Any fulfilment status' },
                ...ORDER_STATUSES.map((item) => ({ value: item, label: capitalize(item) })),
              ]}
            />
          </div>
          <div className="w-full sm:w-52">
            <AnimatedSelect
              aria-label="Payment status"
              value={paymentStatus}
              onChange={resetPage(setPaymentStatus)}
              options={[
                { value: '', label: 'Any payment status' },
                ...PAYMENT_STATUSES.map((item) => ({ value: item, label: paymentLabel(item) })),
              ]}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            icon="filter"
            aria-expanded={moreFilters}
            aria-controls="order-more-filters"
            onClick={() => setMoreFilters((value) => !value)}
          >
            More filters{extraFilters > 0 ? ` (${extraFilters})` : ''}
          </Button>
          {filtersActive && (
            <Button variant="ghost" size="sm" icon="x" onClick={clearFilters}>
              Clear all
            </Button>
          )}
        </div>
        {moreFilters && (
          <div id="order-more-filters" className="grid gap-3 rounded-lg bg-surface-foreground p-3 sm:grid-cols-2 xl:grid-cols-5">
            <AnimatedSelect
              aria-label="Payment method"
              value={paymentMethod}
              onChange={resetPage(setPaymentMethod)}
              options={[
                { value: '', label: 'Any payment method' },
                ...PAYMENT_METHODS.map((item) => ({ value: item, label: paymentMethodLabel(item) })),
              ]}
            />
            <AnimatedSelect
              aria-label="Carrier"
              value={carrier}
              onChange={resetPage(setCarrier)}
              options={[{ value: '', label: 'Any carrier' }, ...CARRIERS.map((item) => ({ value: item, label: item }))]}
            />
            <FormInput
              placeholder="Destination country"
              aria-label="Destination country"
              value={country}
              onChange={(event) => resetPage(setCountry)(event.target.value)}
            />
            <FormInput type="date" aria-label="Placed from" value={from} onChange={(event) => resetPage(setFrom)(event.target.value)} />
            <FormInput type="date" aria-label="Placed until" value={to} onChange={(event) => resetPage(setTo)(event.target.value)} />
          </div>
        )}
      </div>
    );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Orders"
        description="Search, fulfil and refund orders. Orders open longer than 48 hours are marked overdue."
        actions={
          <Button variant="secondary" icon="download" onClick={() => exportSelected('csv')} disabled={orders.length === 0}>
            Export this page
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="truck" title="All orders" value={stats?.total ?? '—'} />
        <StatCard icon="package" title="To fulfil" value={stats?.pendingFulfillment ?? '—'} />
        <StatCard icon="euro" title="Awaiting payment" value={stats?.awaitingPayment ?? '—'} />
        <StatCard
          icon="refresh"
          title="Returns requested"
          value={stats?.returnsRequested ?? '—'}
          subtitle={stats?.overdue ? <span className="font-medium text-warning">{stats.overdue} overdue orders</span> : undefined}
        />
      </div>

      {isLoading ? (
        <TableSkeleton columns={7} label="Loading orders…" />
      ) : isError ? (
        <Alert
          tone="danger"
          title="Orders could not be loaded"
          action={
            <Button variant="secondary" size="sm" icon="refresh" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      ) : (
        <TableContainer
          label="Orders"
          toolbar={toolbar}
          className={isFetching ? 'opacity-70 transition-opacity' : 'transition-opacity'}
          footer={<Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} itemLabel="orders" />}
        >
          <table className="table-base">
            <thead>
              <tr>
                <th scope="col" className="w-10">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all orders on this page" />
                </th>
                <th scope="col">Order</th>
                <th scope="col">Customer</th>
                <th scope="col">Payment</th>
                <th scope="col">Fulfilment</th>
                <th scope="col" className="text-right">Total</th>
                <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="!p-0">
                    {filtersActive ? (
                      <EmptyState
                        compact
                        icon="search"
                        title="No orders match these filters"
                        action={<Button variant="secondary" size="sm" onClick={clearFilters}>Clear filters</Button>}
                      />
                    ) : (
                      <EmptyState compact icon="truck" title="No orders yet" description="Orders appear here as soon as they are placed." />
                    )}
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <OrderRow
                    key={order._id}
                    order={order}
                    checked={selected.includes(order._id)}
                    highlightTracking={trackingOrderId === order._id}
                    onToggle={() => toggleOne(order._id)}
                    onView={() => setDrawerId(order._id)}
                    onTracking={() => {
                      setDrawerId(order._id);
                      setTrackingOrderId(order._id);
                    }}
                    onNotify={() => {
                      void notifyCustomer({ id: order._id, body: { type: 'confirmation' } })
                        .unwrap()
                        .then(() => toast.success('Confirmation email sent again'))
                        .catch((error) => toast.error(getErrorMessage(error, 'Failed to resend')));
                    }}
                  />
                ))
              )}
            </tbody>
          </table>
        </TableContainer>
      )}

      <OrderDrawer orderId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}

function OrderRow({
  order,
  checked,
  highlightTracking,
  onToggle,
  onView,
  onTracking,
  onNotify,
}: {
  order: Order;
  checked: boolean;
  highlightTracking: boolean;
  onToggle: () => void;
  onView: () => void;
  onTracking: () => void;
  onNotify: () => void;
}) {
  const overdue = isOverdue(order);
  const rowTint = checked
    ? '[&>td]:!bg-accent-muted/60'
    : highlightTracking
      ? '[&>td]:bg-info-muted/60'
      : overdue
        ? '[&>td]:bg-warning-muted/50'
        : '';
  return (
    <tr className={rowTint}>
      <td>
        <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select order ${order.orderNumber}`} />
      </td>
      <td className="whitespace-nowrap">
        <button type="button" className="font-medium text-heading hover:underline" onClick={onView}>
          #{order.orderNumber}
        </button>
        <p className="text-xs text-muted-text">
          <time dateTime={order.createdAt}>{dateFormat.format(new Date(order.createdAt))}</time>
        </p>
        {overdue && (
          <Badge tone="warning" icon="alertTriangle" className="mt-1">
            Overdue
          </Badge>
        )}
      </td>
      <td className="min-w-48">
        <p className="font-medium text-heading">{customerName(order) || 'Guest'}</p>
        <p className="text-xs text-muted-text">{customerEmail(order)}</p>
      </td>
      <td>
        <Badge tone={paymentTone(order.paymentStatus)} dot>
          {paymentLabel(order.paymentStatus)}
        </Badge>
        <p className="mt-1 text-xs text-muted-text">{paymentMethodLabel(order.paymentMethod)}</p>
      </td>
      <td>
        <Badge tone={fulfillmentTone(order)} dot>
          {fulfillmentLabel(order)}
        </Badge>
        {order.trackingNumber && <p className="mt-1 font-mono text-xs text-muted-text">{order.trackingNumber}</p>}
      </td>
      <td className="whitespace-nowrap text-right font-medium tabular-nums text-heading">{formatPrice(order.total)}</td>
      <td>
        <div className="flex items-center justify-end gap-0.5">
          <IconButton icon="eye" size="sm" label={`Open order ${order.orderNumber}`} onClick={onView} />
          <ActionDropdown
            iconOnly
            label={`More actions for order ${order.orderNumber}`}
            items={[
              { label: 'View details', icon: 'eye', onClick: onView },
              { label: 'Update tracking', icon: 'truck', onClick: onTracking },
              { label: 'Resend confirmation', icon: 'mail', onClick: onNotify },
            ]}
          />
        </div>
      </td>
    </tr>
  );
}
