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

export type BuyerStatus = 'pending' | 'approved' | 'rejected';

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
  companyName?: string;
  country?: string;
  vatNumber?: string;
  eoriNumber?: string;
  /** Missing on accounts created before the price lock: those count as approved. */
  buyerStatus?: BuyerStatus;
  buyerReviewedAt?: string;
  buyerReviewNote?: string;
  twoFactorEnabled?: boolean;
  twoFactorEnabledAt?: string;
  /** Staff only: id of the staff role. Admins without one have full access. */
  staffRole?: string | null;
  invitedAt?: string;
  invitationAcceptedAt?: string;
  /** Sent with sign-in and /users/me: what this account may do in the admin panel. */
  permissions?: Permission[];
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

/** Returned instead of a session when the account has two-factor sign-in on. */
export interface TwoFactorChallenge {
  twoFactorRequired: true;
  challengeToken: string;
}

export interface TwoFactorStatus {
  enabled: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export interface TwoFactorSetup {
  secret: string;
  otpauthUrl: string;
  qrDataUrl: string;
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
  buyerStatus?: BuyerStatus;
  staff?: boolean;
}

export type PermissionArea =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'quotations'
  | 'suppliers'
  | 'customers'
  | 'reviews'
  | 'content'
  | 'settings'
  | 'staff';
export type PermissionLevel = 'view' | 'edit';
export type Permission = `${PermissionArea}:${PermissionLevel}`;

export interface PermissionAreaInfo {
  key: PermissionArea;
  label: string;
  description: string;
  levels: PermissionLevel[];
}

export interface StaffRole {
  _id: string;
  name: string;
  description: string;
  permissions: Permission[];
  memberCount: number;
  updatedAt?: string;
}
