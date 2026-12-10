import type { Order } from './order.types';

export type StockHistoryType = 'in' | 'out' | 'adjustment' | 'sale' | 'return';

export interface DashboardStats {
  users: number;
  products: number;
  orders: number;
  pendingOrders: number;
  abandonedCarts: number;
  reviews: number;
  revenue: number;
  recentOrders: Order[];
}

export interface AdjustStockRequest {
  productId: string;
  sku: string;
  quantity: number;
  type: StockHistoryType;
  reason?: string;
}

export interface StockHistoryEntry {
  _id: string;
  product: string;
  sku: string;
  type: StockHistoryType;
  previousStock: number;
  newStock: number;
  quantity: number;
  reason?: string;
  performedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateUserRoleRequest {
  role: import('./user.types').UserRole;
}

export interface AbandonedCart {
  _id: string;
  user?: string;
  items: Array<{
    product: string;
    sku: string;
    quantity: number;
  }>;
  updatedAt: string;
}

export interface AbandonedCartsQueryParams {
  hours?: number;
}

export interface CustomerStats {
  orderCount: number;
  totalSpent: number;
  cartItems: number;
  wishlistItems: number;
  reviewCount: number;
}

export interface CustomerProfile {
  user: import('./user.types').User;
  orders: import('./order.types').Order[];
  cart: import('./cart.types').Cart | null;
  wishlist: import('./cart.types').Wishlist | null;
  reviews: import('./review.types').Review[];
  stats: CustomerStats;
}
