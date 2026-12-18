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
import {
  ActionDropdown,
  Alert,
  AnimatedSelect,
  Badge,
  Button,
  Icon,
  IconButton,
  LoadingRegion,
  PanelSection,
  Skeleton,
  SlideOver,
  buttonClass,
  useConfirm,
  type BadgeTone,
} from '@/components/ui';
import {
  CARRIERS,
  customerEmail,
  customerName,
  customerPhone,
  formatAddress,
  fulfillmentLabel,
  invoiceHtml,
  itemThumbnail,
  mapsUrl,
  ORDER_STATUSES,
  packingSlipHtml,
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

/** Only http(s) links are opened; anything else (e.g. javascript:) is ignored. */
const safeUrl = (value?: string) => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

const paymentTone = (status: PaymentStatus): BadgeTone =>
  status === 'paid' ? 'success' : status === 'failed' ? 'danger' : status === 'refunded' ? 'neutral' : 'warning';

const dateTime = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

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

  const locked = useMemo(
    () => order?.status === 'shipped' || order?.status === 'delivered' || order?.status === 'cancelled',
    [order?.status],
  );

  const confirm = useConfirm();

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied`);
    } catch {
      toast.error('Copy is not allowed in this browser');
    }
  };

  const print = (title: string, html: string) => {
    if (!printDocuments(title, html)) toast.error('Allow pop-ups for this site to print.');
  };

  const changeStatus = async (value: OrderStatus) => {
    if (!order || value === order.status) return;
    if (value === 'cancelled') {
      const ok = await confirm({
        title: `Cancel order ${order.orderNumber}?`,
        message: 'The order is marked as cancelled. Refunds are a separate step.',
        confirmLabel: 'Cancel order',
        cancelLabel: 'Keep order',
        danger: true,
      });
      if (!ok) return;
    }
    await run(() => updateStatus({ id: order._id, body: { status: value } }).unwrap(), 'Status updated');
  };

  const processRefund = async () => {
    if (!order) return;
    const ok = await confirm({
      title: `Refund ${formatPrice(order.total)} for order ${order.orderNumber}?`,
      message: `${restock ? 'The order is marked as refunded and its items are put back into stock.' : 'The order is marked as refunded. Stock is not changed.'} No money is sent back automatically: return the payment through your bank or payment provider.`,
      confirmLabel: 'Process refund',
      danger: true,
    });
    if (!ok) return;
    await run(() => refundOrder({ id: order._id, body: { restock } }).unwrap(), 'Refund processed');
  };

  const sendCustom = async () => {
    if (!order) return;
    if (!customSubject.trim() || !customMessage.trim()) {
      toast.error('Add a subject and a message first');
      return;
    }
    const ok = await confirm({
      title: `Email ${customerEmail(order)}?`,
      message: `“${customSubject.trim()}” will be sent to the customer now.`,
      confirmLabel: 'Send email',
    });
    if (!ok) return;
    await run(async () => {
      await notifyCustomer({
        id: order._id,
        body: { type: 'custom', subject: customSubject.trim(), message: customMessage.trim() },
      }).unwrap();
      setCustomSubject('');
      setCustomMessage('');
    }, 'Email sent');
  };

  const run = async (action: () => Promise<unknown>, success: string) => {
    try {
      await action();
      toast.success(success);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Request failed'));
    }
  };

  const trackingLink = safeUrl(order?.trackingUrl);

  return (
    <SlideOver
      open={Boolean(orderId)}
      onClose={onClose}
      title={order ? `Order #${order.orderNumber}` : 'Order'}
      description={order ? `${customerName(order) || 'Guest'} · ${dateTime.format(new Date(order.createdAt))}` : 'Loading…'}
      actions={
        order && (
          <ActionDropdown
            label="Print"
            items={[
              { label: 'Invoice', icon: 'fileText', onClick: () => print(`Invoice ${order.orderNumber}`, invoiceHtml(order)) },
              { label: 'Packing slip', icon: 'clipboard', onClick: () => print(`Packing slip ${order.orderNumber}`, packingSlipHtml(order)) },
              { label: 'Shipping label', icon: 'tag', onClick: () => print(`Label ${order.orderNumber}`, shippingLabelHtml(order)) },
            ]}
          />
        )
      }
      meta={
        order && (
          <>
            <Badge tone={paymentTone(order.paymentStatus)} dot>
              {paymentLabel(order.paymentStatus)}
            </Badge>
            <Badge tone={order.status === 'delivered' ? 'success' : order.status === 'cancelled' ? 'neutral' : 'info'} dot>
              {fulfillmentLabel(order)}
            </Badge>
            <Badge>{paymentMethodLabel(order.paymentMethod)}</Badge>
            {locked && <Badge icon="lock">Items locked</Badge>}
          </>
        )
      }
    >
            {isLoading && (
              <LoadingRegion label="Loading order…">
                <div className="space-y-4">
                  {[0, 1, 2].map((index) => (
                    <div key={index} className="surface-card space-y-3 p-5">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-10 w-full" />
                    </div>
                  ))}
                </div>
              </LoadingRegion>
            )}
            {isError && <Alert tone="danger" title="This order could not be loaded" />}
            {order && (
              <>
                {/* Status */}
                <DrawerSection title="Status">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <p className="text-sm font-medium text-heading">Fulfilment</p>
                      <AnimatedSelect
                        aria-label="Fulfilment status"
                        value={order.status}
                        onChange={(value) => void changeStatus(value as OrderStatus)}
                        options={ORDER_STATUSES.map((status) => ({
                          value: status,
                          label: status.charAt(0).toUpperCase() + status.slice(1),
                        }))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-sm font-medium text-heading">Payment</p>
                      <AnimatedSelect
                        aria-label="Payment status"
                        value={order.paymentStatus}
                        onChange={(value) =>
                          void run(
                            () => updatePayment({ id: order._id, body: { paymentStatus: value as PaymentStatus } }).unwrap(),
                            'Payment status updated',
                          )
                        }
                        options={PAYMENT_STATUSES.map((status) => ({ value: status, label: paymentLabel(status) }))}
                      />
                    </div>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-primary-text">
                    <input
                      type="checkbox"
                      checked={Boolean(order.partiallyFulfilled)}
                      onChange={(event) =>
                        void run(
                          () => updateFulfillment({ id: order._id, body: { partiallyFulfilled: event.target.checked } }).unwrap(),
                          event.target.checked ? 'Marked partially fulfilled' : 'Partial fulfilment cleared',
                        )
                      }
                    />
                    Ship available items first (partially fulfilled)
                  </label>
                </DrawerSection>

                {/* Items */}
                <DrawerSection
                  title={`Items (${order.items.length})`}
                  note={locked ? 'Shipped, delivered and cancelled orders cannot be changed.' : undefined}
                >
                  <ul className="divide-y divide-border-default">
                    {order.items.map((item) => {
                      const thumb = itemThumbnail(item);
                      return (
                        <li key={item.variant.sku} className="flex items-center gap-3 py-3 first:pt-0">
                          {thumb ? (
                            <img src={thumb} alt="" className="h-14 w-12 shrink-0 rounded-md border border-border-default object-cover" />
                          ) : (
                            <span className="flex h-14 w-12 shrink-0 items-center justify-center rounded-md bg-surface-foreground text-muted-text">
                              <Icon name="image" size={16} />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-heading">{item.name}</p>
                            <p className="truncate text-xs text-muted-text">
                              {[item.variant.sku, item.variant.size, item.variant.color].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 text-sm text-secondary-text">
                            <FormInput
                              type="number"
                              min={0}
                              aria-label={`Quantity of ${item.name}`}
                              className="w-16 text-right"
                              disabled={locked}
                              value={quantities[item.variant.sku] ?? item.quantity}
                              onChange={(event) =>
                                setQuantities((current) => ({ ...current, [item.variant.sku]: Number(event.target.value) }))
                              }
                            />
                            <span className="whitespace-nowrap tabular-nums">× {formatPrice(item.price)}</span>
                          </div>
                          <p className="w-20 text-right text-sm font-medium tabular-nums text-heading">
                            {formatPrice(item.price * item.quantity)}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-4 grid gap-3 border-t border-border-default pt-4 sm:grid-cols-3">
                    <FormField label="Discount €">
                      <FormInput type="number" min="0" step="0.01" disabled={locked} value={discount} onChange={(event) => setDiscount(event.target.value)} />
                    </FormField>
                    <FormField label="Tax €">
                      <FormInput type="number" min="0" step="0.01" disabled={locked} value={tax} onChange={(event) => setTax(event.target.value)} />
                    </FormField>
                    <FormField label="Shipping €">
                      <FormInput type="number" min="0" step="0.01" disabled={locked} value={shippingCost} onChange={(event) => setShippingCost(event.target.value)} />
                    </FormField>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface-foreground px-4 py-3">
                    <dl className="flex gap-6 text-sm">
                      <div>
                        <dt className="text-xs text-muted-text">Subtotal</dt>
                        <dd className="tabular-nums text-heading">{formatPrice(order.subtotal)}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-text">Total</dt>
                        <dd className="font-semibold tabular-nums text-heading">{formatPrice(order.total)}</dd>
                      </div>
                    </dl>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="refresh"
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
                          'Order recalculated',
                        )
                      }
                    >
                      Save & recalculate
                    </Button>
                  </div>
                </DrawerSection>

                {/* Customer + addresses */}
                <DrawerSection title="Customer">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="font-medium text-heading">{customerName(order) || 'Guest'}</span>
                    {customerEmail(order) && (
                      <a href={`mailto:${customerEmail(order)}`} className="text-accent hover:underline">
                        {customerEmail(order)}
                      </a>
                    )}
                    {customerPhone(order) && (
                      <a href={`tel:${customerPhone(order)}`} className="text-accent hover:underline">
                        {customerPhone(order)}
                      </a>
                    )}
                  </div>
                </DrawerSection>
                <div className="grid gap-5 md:grid-cols-2">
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
                        () => updateAddress({ id: order._id, body: { type: 'shipping', address: addressDraft } }).unwrap(),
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
                        () => updateAddress({ id: order._id, body: { type: 'billing', address: addressDraft } }).unwrap(),
                        'Billing address updated',
                      )
                    }
                    onCopy={() => void copyText(formatAddress(order.billingAddress ?? order.shippingAddress), 'Billing address')}
                  />
                </div>

                {/* Tracking */}
                <DrawerSection title="Carrier & tracking">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <AnimatedSelect
                      aria-label="Carrier"
                      value={carrier}
                      onChange={setCarrier}
                      options={[{ value: '', label: 'Select carrier' }, ...CARRIERS.map((item) => ({ value: item, label: item }))]}
                    />
                    <FormInput placeholder="Tracking number" aria-label="Tracking number" value={trackingNumber} onChange={(event) => setTrackingNumber(event.target.value)} />
                    <FormInput
                      type="url"
                      placeholder="https://…"
                      aria-label="Tracking URL"
                      value={trackingUrl}
                      error={Boolean(trackingUrl) && !safeUrl(trackingUrl)}
                      onChange={(event) => setTrackingUrl(event.target.value)}
                    />
                  </div>
                  {trackingUrl && !safeUrl(trackingUrl) && (
                    <p className="mt-1.5 text-xs text-error">Use a full web address starting with https://</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={Boolean(trackingUrl) && !safeUrl(trackingUrl)}
                      onClick={() =>
                        void run(
                          () =>
                            updateTracking({
                              id: order._id,
                              body: { carrier: carrier || undefined, trackingNumber: trackingNumber || undefined, trackingUrl },
                            }).unwrap(),
                          'Tracking saved',
                        )
                      }
                    >
                      Save tracking
                    </Button>
                    {trackingLink && (
                      <a className={buttonClass('ghost', 'sm')} href={trackingLink} target="_blank" rel="noopener noreferrer">
                        <Icon name="externalLink" size={14} /> Open tracking page
                      </a>
                    )}
                  </div>
                </DrawerSection>

                {/* Notifications */}
                <DrawerSection title="Email the customer">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="mail"
                      onClick={() =>
                        void run(() => notifyCustomer({ id: order._id, body: { type: 'confirmation' } }).unwrap(), 'Order confirmation sent')
                      }
                    >
                      Resend confirmation
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="truck"
                      onClick={() =>
                        void run(() => notifyCustomer({ id: order._id, body: { type: 'shipping' } }).unwrap(), 'Shipping update sent')
                      }
                    >
                      Send shipping update
                    </Button>
                  </div>
                  <details className="group mt-4">
                    <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-accent [&::-webkit-details-marker]:hidden">
                      <Icon name="chevronRight" size={14} className="transition-transform group-open:rotate-90" />
                      Write a custom email
                    </summary>
                    <div className="mt-3 grid gap-3">
                      <FormInput placeholder="Subject" aria-label="Email subject" value={customSubject} onChange={(event) => setCustomSubject(event.target.value)} />
                      <FormTextarea rows={4} placeholder="Message" aria-label="Email message" value={customMessage} onChange={(event) => setCustomMessage(event.target.value)} />
                      <Button size="sm" icon="mail" className="w-fit" disabled={!customSubject.trim() || !customMessage.trim()} onClick={() => void sendCustom()}>
                        Send email
                      </Button>
                    </div>
                  </details>
                </DrawerSection>

                {/* Notes */}
                <DrawerSection title="Internal notes" note="Only visible to staff.">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <FormTextarea
                      rows={2}
                      placeholder="Note for the warehouse or support team"
                      aria-label="New internal note"
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!note.trim()}
                      onClick={() =>
                        void run(async () => {
                          await addNote({ id: order._id, body: { text: note.trim() } }).unwrap();
                          setNote('');
                        }, 'Note added')
                      }
                    >
                      Add note
                    </Button>
                  </div>
                  <ul className="mt-4 space-y-2">
                    {(order.internalNotes ?? []).length === 0 && <li className="text-sm text-muted-text">No notes yet.</li>}
                    {[...(order.internalNotes ?? [])].reverse().map((item) => (
                      <li key={item._id ?? item.createdAt} className="rounded-lg border-l-2 border-jute bg-surface-foreground px-3 py-2 text-sm">
                        <p className="whitespace-pre-line text-primary-text">{item.text}</p>
                        <p className="mt-1 text-xs text-muted-text">
                          {item.author} · {dateTime.format(new Date(item.createdAt))}
                        </p>
                      </li>
                    ))}
                  </ul>
                </DrawerSection>

                {/* Activity */}
                <DrawerSection title="Activity">
                  {(order.activityLog ?? []).length === 0 ? (
                    <p className="text-sm text-muted-text">No activity recorded yet.</p>
                  ) : (
                    <ol className="relative space-y-4 border-l border-border-default pl-5">
                      {[...(order.activityLog ?? [])].reverse().map((item) => (
                        <li key={item._id ?? `${item.type}-${item.createdAt}`} className="relative text-sm">
                          <span aria-hidden="true" className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface-card bg-sage-dark" />
                          <p className="text-heading">{item.message}</p>
                          <p className="text-xs text-muted-text">
                            <span className="capitalize">{item.type}</span>
                            {item.actor ? ` · ${item.actor}` : ''} · {dateTime.format(new Date(item.createdAt))}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </DrawerSection>

                {/* Refund */}
                <section className="rounded-xl border border-error/30 bg-surface-card p-5">
                  <h3 className="text-sm font-semibold text-error">Refund</h3>
                  <p className="mt-1 text-sm text-secondary-text">
                    {order.paymentStatus === 'refunded'
                      ? 'This order has been refunded.'
                      : 'Marks the order as refunded in this system only. Return the money through your bank or payment provider.'}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-sm text-primary-text">
                      <input type="checkbox" checked={restock} onChange={(event) => setRestock(event.target.checked)} />
                      Put items back into stock
                    </label>
                    <Button variant="danger" size="sm" disabled={order.paymentStatus === 'refunded'} onClick={() => void processRefund()}>
                      Process refund…
                    </Button>
                  </div>
                </section>
              </>
            )}
    </SlideOver>
  );
}

const DrawerSection = PanelSection;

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
    <section className="surface-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-heading">{title}</h3>
        <div className="flex items-center gap-0.5">
          <IconButton icon="copy" size="sm" label={`Copy ${title.toLowerCase()}`} onClick={onCopy} />
          <a
            className={buttonClass('ghost', 'sm', 'btn-icon p-1.5')}
            href={mapsUrl(address)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${title.toLowerCase()} in maps`}
            title="Open in maps"
          >
            <Icon name="globe" size={16} />
          </a>
          {canEdit && !editing && <IconButton icon="pencil" size="sm" label={`Edit ${title.toLowerCase()}`} onClick={onStartEdit} />}
        </div>
      </div>
      {editing ? (
        <div className="grid gap-3">
          {field('fullName', 'Full name')}
          {field('phone', 'Phone')}
          {field('street', 'Street')}
          <div className="grid grid-cols-2 gap-3">
            {field('postalCode', 'Postal code')}
            {field('city', 'City')}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {field('state', 'Region')}
            {field('country', 'Country')}
          </div>
          <div className="flex gap-2 pt-1">
            <Button size="sm" onClick={onSave}>Save address</Button>
            <Button variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
          </div>
        </div>
      ) : (
        <address className="text-sm not-italic leading-relaxed text-secondary-text">
          <span className="block font-medium text-heading">{address.fullName}</span>
          {formatAddress(address)}
          {address.phone && <span className="block">{address.phone}</span>}
        </address>
      )}
    </section>
  );
}
