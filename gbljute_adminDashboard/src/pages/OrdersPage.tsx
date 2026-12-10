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
import { ActionDropdown } from '@/components/ui/ActionDropdown';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import { Pagination } from '@/components/ui/Pagination';
import { FormInput } from '@/components/forms/FormInput';
import { OrderDrawer } from '@/components/orders/OrderDrawer';
import {
  CARRIERS,
  customerEmail,
  customerName,
  downloadBlob,
  fulfillmentBadgeClass,
  fulfillmentLabel,
  invoiceHtml,
  isOverdue,
  ORDER_STATUSES,
  ordersToCsv,
  packingSlipHtml,
  PAGE_SIZE,
  paymentBadgeClass,
  paymentLabel,
  paymentMethodLabel,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  printDocuments,
  shippingLabelHtml,
} from '@/components/orders/orderDisplay';

const PRESETS: Array<{ id: '' | OrderPreset; label: string }> = [
  { id: '', label: 'All orders' },
  { id: 'today_unfulfilled', label: "Today's Unfulfilled" },
  { id: 'high_value', label: 'High-Value Orders' },
  { id: 'pending_refunds', label: 'Pending Refunds' },
  { id: 'overdue', label: 'Overdue SLA' },
];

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

  const { data, isLoading, isError } = useGetAdminOrdersQuery(query, {
    refetchOnMountOrArgChange: true,
  });
  const { data: statsData } = useGetOrderStatsQuery();
  const [updateStatus] = useUpdateOrderStatusMutation();
  const [notifyCustomer] = useNotifyCustomerMutation();

  const orders = data?.data.data ?? [];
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
    try {
      await Promise.all(
        selected.map((id) => updateStatus({ id, body: { status: nextStatus } }).unwrap()),
      );
      toast.success(`Updated ${selected.length} orders to ${nextStatus}`);
      setSelected([]);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Bulk status update failed'));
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
            `<tr><td>${order.orderNumber}</td><td>${new Date(order.createdAt).toISOString()}</td><td>${customerName(order)}</td><td>${customerEmail(order)}</td><td>${order.status}</td><td>${order.paymentStatus}</td><td>${order.total.toFixed(2)}</td></tr>`,
        )
        .join('');
      downloadBlob(
        'orders.xls',
        `<table>${header}${body}</table>`,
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
    printDocuments(`Orders ${kind}`, html);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-page-title">Orders</h2>
        <p className="text-page-subtitle">
          Search, filter, fulfill, and refund customer orders. Overdue rows are past the 48-hour SLA.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Total Orders" value={stats?.total ?? total} />
        <KpiCard title="Pending Fulfillment" value={stats?.pendingFulfillment ?? 0} />
        <KpiCard title="Awaiting Payment" value={stats?.awaitingPayment ?? 0} />
        <KpiCard
          title="Returns Requested"
          value={stats?.returnsRequested ?? 0}
          accent={stats?.overdue ? `${stats.overdue} overdue` : undefined}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {PRESETS.map((item) => (
          <button
            key={item.id || 'all'}
            type="button"
            className={preset === item.id ? 'btn-primary' : 'btn-secondary'}
            onClick={() => {
              setPreset(item.id);
              setPage(1);
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="md:col-span-2 xl:col-span-4">
          <FormInput
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search order ID, customer, email, phone, SKU, or tracking"
            aria-label="Search orders"
          />
        </div>
        <AnimatedSelect
          aria-label="Fulfillment status"
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All fulfillment statuses' },
            ...ORDER_STATUSES.map((item) => ({
              value: item,
              label: item.charAt(0).toUpperCase() + item.slice(1),
            })),
          ]}
        />
        <AnimatedSelect
          aria-label="Payment status"
          value={paymentStatus}
          onChange={(value) => {
            setPaymentStatus(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All payment statuses' },
            ...PAYMENT_STATUSES.map((item) => ({ value: item, label: paymentLabel(item) })),
          ]}
        />
        <AnimatedSelect
          aria-label="Payment method"
          value={paymentMethod}
          onChange={(value) => {
            setPaymentMethod(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All payment methods' },
            ...PAYMENT_METHODS.map((item) => ({ value: item, label: paymentMethodLabel(item) })),
          ]}
        />
        <AnimatedSelect
          aria-label="Shipping method"
          value={carrier}
          onChange={(value) => {
            setCarrier(value);
            setPage(1);
          }}
          options={[
            { value: '', label: 'All shipping methods' },
            ...CARRIERS.map((item) => ({ value: item, label: item })),
          ]}
        />
        <FormInput
          placeholder="Destination country"
          value={country}
          onChange={(event) => {
            setCountry(event.target.value);
            setPage(1);
          }}
        />
        <FormInput
          type="date"
          aria-label="From date"
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
            setPage(1);
          }}
        />
        <FormInput
          type="date"
          aria-label="To date"
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-sm font-medium text-slate-700">{selected.length} selected</p>
          <ActionDropdown
            label="Bulk status"
            items={ORDER_STATUSES.map((item) => ({
              label: `Mark ${item}`,
              onClick: () => void bulkStatus(item),
            }))}
          />
          <button type="button" className="btn-secondary" onClick={() => printSelected('invoice')}>
            Print invoices
          </button>
          <button type="button" className="btn-secondary" onClick={() => printSelected('packing')}>
            Print packing slips
          </button>
          <button type="button" className="btn-secondary" onClick={() => printSelected('label')}>
            Print labels
          </button>
          <button type="button" className="btn-secondary" onClick={() => exportSelected('csv')}>
            Export CSV
          </button>
          <button type="button" className="btn-secondary" onClick={() => exportSelected('xlsx')}>
            Export XLSX
          </button>
        </div>
      )}

      {isLoading && <p className="text-slate-500">Loading orders...</p>}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Failed to load orders.</div>
      )}

      {!isLoading && !isError && (
        <div className="surface-table">
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-4 py-3">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all orders" />
                  </th>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Payment</th>
                  <th className="px-4 py-3 font-medium">Fulfillment</th>
                  <th className="px-4 py-3 font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                      No orders found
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
                          .then(() => toast.success('Confirmation resent'))
                          .catch((error) => toast.error(getErrorMessage(error, 'Failed to resend')));
                      }}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination page={page} total={total} limit={PAGE_SIZE} onPageChange={setPage} />
      <OrderDrawer orderId={drawerId} onClose={() => setDrawerId(null)} />
    </div>
  );
}

function KpiCard({ title, value, accent }: { title: string; value: number; accent?: string }) {
  return (
    <div className="surface-card p-5">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
      {accent && <p className="mt-1 text-xs font-medium text-amber-700">{accent}</p>}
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
  return (
    <tr className={`border-t border-slate-100 ${overdue ? 'bg-amber-50/70' : ''} ${highlightTracking ? 'bg-sky-50' : ''}`}>
      <td className="px-4 py-3">
        <input type="checkbox" checked={checked} onChange={onToggle} aria-label={`Select ${order.orderNumber}`} />
      </td>
      <td className="px-4 py-3">
        <button type="button" className="font-medium text-slate-900 hover:underline" onClick={onView}>
          {order.orderNumber}
        </button>
        {overdue && <p className="text-xs font-medium text-amber-700">Overdue SLA</p>}
        {order.trackingNumber && <p className="text-xs text-slate-500">{order.trackingNumber}</p>}
      </td>
      <td className="px-4 py-3">
        <p className="text-slate-900">{customerName(order)}</p>
        <p className="text-xs text-slate-500">{customerEmail(order)}</p>
      </td>
      <td className="px-4 py-3">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${paymentBadgeClass(order.paymentStatus)}`}>
          {paymentLabel(order.paymentStatus)}
        </span>
        <p className="mt-1 text-xs text-slate-500">{paymentMethodLabel(order.paymentMethod)}</p>
      </td>
      <td className="px-4 py-3">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${fulfillmentBadgeClass(order)}`}>
          {fulfillmentLabel(order)}
        </span>
      </td>
      <td className="px-4 py-3 font-medium text-slate-900">{formatPrice(order.total)}</td>
      <td className="px-4 py-3 text-slate-500">{new Date(order.createdAt).toLocaleDateString()}</td>
      <td className="px-4 py-3">
        <ActionDropdown
          items={[
            { label: 'View details', onClick: onView },
            { label: 'Update tracking', onClick: onTracking },
            { label: 'Resend confirmation', onClick: onNotify },
          ]}
        />
      </td>
    </tr>
  );
}
