import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import {
  useAddOrderNoteMutation,
  useAdjustOrderMutation,
  useGetAdminOrderByIdQuery,
  useNotifyCustomerMutation,
  useRefundOrderMutation,
  useUpdateOrderAddressMutation,
  useUpdateOrderFulfillmentMutation,
  useUpdateOrderStatusMutation,
  useUpdateOrderTrackingMutation,
  useUpdatePaymentStatusMutation,
} from '@/services/api';
import type { OrderStatus, PaymentStatus, ShippingAddress } from '@/types';
import { getErrorMessage } from '@/utils';
import { formatPrice } from '@/utils/product';
import { FormField } from '@/components/forms/FormField';
import { FormInput, FormTextarea } from '@/components/forms/FormInput';
import { AnimatedSelect } from '@/components/ui/AnimatedSelect';
import {
  CARRIERS,
  customerEmail,
  customerName,
  customerPhone,
  formatAddress,
  fulfillmentBadgeClass,
  fulfillmentLabel,
  invoiceHtml,
  itemThumbnail,
  mapsUrl,
  ORDER_STATUSES,
  packingSlipHtml,
  paymentBadgeClass,
  paymentLabel,
  paymentMethodLabel,
  PAYMENT_STATUSES,
  printDocuments,
  shippingLabelHtml,
} from './orderDisplay';

interface OrderDrawerProps {
  orderId: string | null;
  onClose: () => void;
}

const emptyAddress = (): ShippingAddress => ({
  fullName: '',
  phone: '',
  street: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
});

export function OrderDrawer({ orderId, onClose }: OrderDrawerProps) {
  const { data, isLoading, isError } = useGetAdminOrderByIdQuery(orderId ?? '', {
    skip: !orderId,
  });
  const order = data?.data;

  const [updateStatus] = useUpdateOrderStatusMutation();
  const [updatePayment] = useUpdatePaymentStatusMutation();
  const [updateTracking] = useUpdateOrderTrackingMutation();
  const [updateAddress] = useUpdateOrderAddressMutation();
  const [updateFulfillment] = useUpdateOrderFulfillmentMutation();
  const [addNote] = useAddOrderNoteMutation();
  const [notifyCustomer] = useNotifyCustomerMutation();
  const [adjustOrder] = useAdjustOrderMutation();
  const [refundOrder] = useRefundOrderMutation();

  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [shippingCost, setShippingCost] = useState('');
  const [discount, setDiscount] = useState('');
  const [tax, setTax] = useState('');
  const [note, setNote] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [editingAddress, setEditingAddress] = useState<'shipping' | 'billing' | null>(null);
  const [addressDraft, setAddressDraft] = useState<ShippingAddress>(emptyAddress());
  const [restock, setRestock] = useState(true);

  useEffect(() => {
    if (!order) return;
    setCarrier(order.carrier ?? '');
    setTrackingNumber(order.trackingNumber ?? '');
    setTrackingUrl(order.trackingUrl ?? '');
    setQuantities(Object.fromEntries(order.items.map((item) => [item.variant.sku, item.quantity])));
    setShippingCost(String(order.shippingCost));
    setDiscount(String(order.discount ?? 0));
    setTax(String(order.tax ?? 0));
    setEditingAddress(null);
  }, [order]);

  useEffect(() => {
    if (!orderId) return;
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
  }, [orderId, onClose]);

  const locked = useMemo(
    () => order?.status === 'shipped' || order?.status === 'delivered' || order?.status === 'cancelled',
    [order?.status],
  );

  if (!orderId) return null;

  const copyText = async (value: string, label: string) => {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  };

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Request failed'));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close drawer" onClick={onClose} />
      <aside className="relative z-10 flex h-full w-full max-w-3xl flex-col overflow-y-auto bg-white shadow-2xl">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-page-title text-xl">{order?.orderNumber ?? 'Order'}</h2>
            <p className="text-page-subtitle">
              {order
                ? `${customerName(order)} · ${new Date(order.createdAt).toLocaleString()}`
                : 'Loading order details'}
            </p>
          </div>
          <button type="button" className="btn-secondary px-3 py-1.5" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="space-y-6 p-6">
          {isLoading && <p className="text-secondaryText">Loading order...</p>}
          {isError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">Failed to load order.</div>
          )}
          {order && (
            <>
              <div className="flex flex-wrap gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${paymentBadgeClass(order.paymentStatus)}`}>
                  {paymentLabel(order.paymentStatus)}
                </span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${fulfillmentBadgeClass(order)}`}>
                  {fulfillmentLabel(order)}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {paymentMethodLabel(order.paymentMethod)}
                </span>
              </div>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Items</h3>
                <div className="space-y-3">
                  {order.items.map((item) => (
                    <div key={item.variant.sku} className="flex gap-3">
                      {itemThumbnail(item) ? (
                        <img src={itemThumbnail(item)} alt={item.name} className="h-14 w-14 rounded-lg object-cover" />
                      ) : (
                        <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                          SKU
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-slate-900">{item.name}</p>
                        <p className="text-xs text-slate-500">
                          {item.variant.sku} · {item.variant.size} · {item.variant.color}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-sm">
                          <FormInput
                            type="number"
                            min={0}
                            className="w-20"
                            disabled={locked}
                            value={quantities[item.variant.sku] ?? item.quantity}
                            onChange={(event) =>
                              setQuantities((current) => ({
                                ...current,
                                [item.variant.sku]: Number(event.target.value),
                              }))
                            }
                          />
                          <span className="text-slate-500">× {formatPrice(item.price)}</span>
                        </div>
                      </div>
                      <p className="text-sm font-medium">{formatPrice(item.price * item.quantity)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <FormField label="Discount">
                    <FormInput
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={locked}
                      value={discount}
                      onChange={(event) => setDiscount(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Tax">
                    <FormInput
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={locked}
                      value={tax}
                      onChange={(event) => setTax(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Shipping fee">
                    <FormInput
                      type="number"
                      min="0"
                      step="0.01"
                      disabled={locked}
                      value={shippingCost}
                      onChange={(event) => setShippingCost(event.target.value)}
                    />
                  </FormField>
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <p className="text-slate-500">Subtotal {formatPrice(order.subtotal)}</p>
                  <p className="font-semibold">Total {formatPrice(order.total)}</p>
                </div>
                <button
                  type="button"
                  className="btn-primary mt-3"
                  disabled={locked}
                  onClick={() =>
                    void run(
                      () =>
                        adjustOrder({
                          id: order._id,
                          body: {
                            items: order.items.map((item) => ({
                              sku: item.variant.sku,
                              quantity: quantities[item.variant.sku] ?? item.quantity,
                            })),
                            shippingCost: Number(shippingCost),
                            discount: Number(discount),
                            tax: Number(tax),
                          },
                        }).unwrap(),
                      'Order updated',
                    )
                  }
                >
                  Recalculate order
                </button>
              </section>

              <div className="grid gap-4 md:grid-cols-2">
                <AddressCard
                  title="Shipping address"
                  address={order.shippingAddress}
                  canEdit={!locked}
                  editing={editingAddress === 'shipping'}
                  draft={addressDraft}
                  onStartEdit={() => {
                    setEditingAddress('shipping');
                    setAddressDraft({ ...emptyAddress(), ...order.shippingAddress });
                  }}
                  onCancel={() => setEditingAddress(null)}
                  onChange={setAddressDraft}
                  onSave={() =>
                    void run(
                      () =>
                        updateAddress({
                          id: order._id,
                          body: { type: 'shipping', address: addressDraft },
                        }).unwrap(),
                      'Shipping address updated',
                    )
                  }
                  onCopy={() => void copyText(formatAddress(order.shippingAddress), 'Shipping address')}
                />
                <AddressCard
                  title="Billing address"
                  address={order.billingAddress ?? order.shippingAddress}
                  canEdit={!locked}
                  editing={editingAddress === 'billing'}
                  draft={addressDraft}
                  onStartEdit={() => {
                    setEditingAddress('billing');
                    setAddressDraft({ ...emptyAddress(), ...(order.billingAddress ?? order.shippingAddress) });
                  }}
                  onCancel={() => setEditingAddress(null)}
                  onChange={setAddressDraft}
                  onSave={() =>
                    void run(
                      () =>
                        updateAddress({
                          id: order._id,
                          body: { type: 'billing', address: addressDraft },
                        }).unwrap(),
                      'Billing address updated',
                    )
                  }
                  onCopy={() =>
                    void copyText(formatAddress(order.billingAddress ?? order.shippingAddress), 'Billing address')
                  }
                />
              </div>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Payment & status</h3>
                <p className="mb-3 text-sm text-slate-500">
                  {customerName(order)} · {customerEmail(order)} · {customerPhone(order)} ·{' '}
                  {paymentMethodLabel(order.paymentMethod)}
                </p>
                <div className="grid gap-3 md:grid-cols-2">
                  <AnimatedSelect
                    aria-label="Fulfillment status"
                    value={order.status}
                    onChange={(value) =>
                      void run(
                        () => updateStatus({ id: order._id, body: { status: value as OrderStatus } }).unwrap(),
                        'Status updated',
                      )
                    }
                    options={ORDER_STATUSES.map((status) => ({
                      value: status,
                      label: status.charAt(0).toUpperCase() + status.slice(1),
                    }))}
                  />
                  <AnimatedSelect
                    aria-label="Payment status"
                    value={order.paymentStatus}
                    onChange={(value) =>
                      void run(
                        () =>
                          updatePayment({
                            id: order._id,
                            body: { paymentStatus: value as PaymentStatus },
                          }).unwrap(),
                        'Payment status updated',
                      )
                    }
                    options={PAYMENT_STATUSES.map((status) => ({
                      value: status,
                      label: paymentLabel(status),
                    }))}
                  />
                </div>
                <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(order.partiallyFulfilled)}
                    onChange={(event) =>
                      void run(
                        () =>
                          updateFulfillment({
                            id: order._id,
                            body: { partiallyFulfilled: event.target.checked },
                          }).unwrap(),
                        event.target.checked ? 'Marked partially fulfilled' : 'Partial fulfillment cleared',
                      )
                    }
                  />
                  Ship available items first (partially fulfilled)
                </label>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Carrier & tracking</h3>
                <div className="grid gap-3 md:grid-cols-3">
                  <AnimatedSelect
                    aria-label="Carrier"
                    value={carrier}
                    onChange={setCarrier}
                    options={[
                      { value: '', label: 'Select carrier' },
                      ...CARRIERS.map((item) => ({ value: item, label: item })),
                    ]}
                  />
                  <FormInput
                    placeholder="Tracking number"
                    value={trackingNumber}
                    onChange={(event) => setTrackingNumber(event.target.value)}
                  />
                  <FormInput
                    placeholder="Tracking URL"
                    value={trackingUrl}
                    onChange={(event) => setTrackingUrl(event.target.value)}
                  />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      void run(
                        () =>
                          updateTracking({
                            id: order._id,
                            body: {
                              carrier: carrier || undefined,
                              trackingNumber: trackingNumber || undefined,
                              trackingUrl,
                            },
                          }).unwrap(),
                        'Tracking saved',
                      )
                    }
                  >
                    Save tracking
                  </button>
                  {order.trackingUrl && (
                    <a className="btn-secondary" href={order.trackingUrl} target="_blank" rel="noreferrer">
                      Open tracking URL
                    </a>
                  )}
                </div>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Refunds & documents</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => printDocuments(`Invoice ${order.orderNumber}`, invoiceHtml(order))}
                  >
                    Print invoice
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => printDocuments(`Packing slip ${order.orderNumber}`, packingSlipHtml(order))}
                  >
                    Print packing slip
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => printDocuments(`Label ${order.orderNumber}`, shippingLabelHtml(order))}
                  >
                    Print shipping label
                  </button>
                </div>
                <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={restock} onChange={(event) => setRestock(event.target.checked)} />
                  Restock inventory on refund
                </label>
                <button
                  type="button"
                  className="btn-secondary mt-3 text-red-700"
                  disabled={order.paymentStatus === 'refunded'}
                  onClick={() =>
                    void run(
                      () => refundOrder({ id: order._id, body: { restock } }).unwrap(),
                      'Refund processed',
                    )
                  }
                >
                  Process refund
                </button>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Customer notifications</h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      void run(
                        () => notifyCustomer({ id: order._id, body: { type: 'confirmation' } }).unwrap(),
                        'Order confirmation sent',
                      )
                    }
                  >
                    Resend confirmation
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() =>
                      void run(
                        () => notifyCustomer({ id: order._id, body: { type: 'shipping' } }).unwrap(),
                        'Shipping update sent',
                      )
                    }
                  >
                    Send shipping update
                  </button>
                </div>
                <div className="mt-3 grid gap-3">
                  <FormInput
                    placeholder="Custom subject"
                    value={customSubject}
                    onChange={(event) => setCustomSubject(event.target.value)}
                  />
                  <FormTextarea
                    rows={3}
                    placeholder="Custom email or SMS copy"
                    value={customMessage}
                    onChange={(event) => setCustomMessage(event.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-primary w-fit"
                    onClick={() =>
                      void run(
                        () =>
                          notifyCustomer({
                            id: order._id,
                            body: { type: 'custom', subject: customSubject, message: customMessage },
                          }).unwrap(),
                        'Custom notification sent',
                      )
                    }
                  >
                    Send custom notification
                  </button>
                </div>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Internal notes</h3>
                <FormTextarea
                  rows={3}
                  placeholder="Private note for warehouse or support"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
                <button
                  type="button"
                  className="btn-primary mt-3"
                  onClick={() => {
                    if (!note.trim()) return;
                    void run(async () => {
                      await addNote({ id: order._id, body: { text: note.trim() } }).unwrap();
                      setNote('');
                    }, 'Note added');
                  }}
                >
                  Add note
                </button>
                <ul className="mt-4 space-y-3">
                  {(order.internalNotes ?? []).length === 0 && (
                    <li className="text-sm text-slate-500">No internal notes yet.</li>
                  )}
                  {[...(order.internalNotes ?? [])].reverse().map((item) => (
                    <li key={item._id ?? item.createdAt} className="rounded-lg bg-slate-50 p-3 text-sm">
                      <p>{item.text}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.author} · {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="surface-card p-4">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Activity log</h3>
                <ul className="space-y-3">
                  {[...(order.activityLog ?? [])].reverse().map((item) => (
                    <li key={item._id ?? `${item.type}-${item.createdAt}`} className="text-sm">
                      <p className="font-medium text-slate-800">{item.message}</p>
                      <p className="text-xs text-slate-500">
                        {item.type}
                        {item.actor ? ` · ${item.actor}` : ''} · {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                  {(order.activityLog ?? []).length === 0 && (
                    <li className="text-sm text-slate-500">No activity recorded yet.</li>
                  )}
                </ul>
              </section>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

function AddressCard({
  title,
  address,
  canEdit,
  editing,
  draft,
  onStartEdit,
  onCancel,
  onChange,
  onSave,
  onCopy,
}: {
  title: string;
  address: ShippingAddress;
  canEdit: boolean;
  editing: boolean;
  draft: ShippingAddress;
  onStartEdit: () => void;
  onCancel: () => void;
  onChange: (value: ShippingAddress) => void;
  onSave: () => void;
  onCopy: () => void;
}) {
  const field = (key: keyof ShippingAddress, label: string) => (
    <FormField label={label}>
      <FormInput
        value={draft[key] ?? ''}
        onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
      />
    </FormField>
  );

  return (
    <section className="surface-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary px-2 py-1 text-xs" onClick={onCopy}>
            Copy
          </button>
          <a className="btn-secondary px-2 py-1 text-xs" href={mapsUrl(address)} target="_blank" rel="noreferrer">
            Map
          </a>
          {canEdit && !editing && (
            <button type="button" className="btn-secondary px-2 py-1 text-xs" onClick={onStartEdit}>
              Edit
            </button>
          )}
        </div>
      </div>
      {editing ? (
        <div className="grid gap-2">
          {field('fullName', 'Full name')}
          {field('phone', 'Phone')}
          {field('street', 'Street')}
          {field('city', 'City')}
          {field('state', 'State')}
          {field('postalCode', 'Postal code')}
          {field('country', 'Country')}
          <div className="flex gap-2">
            <button type="button" className="btn-primary" onClick={onSave}>
              Save
            </button>
            <button type="button" className="btn-secondary" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="text-sm text-slate-600">
          <p className="font-medium text-slate-900">{address.fullName}</p>
          <p>{formatAddress(address)}</p>
          <p>{address.phone}</p>
        </div>
      )}
    </section>
  );
}
