export type UserRole = 'customer' | 'admin' | 'vendor' | 'super_admin';
export type PreferredLanguage = 'en' | 'es' | 'nl' | 'de' | 'ar';
export type DateFormat = 'dd/mm/yyyy' | 'mm/dd/yyyy' | 'yyyy-mm-dd';
export type CurrencyCode = 'EUR' | 'USD' | 'GBP';

export interface UserAddress {
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  isDefault?: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  addresses: UserAddress[];
  preferredLanguage: PreferredLanguage;
  timezone: string;
  dateFormat: DateFormat;
  currency: CurrencyCode;
  taxId?: string;
  isActive: boolean;
  marketingEmailsEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
  token: string;
  accessToken: string;
  refreshToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UpdateUserRequest {
  name?: string;
  phone?: string;
  isActive?: boolean;
  role?: UserRole;
}

export interface UsersQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole;
  isActive?: boolean;
}
