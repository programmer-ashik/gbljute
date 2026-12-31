export type Language = 'en' | 'es' | 'nl' | 'de' | 'ar';
export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'USDT';
export type ProductSize = 'S' | 'M' | 'L' | 'XL' | 'ONE';
export type DiscountType = 'percentage' | 'flat' | 'none';
export type UserRole = 'customer' | 'admin' | 'vendor' | 'super_admin';
export type PaymentMethod =
  | 'card'
  | 'paypal'
  | 'cod'
  | 'klarna'
  | 'ideal'
  | 'bancontact'
  | 'usdt';
export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
}

export interface LocalizedText {
  en: string;
  es: string;
  nl?: string;
  de?: string;
  ar?: string;
}

export interface ProductTranslation {
  name: string;
  description: string;
  specifications?: string;
  manufacturer?: string;
  materials?: string;
}

export interface ProductVariant {
  size: ProductSize;
  sizeName?: LocalizedText;
  color: string;
  colorName?: LocalizedText;
  colorHex?: string;
  weight?: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  dimensions?: string;
  title?: LocalizedText;
  description?: LocalizedText;
  specifications?: LocalizedText;
  manufacturer?: LocalizedText;
  materials?: LocalizedText;
  stock: number;
  price: number;
  sku: string;
  images?: Array<string | ProductImage>;
  isPrimary?: boolean;
}

export interface ColorGallery {
  color: string;
  images: ProductImage[];
}

export interface VolumeTier {
  minQty: number;
  maxQty: number | null;
  discountPct: number;
  unitPrice?: number | null;
}

export interface BoxPricing {
  unitsPerBox: number;
  extraDiscountPct: number;
}

export interface CustomizationSide {
  key: string;
  label: LocalizedText;
  extraPrice: number;
}

export type CustomizationModule =
  | 'size' | 'colour' | 'material' | 'parts' | 'print' | 'template' | 'attachment' | 'requirement' | 'proposal';

/** One choice buyers can pick. extraPrice is only sent to buyers who may see prices. */
export interface CustomizationChoice {
  key: string;
  label: Partial<Record<Language, string>>;
  hex?: string;
  extraPrice?: number | null;
}

export interface CustomizationPartOption {
  key: string;
  label: Partial<Record<Language, string>>;
  choices: CustomizationChoice[];
}

export interface ProductCustomization {
  enabled: boolean;
  moq: number;
  brandedSurcharge: number;
  sides?: CustomizationSide[];
  preset?: 'jute-bag' | 'seagrass' | 'jute-rug' | 'custom';
  modules?: CustomizationModule[];
  colours?: CustomizationChoice[];
  materials?: CustomizationChoice[];
  parts?: CustomizationPartOption[];
  printOptionKeys?: string[];
  sizeLimits?: { minCm?: number | null; maxCm?: number | null };
  estimateEnabled?: boolean;
}

/** A print or finish method from the shared list. */
export interface PrintOption {
  key: string;
  label: Partial<Record<Language, string>>;
  extraPrice?: number | null;
}

export interface UploadedFile {
  url: string;
  name?: string;
}

type SpecLabel = Partial<Record<Language, string>>;

/**
 * A buyer's customization of one BOQ line. The labels are copies for display;
 * the server checks the keys against the product and keeps its own copy.
 */
export interface CustomSpec {
  size?: { length?: number; width?: number; height?: number; note?: string };
  colour?: { key?: string; label?: SpecLabel; hex?: string; other?: string };
  material?: { key?: string; label?: SpecLabel; other?: string };
  parts?: Array<{ part: string; partLabel?: SpecLabel; choice?: string; label?: SpecLabel; other?: string }>;
  print?: { method: string; label?: SpecLabel; other?: string; sides?: string[]; logo?: UploadedFile; mockupUrl?: string };
  template?: { id: string; previewUrl?: string };
  attachments?: UploadedFile[];
  requirement?: string;
  proposalPrice?: number;
}

export interface ProductImage {
  url: string;
  altText: LocalizedText;
  color?: string;
}

export interface ProductSeo {
  metaTitle: LocalizedText;
  metaDescription: LocalizedText;
  keywords: string[];
  canonicalUrl?: string;
}

export interface ProductDiscount {
  type: DiscountType;
  value: number;
  discountPrice: number;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
}

export type ProductShape = 'round' | 'box' | 'bag' | 'flat';

export type ProductRef =
  | string
  | {
      _id: string;
      name?: string;
      slug?: string;
      localizedName?: string;
      translations?: Category['translations'];
    };

export interface Product {
  _id: string;
  name: string;
  slug: string;
  slugPath?: string;
  description: string;
  sku?: string;
  itemCode?: string;
  isCustomizable?: boolean;
  unitType?: 'piece' | 'set' | 'dozen';
  /** What one set contains (only when unitType is 'set'). */
  setContents?: SetContents | null;
  /** Fabric weight in g/m², when the admin has set one. */
  gsm?: number;
  /** How the size is shown; empty = from the category (see utils/productShape). */
  shape?: ProductShape | null;
  cbmPerUnit?: number;
  dimensions?: string;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weight?: number;
  primaryMeasure?: 'size' | 'weight';
  boxSize?: { length: number; width: number; height: number };
  unitsPerBox?: number;
  /** Cartons the buyer can choose from (set by the admin). */
  cartonOptions?: CartonOption[];
  containerCapacity?: { twentyFoot: number; fortyFoot: number };
  isB2B?: boolean;
  isB2C?: boolean;
  minimumOrderQty?: number;
  hsCode?: string;
  countryOfOrigin?: string;
  category: ProductRef;
  subcategory?: ProductRef | null;
  categoryName?: string;
  categorySlug?: string;
  localizedName?: string;
  basePrice: number;
  discountPrice?: number;
  stock: number;
  variants: ProductVariant[];
  images: Array<string | ProductImage>;
  colorGalleries?: ColorGallery[];
  volumeTiers?: VolumeTier[];
  boxPricing?: BoxPricing;
  customization?: ProductCustomization;
  seo?: ProductSeo;
  averageRating: number;
  totalReviews: number;
  isActive: boolean;
  isFeatured: boolean;
  salesCount?: number;
  isNewArrival?: boolean;
  discount?: ProductDiscount;
  specifications?: LocalizedText;
  manufacturer?: LocalizedText;
  materials?: LocalizedText;
  translations?: {
    title?: LocalizedText;
    description?: LocalizedText;
    seoTitle?: LocalizedText;
    en?: ProductTranslation;
    es?: ProductTranslation;
    nl?: ProductTranslation;
    de?: ProductTranslation;
    ar?: ProductTranslation;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ProductsQueryParams {
  page?: number;
  limit?: number;
  category?: string;
  subcategory?: string;
  search?: string;
  itemCode?: string;
  minPrice?: number;
  maxPrice?: number;
  discountActive?: boolean;
  isCustomizable?: boolean;
  isB2B?: boolean;
  isB2C?: boolean;
  lang?: Language;
}

export interface CategoryTranslation {
  name: string;
  description: string;
}

export interface Category {
  _id: string;
  name: string;
  slug: string;
  description: string;
  parentCategory?: string | null;
  icon?: string;
  image?: string;
  localizedName?: string;
  translations?: {
    en: CategoryTranslation;
    es: CategoryTranslation;
    nl?: CategoryTranslation;
    de?: CategoryTranslation;
    ar?: CategoryTranslation;
  };
  isActive: boolean;
  sortOrder: number;
  productCount?: number;
  subCategoryCount?: number;
  children?: Category[];
}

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
  preferredLanguage: Language;
  currency: CurrencyCode;
  taxId?: string;
  companyName?: string;
  country?: string;
  vatNumber?: string;
  eoriNumber?: string;
  /** Missing on accounts made before the price lock; those count as approved. */
  buyerStatus?: BuyerStatus;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BuyerStatus = 'pending' | 'approved' | 'rejected';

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

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
  companyName?: string;
  country?: string;
  vatNumber?: string;
  eoriNumber?: string;
}

export interface CartItemVariant {
  sku: string;
  size: ProductSize;
  color: string;
  weight?: number;
  customization?: 'blank' | 'branded';
  customizationSides?: string[];
}

export interface CatalogRef {
  _id: string;
  name?: string;
  sku?: string;
  images?: Array<string | ProductImage>;
}

export interface CartItem {
  /** Line id; older carts may not have one yet (use the SKU then). */
  lineId?: string;
  product: string | CatalogRef;
  variant: CartItemVariant;
  quantity: number;
  price: number;
}

export interface Cart {
  _id: string;
  user: string;
  items: CartItem[];
  lastActivity: string;
  isAbandoned: boolean;
}

export interface AddCartItemRequest {
  productId: string;
  quantity: number;
  variant: CartItemVariant;
}

export interface LocalCartItem {
  productId: string;
  name: string;
  image?: string;
  price: number;
  quantity: number;
  variant: CartItemVariant;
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

export interface OrderItem {
  product: string | CatalogRef;
  name: string;
  variant: CartItemVariant;
  quantity: number;
  price: number;
}

export interface Order {
  _id: string;
  orderNumber: string;
  items: OrderItem[];
  shippingAddress: ShippingAddress;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency?: CurrencyCode;
  subtotal: number;
  shippingCost: number;
  tax: number;
  discount: number;
  total: number;
  statusLabel?: string;
  createdAt: string;
  updatedAt?: string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
  partiallyFulfilled?: boolean;
  /** Buyer-safe history: dates and statuses only. */
  timeline?: OrderTimelineEntry[];
}

export interface OrderTimelineEntry {
  type: 'created' | 'status' | 'tracking' | 'refunded';
  status?: OrderStatus;
  at: string;
}

export interface CreateOrderRequest {
  shippingAddress: ShippingAddress;
  shippingCost?: number;
  paymentMethod?: PaymentMethod;
  vatId?: string;
  currency?: CurrencyCode;
}

export interface WholesaleInquiryRequest {
  company: string;
  contactName: string;
  email: string;
  phone?: string;
  country: string;
  vatId?: string;
  estimatedVolume?: string;
  message: string;
}

export interface CookieConsent {
  necessary: true;
  analytics: boolean;
  marketing: boolean;
  updatedAt: string;
}

export interface Wishlist {
  _id: string;
  products: Array<string | CatalogRef>;
}

export interface PaymentIntentResponse {
  clientSecret: string | null;
  amount: number;
  currency: CurrencyCode;
  amountDisplay?: number;
  walletAddress?: string;
  rate?: number;
}

export interface ReviewUser {
  _id?: string;
  name?: string;
}

export interface ProductReview {
  _id: string;
  user: string | ReviewUser;
  product: string;
  rating: number;
  comment?: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
}

export interface CmsNavItem {
  _id: string;
  label: string;
  href: string;
  openInNewTab?: boolean;
}

export interface CmsBanner {
  _id: string;
  image: string;
  leftImage?: string;
  leftBottomImage?: string;
  leftTopHref?: string;
  leftBottomHref?: string;
  tabletImage?: string;
  mobileImage?: string;
  layout?: {
    desktopHeight: number; tabletHeight: number; mobileCardHeight: number;
    desktopWidth: number; tabletWidth: number; mobileWidth: number;
    leftColumnWidth: number; gap: number; autoplayMs: number;
    showArrows: boolean; showDots: boolean;
  };
  appearance?: {
    showCopy: boolean;
    titleSize: number; tabletTitleSize: number; mobileTitleSize: number;
    subtitleSize: number; mobileSubtitleSize: number;
    titleColor: string; subtitleColor: string; kickerColor: string;
    buttonBackground: string; buttonColor: string; secondaryButtonColor: string;
    overlayOpacity: number; contentX: number; contentY: number;
    buttonX: number; buttonY: number;
    textAlign: 'left' | 'center' | 'right'; imageFit: 'cover' | 'contain';
    imagePositionX: number; imagePositionY: number;
  };
  title: string;
  subtitle: string;
  kicker: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface CmsCertificate {
  _id: string;
  image: string;
  title: string;
  issuer: string;
  description: string;
}

export interface CmsCatalogueRailItem {
  _id: string;
  image: string;
  /** Optional phone image (under 640px wide); falls back to image. */
  mobileImage?: string;
  title: string;
  subtitle: string;
  href: string;
}

export interface CmsPartner {
  _id: string;
  image: string;
  name: string;
  href: string;
}

export interface CmsBlog {
  _id: string;
  slug: string;
  image: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt?: string | null;
}

export interface CmsContact {
  phones: Array<{ label: string; number: string; href: string }>;
  emails: Array<{ label: string; address: string }>;
  addresses: Array<{ title: string; lines: string }>;
}

export interface CmsPublicContent {
  logo: { url: string; alt: string };
  /** Languages enabled in the admin dashboard for the storefront switcher. */
  activeLanguages?: Language[];
  contact: CmsContact;
  nav: CmsNavItem[];
  socialLinks?: Array<{ platform: 'instagram' | 'youtube' | 'facebook' | 'linkedin'; url: string }>;
  banners: CmsBanner[];
  catalogueRail: CmsCatalogueRailItem[];
  certificates: CmsCertificate[];
  partners: CmsPartner[];
  blogs: CmsBlog[];
}

export type UnitType = 'piece' | 'set' | 'dozen';

export interface AppSettings {
  businessMode: { b2b: boolean; b2c: boolean };
  /** Print and finish methods for customizable products (active ones only). */
  printOptions?: PrintOption[];
  /** How quotation totals treat freight and import costs. */
  importCostMode?: ImportCostMode;
  /** Who sees wholesale prices. The server enforces it; this only picks the right message. */
  pricing?: { visibility: 'approved' | 'public' };
  container: {
    twentyFoot: { length: number; width: number; height: number };
    fortyFoot: { length: number; width: number; height: number };
    fortyHighCube?: { length: number; width: number; height: number };
    freeSpacePct: number;
    /** Maximum cargo weight per container, kg. */
    payloadKg?: { twentyFoot: number; fortyFoot: number; fortyHighCube: number };
  };
  quotation: { prefix: string; autoGenerate: boolean; validDays: number };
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
}

export interface DesignTemplate {
  _id: string;
  name: string;
  description?: string;
  category?: string;
  previewImage?: string;
  designFiles?: Array<{ url: string; kind: string; name?: string }>;
  colors: string[];
  positions: Array<'front' | 'back' | 'side' | 'handle'>;
  isActive: boolean;
}

/** The configuration a quote line was added with (variant and customization). */
export interface QuoteDraftVariant {
  sku?: string;
  size?: ProductSize;
  sizeName?: Partial<Record<Language, string>>;
  color?: string;
  colorName?: Partial<Record<Language, string>>;
  weight?: number;
  customization?: 'blank' | 'branded';
  customizationSides?: string[];
  /** Labels of the chosen print sides, per language, for display only. */
  sideNames?: Partial<Record<Language, string[]>>;
}

/** What the server stores per quotation line: the configuration, no translations. */
export interface QuotationItemVariant {
  sku?: string;
  size?: string;
  color?: string;
  weight?: number;
  customization?: 'blank' | 'branded';
  customizationSides?: string[];
}

export interface QuoteDraftItem {
  /**
   * One line per product configuration: product + variant + customization. Older saved
   * drafts have no key; they use the product id (see quoteLineKey).
   */
  key?: string;
  productId: string;
  /** Name in the language it was added in; `names` holds every language we know. */
  name: string;
  names?: Partial<Record<Language, string>>;
  variant?: QuoteDraftVariant;
  /** What the buyer customized on this line (sent with the RFQ). */
  customSpec?: CustomSpec;
  /** Modules shown on this line, for the badges in the BOQ. */
  customizedModules?: CustomizationModule[];
  /** Customized lines without a price rule: the team quotes the price. */
  priceOnRequest?: boolean;
  /** Copy of the product's set contents when it is sold as a set. */
  setContents?: SetContents;
  itemCode?: string;
  quantity: number;
  unitType: UnitType;
  nativeUnitType?: UnitType;
  unitPrice: number;
  cbmPerUnit: number;
  image?: string;
  containerCapacity?: { twentyFoot: number; fortyFoot: number };
  boxSize?: { length: number; width: number; height: number };
  unitsPerBox?: number;
  cartonWeightKg?: number;
  minimumOrderQty?: number;
  /** Carton the buyer chose; its size, pieces and weight are copied into the fields above. */
  cartonKey?: string;
  cartonLabel?: PartialText;
  /** Set once boxSize is known to be a real carton; older drafts could hold the product's own size. */
  packingChecked?: boolean;
}

export type SetPieceName = 'large' | 'medium' | 'small' | 'extraSmall' | 'piece' | 'custom';

export interface SetPiece {
  name: SetPieceName;
  /** Admin's own wording when name is 'custom'. */
  label?: string;
  quantity: number;
  widthCm?: number;
  heightCm?: number;
  depthCm?: number;
  weightKg?: number;
}

export interface SetContents {
  nested: boolean;
  pieces: SetPiece[];
}


/** Any subset of languages (carton and port labels). */
export type PartialText = Partial<Record<Language, string>>;

/** A carton a product ships in. Buyers pick one; they cannot enter their own size. */
export interface CartonOption {
  key: string;
  label?: PartialText;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  pcsPerCarton: number;
  grossWeightKg?: number | null;
  isDefault?: boolean;
}

export type ImportCostMode = 'buyer' | 'admin-rates';
export type PortChargeBasis = 'shipment' | 'cbm' | 'carton' | 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';
export type ContainerPlanType = 'lcl' | 'twentyFoot' | 'fortyFoot' | 'fortyHighCube';

export interface ContainerPlan {
  type: ContainerPlanType;
  count: number;
}

/** A loading port as the website sees it. Amounts are left out for visitors who cannot see prices. */
export interface PublicPort {
  _id: string;
  name: string;
  code?: string;
  city?: string;
  country: string;
  currency: 'EUR' | 'USD';
  note?: PartialText;
  isDefault: boolean;
  charges: Array<{ label: PartialText; basis: PortChargeBasis; amount?: number }>;
}

/** Reviewed admin rates, present only when the admin chose "Use my rates". */
export interface PublicImportRates {
  importCostMode: ImportCostMode;
  rates: {
    currency: 'EUR' | 'USD';
    seaFreightTwenty: number;
    seaFreightForty: number;
    insurancePercentage: number;
    vatRate: number;
    handlingFee: number;
    documentationFee: number;
  } | null;
}
