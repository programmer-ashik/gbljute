/** Factories and price requests (purchase side; never shown to buyers). */

export interface Supplier {
  _id: string;
  name: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  country: string;
  categories: Array<{ _id: string; name: string; slug: string } | string>;
  notes?: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierInput {
  name: string;
  contactName?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  address?: string;
  country?: string;
  categories?: string[];
  notes?: string;
  active?: boolean;
}

export type PriceRequestStatus = 'draft' | 'sent' | 'closed';

export interface PriceRequestLine {
  _id: string;
  product: string;
  sku?: string;
  refCode: string;
  name: string;
  photo?: string;
  material?: string;
  sizeText?: string;
  colour?: string;
  setText?: string;
  printFinish?: string;
  packing?: string;
  note?: string;
  chosenSupplier?: string;
  chosenSupplierName?: string;
  chosenAt?: string;
}

export interface PriceRequestSupplier {
  supplier: string;
  name: string;
  downloadedAt?: string;
}

export interface PriceRequest {
  _id: string;
  number: string;
  title: string;
  status: PriceRequestStatus;
  currency: 'USD';
  incoterm: 'FOB';
  portName: string;
  tiers: number[];
  deadline?: string;
  replyTo?: string;
  packing?: string;
  notes?: string;
  lines: PriceRequestLine[];
  suppliers: PriceRequestSupplier[];
  sentAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type PriceRequestSummary = Omit<PriceRequest, 'lines'> & { lineCount: number };

export interface PriceRequestLineInput {
  productId: string;
  sku?: string;
  printFinish?: string;
  packing?: string;
  note?: string;
}

export interface PriceRequestInput {
  title: string;
  portName?: string;
  tiers?: number[];
  deadline?: string | null;
  replyTo?: string;
  packing?: string;
  notes?: string;
  lines?: PriceRequestLineInput[];
  supplierIds?: string[];
}

export interface PriceRequestProductOption {
  productId: string;
  itemCode?: string;
  name: string;
  photo?: string;
  sizeText?: string;
  variants: Array<{ sku: string; label: string; sizeText?: string; colour?: string }>;
}

/** A factory's answer for one line. Empty fields are left out. */
export interface ReplyLineValues {
  prices: Array<{ qty: number; price: number }>;
  moq?: number;
  leadTimeDays?: number;
  samplePrice?: number;
  sampleDays?: number;
  pcsPerCarton?: number;
  cartonLengthCm?: number;
  cartonWidthCm?: number;
  cartonHeightCm?: number;
  cartonGrossKg?: number;
  monthlyCapacity?: number;
  validUntil?: string;
  remarks?: string;
}

export interface PriceRequestReply {
  _id: string;
  request: string;
  supplier: string;
  supplierName: string;
  round: number;
  source: 'excel' | 'manual';
  fileName?: string;
  warnings: string[];
  lines: Array<ReplyLineValues & { line: string }>;
  createdAt: string;
}

export interface ReplyPreview {
  lines: Array<ReplyLineValues & { lineId: string }>;
  warnings: string[];
  missing: number;
  unknown: number;
  total: number;
}

export interface ManualReplyLine extends Omit<ReplyLineValues, 'validUntil'> {
  lineId: string;
  validUntil?: string | null;
}

export interface CostChoice {
  lineId: string;
  supplierId: string;
  useCarton?: boolean;
}

export interface SaveChoicesResult {
  saved: number;
  cartonsAdded: number;
  notes: string[];
}

export interface PurchaseCost extends ReplyLineValues {
  _id: string;
  product: string;
  sku?: string;
  refCode: string;
  name: string;
  supplier: string;
  supplierName: string;
  request: string;
  requestNumber: string;
  round: number;
  currency: 'USD';
  incoterm: 'FOB';
  portName: string;
  createdAt: string;
}
