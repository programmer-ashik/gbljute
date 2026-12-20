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
