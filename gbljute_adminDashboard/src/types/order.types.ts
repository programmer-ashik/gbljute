import type { ProductImage, ProductSize } from './product.types';

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentMethod = 'card' | 'paypal' | 'cod';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type OrderPreset = 'today_unfulfilled' | 'high_value' | 'pending_refunds' | 'overdue';
export type NotifyType = 'confirmation' | 'shipping' | 'custom';

export interface OrderItemVariant {
  sku: string;
  size: ProductSize;
  color: string;
}

export interface OrderProductRef {
  _id: string;
  name?: string;
  sku?: string;
  images?: Array<string | ProductImage>;
}

export interface OrderItem {
  product: string | OrderProductRef;
  name: string;
  variant: OrderItemVariant;
  quantity: number;
  price: number;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
}

export interface OrderUserRef {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
}

export interface OrderNote {
  _id?: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface OrderActivity {
  _id?: string;
  type: string;
  message: string;
  actor?: string;
  createdAt: string;
}

export interface Order {
  _id: string;
  user: string | OrderUserRef;
  orderNumber: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  billingAddress?: ShippingAddress;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  subtotal: number;
  shippingCost: number;
  tax?: number;
  discount?: number;
  total: number;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  partiallyFulfilled?: boolean;
  internalNotes?: OrderNote[];
  activityLog?: OrderActivity[];
  statusLabel?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderStats {
  total: number;
  pendingFulfillment: number;
  awaitingPayment: number;
  returnsRequested: number;
  overdue: number;
}

export interface CreateOrderRequest {
  shippingAddress: ShippingAddress;
  shippingCost?: number;
}

export interface OrdersQueryParams {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
}

export interface AdminOrdersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: OrderStatus;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  country?: string;
  carrier?: string;
  from?: string;
  to?: string;
  preset?: OrderPreset;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

export interface UpdatePaymentStatusRequest {
  paymentStatus: PaymentStatus;
}

export interface UpdateOrderTrackingRequest {
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
}

export interface UpdateOrderAddressRequest {
  type: 'shipping' | 'billing';
  address: ShippingAddress;
}

export interface UpdateOrderFulfillmentRequest {
  partiallyFulfilled: boolean;
}

export interface AddOrderNoteRequest {
  text: string;
}

export interface NotifyCustomerRequest {
  type: NotifyType;
  subject?: string;
  message?: string;
}

export interface AdjustOrderRequest {
  items?: Array<{ sku: string; quantity: number }>;
  shippingCost?: number;
  discount?: number;
  tax?: number;
}

export interface RefundOrderRequest {
  restock: boolean;
}
