import type { ProductImage } from './product.types';
import type { ProductSize } from './product.types';

export interface CatalogRef {
  _id: string;
  name?: string;
  sku?: string;
  images?: Array<string | ProductImage>;
}

export interface PersonRef {
  _id: string;
  name?: string;
  email?: string;
  phone?: string;
}

export interface CartItemVariant {
  sku: string;
  size: ProductSize;
  color: string;
}

export interface CartItem {
  product: string | CatalogRef;
  variant: CartItemVariant;
  quantity: number;
  price: number;
}

export interface Cart {
  _id: string;
  user: string | PersonRef;
  items: CartItem[];
  lastActivity: string;
  isAbandoned: boolean;
  abandonedRemindersSent?: number;
  firstAbandonedEmailAt?: string;
  secondAbandonedEmailAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartStats {
  total: number;
  withItems: number;
  abandoned: number;
  followup: number;
}

export interface AdminCartsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'all' | 'active' | 'abandoned' | 'followup';
  hours?: number;
}

export interface AddCartItemRequest {
  productId: string;
  sku: string;
  quantity: number;
}

export interface UpdateCartItemRequest {
  quantity: number;
}

export interface Wishlist {
  _id: string;
  user: string | PersonRef;
  products: Array<string | CatalogRef>;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWishlistsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
}
