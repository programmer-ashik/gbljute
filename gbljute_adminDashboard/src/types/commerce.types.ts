export type UnitType = 'piece' | 'set' | 'dozen';
export type DesignPosition = 'front' | 'back' | 'side' | 'handle';
export type QuotationStatus = 'draft' | 'pending' | 'reviewed' | 'sent' | 'approved' | 'rejected';

export interface BoxSize {
  length: number;
  width: number;
  height: number;
}

export interface ContainerCapacity {
  twentyFoot: number;
  fortyFoot: number;
}

export interface DesignFile {
  url: string;
  kind: 'svg' | 'png' | 'ai' | 'pdf';
  name?: string;
}

export interface DesignTemplate {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  previewImage?: string;
  designFiles: DesignFile[];
  colors: string[];
  positions: DesignPosition[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface QuotationClient {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  address?: string;
  taxId?: string;
}

export interface QuotationItem {
  product: string | { _id: string; name?: string; itemCode?: string; images?: unknown[] };
  name: string;
  itemCode?: string;
  quantity: number;
  unitType: UnitType;
  unitPrice: number;
  lineTotal: number;
  cbmPerUnit: number;
  lineCbm: number;
  notes?: string;
}

export interface Quotation {
  _id: string;
  quotationNumber: string;
  client: QuotationClient;
  items: QuotationItem[];
  subtotal: number;
  totalCbm: number;
  total: number;
  notes?: string;
  status: QuotationStatus;
  validUntil?: string;
  pdfUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  _id: string;
  cataloguePdfTemplate?: { coverTitle: string; coverSubtitle: string; introduction: string; serviceTitle: string; serviceText: string; backTitle: string; backText: string; backContactLine: string; backLinkLabel: string; selectedCategories: string[]; accentColor: string };
  businessMode: { b2b: boolean; b2c: boolean };
  /** Who can see prices: approved trade buyers only, or everyone. */
  pricing?: { visibility: 'approved' | 'public' };
  container: {
    twentyFoot: BoxSize;
    fortyFoot: BoxSize;
    /** 40′ high cube; older saved settings may not have it yet. */
    fortyHighCube?: BoxSize;
    freeSpacePct: number;
    /** Maximum cargo weight per container, kg. */
    payloadKg?: { twentyFoot: number; fortyFoot: number; fortyHighCube: number };
  };
  quotation: {
    prefix: string;
    autoGenerate: boolean;
    validDays: number;
  };
  importConfig?: {
    defaultShippingMethod: 'sea' | 'air' | 'rail';
    defaultContainer: 'twentyFoot' | 'fortyFoot';
    currency: 'USD' | 'EUR';
  };
  emailConfig?: {
    quotationSubject: string;
    quotationTemplate: string;
    adminEmail: string;
  };
  fxRates?: {
    usdtToEur: number;
    usdPerEur: number;
    gbpPerEur: number;
    usdtWalletAddress?: string;
    updatedAt?: string;
  };
  quotationPdfTemplate?: {
    companyName: string;
    logoUrl: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    taxId: string;
    documentTitle: string;
    incoterms: string;
    currencyNote: string;
    paymentTerms: string;
    leadTime: string;
    bankName: string;
    bankAccount: string;
    bankSwift: string;
    bankIban: string;
    showBankDetails: boolean;
    terms: string;
    footerNote: string;
    preparedBy: string;
    accentColor: string;
  };
}

export interface DutyRate {
  hsCode: string;
  dutyPercentage: number;
  description?: string;
}

export interface ImportCostConfig {
  _id: string;
  freeSpacePercentage: number;
  defaultCurrency: 'USD' | 'EUR';
  vatRate: number;
  customsDutyRates: DutyRate[];
  insurancePercentage: number;
  handlingFee: number;
  documentationFee: number;
  agentCommission: number;
  seaFreightTwenty: number;
  seaFreightForty: number;
  airFreightPerCbm: number;
  railFreightPerCbm: number;
}
