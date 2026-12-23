import type { BuyerQuotationStatus } from '@/i18n/quotations';
import type { ContainerPlanType, CustomSpec, CustomizationModule, PartialText, QuotationItemVariant, UnitType, UploadedFile } from './index';

/** A quotation as the buyer's account sees it (the server removes staff-only fields). */
export interface BuyerQuotation {
  _id: string;
  quotationNumber: string;
  status: BuyerQuotationStatus;
  currency?: 'USD' | 'EUR';
  client: { name: string; email: string; company?: string };
  items: BuyerQuotationLine[];
  subtotal: number;
  total: number;
  totalCbm: number;
  importCostMode?: 'buyer' | 'admin-rates';
  loadingPort?: { name: string; code?: string; country: string } | null;
  containerPlan?: { type: ContainerPlanType; count: number } | null;
  portChargesTotal?: number;
  notes?: string;
  validUntil?: string;
  versions?: BuyerQuoteVersion[];
  acceptedVersion?: number | null;
  acceptedAt?: string | null;
  proofs?: BuyerProof[];
  samples?: BuyerSample[];
  unreadForBuyer?: number;
  /** Set when the viewer may not see prices yet. */
  pricesHidden?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BuyerQuotationLine {
  lineId?: string;
  product: string | { _id: string };
  name: string;
  itemCode?: string;
  image?: string;
  quantity: number;
  unitType: UnitType;
  unitPrice?: number;
  lineTotal?: number;
  priceSource?: 'system' | 'estimate' | 'on-request' | 'staff';
  variant?: QuotationItemVariant;
  customSpec?: CustomSpec;
  customizedModules?: CustomizationModule[];
  carton?: { key: string; label?: PartialText };
}

export interface BuyerQuoteVersion {
  number: number;
  by: 'staff' | 'buyer';
  status: 'open' | 'countered' | 'superseded' | 'accepted';
  lines: Array<{ lineId: string; quantity: number; unitPrice?: number | null; targetPrice?: number | null }>;
  subtotal?: number;
  total?: number;
  validUntil?: string | null;
  terms?: { payment?: string; leadTime?: string; other?: string };
  note?: string;
  createdAt: string;
}

export interface BuyerProof {
  _id: string;
  lineId: string;
  version: number;
  file: UploadedFile;
  note?: string;
  status: 'pending' | 'approved' | 'changes-requested';
  uploadedAt: string;
  decidedAt?: string;
  decisionNote?: string;
}

export interface BuyerSample {
  _id: string;
  lines: Array<{ lineId: string; quantity: number }>;
  note?: string;
  status: 'requested' | 'quoted' | 'confirmed' | 'sent' | 'received' | 'cancelled';
  charge?: number | null;
  courierCost?: number | null;
  free?: boolean;
  carrier?: string;
  trackingNumber?: string;
  feedback?: string;
  approved?: boolean | null;
  requestedAt: string;
}

export interface QuotationThreadMessage {
  _id: string;
  author: 'buyer' | 'staff';
  authorName?: string;
  body: string;
  attachments: UploadedFile[];
  createdAt: string;
}

export interface ReorderLine {
  product: string;
  name: string;
  quantity: number;
  unitType: UnitType;
  variant?: QuotationItemVariant;
  customSpec?: CustomSpec;
  cartonKey?: string;
  available: boolean;
  issues: Array<'PRODUCT_UNAVAILABLE' | 'VARIANT_UNAVAILABLE' | 'CARTON_UNAVAILABLE' | 'CUSTOMIZATION_CHANGED'>;
}
