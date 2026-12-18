import type {
  Order,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShippingAddress,
} from '@/types';
import { productImageSrc } from '@/utils/product';

export const PAGE_SIZE = 8;
export const SLA_HOURS = 48;
export const HIGH_VALUE_TOTAL = 150;

export const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
];

export const PAYMENT_STATUSES: PaymentStatus[] = ['pending', 'paid', 'failed', 'refunded'];

export const PAYMENT_METHODS: PaymentMethod[] = ['card', 'paypal', 'cod'];

export const CARRIERS = ['DHL', 'FedEx', 'UPS', 'GLS', 'Correos', 'Other'] as const;

export const UNFULFILLED_STATUSES: OrderStatus[] = ['pending', 'paid', 'processing'];

export function customerName(order: Order): string {
  if (typeof order.user === 'object' && order.user?.name) return order.user.name;
  return order.shippingAddress.fullName;
}

export function customerEmail(order: Order): string {
  if (typeof order.user === 'object' && order.user?.email) return order.user.email;
  return '—';
}

export function customerPhone(order: Order): string {
  if (typeof order.user === 'object' && order.user?.phone) return order.user.phone;
  return order.shippingAddress.phone;
}

export function itemThumbnail(item: Order['items'][number]): string | undefined {
  if (typeof item.product !== 'object' || !item.product.images?.length) return undefined;
  return productImageSrc(item.product.images[0]);
}

export function itemProductId(item: Order['items'][number]): string {
  if (typeof item.product === 'object') return item.product._id;
  return item.product;
}

export function fulfillmentLabel(order: Order): string {
  if (order.status === 'cancelled') return 'Cancelled';
  if (order.status === 'delivered') return 'Delivered';
  if (order.status === 'shipped') return order.partiallyFulfilled ? 'Partially Fulfilled' : 'Shipped';
  if (order.status === 'processing') {
    return order.partiallyFulfilled ? 'Partially Fulfilled' : 'Processing';
  }
  return 'Unfulfilled';
}

export function isOverdue(order: Order, hours = SLA_HOURS): boolean {
  if (!UNFULFILLED_STATUSES.includes(order.status)) return false;
  const created = new Date(order.createdAt).getTime();
  return Date.now() - created > hours * 60 * 60 * 1000;
}

export function formatAddress(address: ShippingAddress): string {
  return [address.street, address.city, address.state, address.postalCode, address.country]
    .filter(Boolean)
    .join(', ');
}

export function mapsUrl(address: ShippingAddress): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatAddress(address))}`;
}

export function paymentBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'bg-emerald-50 text-emerald-700';
    case 'failed':
      return 'bg-red-50 text-red-700';
    case 'refunded':
      return 'bg-slate-100 text-slate-600';
    default:
      return 'bg-amber-50 text-amber-700';
  }
}

export function fulfillmentBadgeClass(order: Order): string {
  if (order.status === 'cancelled') return 'bg-slate-100 text-slate-600';
  if (order.status === 'delivered') return 'bg-emerald-50 text-emerald-700';
  if (order.status === 'shipped') return 'bg-sky-50 text-sky-700';
  if (order.partiallyFulfilled) return 'bg-orange-50 text-orange-700';
  if (order.status === 'processing') return 'bg-indigo-50 text-indigo-700';
  return 'bg-amber-50 text-amber-800';
}

export function paymentLabel(status: PaymentStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function paymentMethodLabel(method: PaymentMethod): string {
  switch (method) {
    case 'cod':
      return 'Cash on delivery';
    case 'paypal':
      return 'PayPal';
    default:
      return 'Card';
  }
}

/** Escapes text for safe use inside generated HTML (print views, .xls export). */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * CSV cell. Text that starts with = + - @ (or tab / CR) is prefixed with an
 * apostrophe so spreadsheet apps do not run it as a formula (CSV injection).
 */
export function csvEscape(value: string | number): string {
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function downloadBlob(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function ordersToCsv(orders: Order[]): string {
  const header = [
    'Order Number',
    'Date',
    'Customer',
    'Email',
    'Phone',
    'Country',
    'Status',
    'Payment Status',
    'Payment Method',
    'Carrier',
    'Tracking',
    'Total',
  ];
  const rows = orders.map((order) =>
    [
      order.orderNumber,
      new Date(order.createdAt).toISOString(),
      customerName(order),
      customerEmail(order),
      customerPhone(order),
      order.shippingAddress.country,
      order.status,
      order.paymentStatus,
      order.paymentMethod,
      order.carrier ?? '',
      order.trackingNumber ?? '',
      order.total.toFixed(2),
    ]
      .map(csvEscape)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function printDocuments(title: string, html: string) {
  // No "noopener" here: with it the browser returns null and nothing could be printed.
  // The window is about:blank on our origin; we cut the opener link right after.
  const frame = window.open('', '_blank', 'width=900,height=700');
  if (!frame) return false;
  frame.opener = null;
  frame.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      body { font-family: ui-sans-serif, system-ui, sans-serif; padding: 24px; color: #0f172a; }
      h1 { font-size: 20px; margin: 0 0 8px; }
      h2 { font-size: 16px; margin: 24px 0 8px; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border-bottom: 1px solid #e2e8f0; padding: 8px; text-align: left; font-size: 13px; }
      .muted { color: #64748b; font-size: 12px; }
      .card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 24px; }
      @media print { button { display: none; } }
    </style></head><body>${html}<script>window.onload=()=>window.print()</script></body></html>`);
  frame.document.close();
  return true;
}

export function invoiceHtml(order: Order): string {
  const rows = order.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)}<div class="muted">${escapeHtml(item.variant.sku)} · ${escapeHtml(item.variant.size)} · ${escapeHtml(item.variant.color)}</div></td><td>${item.quantity}</td><td>€${item.price.toFixed(2)}</td><td>€${(item.price * item.quantity).toFixed(2)}</td></tr>`,
    )
    .join('');
  return `<div class="card">
    <h1>Invoice ${escapeHtml(order.orderNumber)}</h1>
    <p class="muted">${new Date(order.createdAt).toLocaleString()}</p>
    <p><strong>Bill to</strong><br/>${escapeHtml(formatAddress(order.billingAddress ?? order.shippingAddress))}</p>
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <p>Subtotal €${order.subtotal.toFixed(2)} · Discount €${(order.discount ?? 0).toFixed(2)} · Tax €${(order.tax ?? 0).toFixed(2)} · Shipping €${order.shippingCost.toFixed(2)}</p>
    <h2>Total €${order.total.toFixed(2)}</h2>
  </div>`;
}

export function packingSlipHtml(order: Order): string {
  const rows = order.items
    .map(
      (item) =>
        `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.variant.sku)}</td><td>${escapeHtml(item.variant.size)} / ${escapeHtml(item.variant.color)}</td><td>${item.quantity}</td></tr>`,
    )
    .join('');
  return `<div class="card">
    <h1>Packing slip ${escapeHtml(order.orderNumber)}</h1>
    <p><strong>Ship to</strong><br/>${escapeHtml(order.shippingAddress.fullName)}<br/>${escapeHtml(formatAddress(order.shippingAddress))}<br/>${escapeHtml(order.shippingAddress.phone)}</p>
    <table><thead><tr><th>Item</th><th>SKU</th><th>Variant</th><th>Qty</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`;
}

export function shippingLabelHtml(order: Order): string {
  return `<div class="card">
    <h1>Shipping label</h1>
    <p class="muted">${escapeHtml(order.orderNumber)}${order.carrier ? ` · ${escapeHtml(order.carrier)}` : ''}${order.trackingNumber ? ` · ${escapeHtml(order.trackingNumber)}` : ''}</p>
    <h2>${escapeHtml(order.shippingAddress.fullName)}</h2>
    <p>${escapeHtml(formatAddress(order.shippingAddress))}<br/>${escapeHtml(order.shippingAddress.phone)}</p>
  </div>`;
}
