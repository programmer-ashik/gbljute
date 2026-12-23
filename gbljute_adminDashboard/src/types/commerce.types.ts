export type UnitType = 'piece' | 'set' | 'dozen';
export type DesignPosition = 'front' | 'back' | 'side' | 'handle';
export type QuotationStatus =
  | 'draft'
  | 'new'
  | 'in-review'
  | 'quoted'
  | 'negotiating'
  | 'accepted'
  | 'sample'
  | 'order'
  | 'declined'
  | 'expired';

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

type SpecLabel = { en: string; es?: string; nl?: string; de?: string; ar?: string };
export interface UploadedFile {
  url: string;
  name?: string;
}

/** A buyer's customization of one quote line, as the server checked and stored it. */
export interface QuotationCustomSpec {
  size?: { length?: number; width?: number; height?: number; note?: string };
  colour?: { key?: string; label?: SpecLabel; hex?: string; other?: string };
  material?: { key?: string; label?: SpecLabel; other?: string };
  parts?: Array<{ part: string; partLabel?: SpecLabel; choice?: string; label?: SpecLabel; other?: string }>;
  print?: { method: string; label?: SpecLabel; other?: string; sides: string[]; logo?: UploadedFile; mockupUrl?: string };
  template?: { id: string; previewUrl?: string };
  attachments?: UploadedFile[];
  requirement?: string;
  proposalPrice?: number;
}

export type QuotationPriceSource = 'system' | 'estimate' | 'on-request' | 'staff';

export interface QuotationItem {
  lineId?: string;
  product: string | { _id: string; name?: string; itemCode?: string; images?: unknown[] };
  name: string;
  itemCode?: string;
  image?: string;
  quantity: number;
  unitType: UnitType;
  unitPrice: number;
  lineTotal: number;
  cbmPerUnit: number;
  lineCbm: number;
  notes?: string;
  variant?: { sku?: string; size?: string; color?: string; weight?: number; customization?: 'blank' | 'branded'; customizationSides?: string[] };
  customDesign?: { template?: string; previewUrl?: string; colors?: string[]; position?: string };
  customSpec?: QuotationCustomSpec;
  customizedModules?: string[];
  /** Unit price from the product's rules; missing when the line needs a price from the team. */
  systemEstimate?: number | null;
  /** Missing on lines saved before price sources existed. */
  priceSource?: QuotationPriceSource;
  /** Carton the buyer chose, as the product offered it at the time. */
  carton?: { key: string; label?: LocalizedLabel; lengthCm: number; widthCm: number; heightCm: number; pcsPerCarton: number; grossWeightKg?: number };
  cartons?: number;
  lineWeightKg?: number;
}

type LocalizedLabel = { en?: string; es?: string; nl?: string; de?: string; ar?: string };

/** "buyer": buyers add their own freight and import costs. "admin-rates": the admin's reviewed rates go into totals. */
export type ImportCostMode = 'buyer' | 'admin-rates';

export type PortChargeBasis = 'shipment' | 'cbm' | 'carton' | 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';
export type ContainerPlanType = 'lcl' | 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';

export interface PortCharge {
  label: { en: string; es?: string; nl?: string; de?: string; ar?: string };
  basis: PortChargeBasis;
  amount: number;
}

export interface Port {
  _id: string;
  name: string;
  code?: string;
  city?: string;
  country: string;
  currency: 'EUR' | 'USD';
  charges: PortCharge[];
  note?: LocalizedLabel;
  active: boolean;
  isDefault: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type PortInput = Omit<Port, '_id' | 'createdAt' | 'updatedAt'>;

export interface QuotationPortCharge {
  label: LocalizedLabel | string;
  basis: PortChargeBasis;
  rate: number;
  quantity: number;
  total: number;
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
  designFiles?: UploadedFile[];
  currency?: 'USD' | 'EUR';
  /** Missing on quotations made before the cost setting existed. */
  importCostMode?: ImportCostMode;
  loadingPort?: { portId?: string; name: string; code?: string; city?: string; country: string; currency?: 'EUR' | 'USD'; fxUsdPerEur?: number } | null;
  containerPlan?: { type: ContainerPlanType; count: number } | null;
  portCharges?: QuotationPortCharge[];
  portChargesTotal?: number;
  costBreakdown?: {
    subtotal: number; shippingCost: number; insuranceCost: number; customsDuty: number;
    vatAmount: number; handlingFees: number; agentCommission: number; totalCost: number;
  };
  status: QuotationStatus;
  validUntil?: string;
  pdfUrl?: string;
  /** Site language of the buyer; their emails go out in it. */
  language?: 'en' | 'es' | 'nl' | 'de' | 'ar';
  versions?: QuoteVersion[];
  acceptedVersion?: number;
  acceptedAt?: string;
  proofs?: QuotationProof[];
  samples?: QuotationSample[];
  activity?: QuotationActivity[];
  unreadForStaff?: number;
  unreadForBuyer?: number;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** One round of the negotiation: a quote from staff or a counter from the buyer. */
export interface QuoteVersion {
  _id?: string;
  number: number;
  by: 'staff' | 'buyer';
  status: 'open' | 'countered' | 'superseded' | 'accepted';
  lines: Array<{ lineId: string; quantity: number; unitPrice?: number | null; targetPrice?: number | null }>;
  subtotal?: number;
  total?: number;
  currency?: 'USD' | 'EUR';
  validUntil?: string | null;
  terms?: { payment?: string; leadTime?: string; other?: string };
  note?: string;
  createdAt: string;
}

export type ProofStatus = 'pending' | 'approved' | 'changes-requested';

/** A design proof for one customized line, approved by the buyer before production. */
export interface QuotationProof {
  _id: string;
  lineId: string;
  version: number;
  file: UploadedFile;
  note?: string;
  status: ProofStatus;
  uploadedAt: string;
  decidedAt?: string;
  decisionNote?: string;
}

export type SampleStatus = 'requested' | 'quoted' | 'confirmed' | 'sent' | 'received' | 'cancelled';

export interface QuotationSample {
  _id: string;
  lines: Array<{ lineId: string; quantity: number }>;
  note?: string;
  status: SampleStatus;
  charge?: number | null;
  courierCost?: number | null;
  free?: boolean;
  carrier?: string;
  trackingNumber?: string;
  feedback?: string;
  approved?: boolean | null;
  requestedAt: string;
  updatedAt?: string;
}

export interface QuotationActivity {
  _id?: string;
  at: string;
  by: 'buyer' | 'staff' | 'system';
  type: string;
  detail?: string;
}

export interface QuotationMessage {
  _id: string;
  author: 'buyer' | 'staff';
  authorName?: string;
  body: string;
  attachments: UploadedFile[];
  createdAt: string;
}

export interface PrintOption {
  key: string;
  label: { en: string; es?: string; nl?: string; de?: string; ar?: string };
  /** Extra price per unit; null when there is no price rule. */
  extraPrice?: number | null;
  active: boolean;
}

export interface AppSettings {
  _id: string;
  /** Print and finish methods for customizable products. */
  printOptions?: PrintOption[];
  /** How quotation totals treat freight and import costs. */
  importCostMode?: ImportCostMode;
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
  /** Set when an admin last saved the rates; rates are only used after that. */
  ratesReviewedAt?: string | null;
}
