import { DEFAULT_PRINT_OPTIONS } from "../constants/customization.js";
import mongoose, { Schema, Document } from "mongoose";
import { DEFAULT_CONTAINER_CONFIG, type ContainerDims } from "../utils/container.js";

export interface IBusinessMode {
  b2b: boolean;
  b2c: boolean;
}

export interface IQuotationConfig {
  prefix: string;
  autoGenerate: boolean;
  validDays: number;
}

export interface IContainerSettings {
  twentyFoot: ContainerDims;
  fortyFoot: ContainerDims;
  fortyHighCube?: ContainerDims;
  freeSpacePct: number;
  payloadKg?: { twentyFoot: number; fortyFoot: number; fortyHighCube: number };
}

export interface IImportLiteConfig {
  defaultShippingMethod: "sea" | "air" | "rail";
  defaultContainer: "twentyFoot" | "fortyFoot";
  currency: "USD" | "EUR";
}

export interface IEmailConfig {
  quotationSubject: string;
  quotationTemplate: string;
  adminEmail: string;
}

export interface IQuotationPdfTemplate {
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
}

export interface ICataloguePdfTemplate {
  coverTitle: string;
  coverSubtitle: string;
  introduction: string;
  serviceTitle: string;
  serviceText: string;
  backTitle: string;
  backText: string;
  backContactLine: string;
  backLinkLabel: string;
  selectedCategories: string[];
  accentColor: string;
}

export interface ICatalogueSettings {
  cover: { yearLabel: string; mainTitle: string; subtitle: string; heroImage: string; leftDecorImage: string; rightDecorImage: string; footerBrand: string; footerEmail: string; footerAddress: string };
  overview: { blocks: { titleHighlight: string; titleRest: string; description: string; image: string; bgVariant: "cream" | "sand" }[] };
  reader: { collectionImage: string; overviewImage: string; backgroundImage: string; backgroundColor: string; pageColor: string; textColor: string; textSize: number; fontFamily: "serif" | "sans" | "mono"; header: string; footer: string; overlays: { page: string; text: string; x: number; y: number; size: number; bold: boolean }[]; productsPerPage: 1 | 2 | 4; groupVariants: boolean; showAddToQuote: boolean; logoImage: string };
  contactPage: { title: string; subtitle: string; email: string; phone: string; website: string; address: string; secondaryInfo: string; bannerImage: string };
}

export const defaultCatalogueSettings = (): ICatalogueSettings => ({
  cover: { yearLabel: "", mainTitle: "E-Catalogue", subtitle: "Jute and seagrass collection", heroImage: "", leftDecorImage: "", rightDecorImage: "", footerBrand: "GBL JUTE · NATURAL FIBER", footerEmail: "", footerAddress: "" },
  overview: { blocks: [] },
  reader: { collectionImage: "", overviewImage: "", backgroundImage: "", backgroundColor: "#fbf9f5", pageColor: "#f4efe6", textColor: "#000000", textSize: 12, fontFamily: "serif", header: "", footer: "", overlays: [], productsPerPage: 1, groupVariants: false, showAddToQuote: false, logoImage: "" },
  contactPage: { title: "Let's create together", subtitle: "Contact our team to discuss the products and specifications for your project.", email: "", phone: "", website: "gbljute.com", address: "", secondaryInfo: "", bannerImage: "" },
});

export const defaultCataloguePdfTemplate = (): ICataloguePdfTemplate => ({
  coverTitle: "E-Catalogue",
  coverSubtitle: "Jute and seagrass collection",
  introduction: "Explore the published product families and their available specifications.",
  serviceTitle: "Product options and customisation",
  serviceText: "Contact our team to discuss product options and customisation. Final specifications and feasibility are confirmed before quotation.",
  backTitle: "Let's create together",
  backText: "Contact our team to discuss the products and specifications for your project.",
  backContactLine: "GBL Jute · Product enquiries",
  backLinkLabel: "Contact us",
  selectedCategories: ["bags", "tote-bags", "rugs", "seagrass-home-decor", "jute-home-decor"],
  accentColor: "#223b33",
});

export interface IFxRates {
  /** EUR received for 1 USDT. */
  usdtToEur: number;
  usdPerEur: number;
  gbpPerEur: number;
  usdtWalletAddress: string;
  updatedAt?: Date;
}

/** Who can see prices on the public website and in the API. */
export type PriceVisibility = "approved" | "public";

export interface IPricingSettings {
  visibility: PriceVisibility;
}

export interface IPrintOption {
  key: string;
  label: { en: string; es?: string; nl?: string; de?: string; ar?: string };
  /** Extra price per unit; null when there is no price rule (price on request). */
  extraPrice?: number | null;
  active: boolean;
}

export const defaultPrintOptions = (): IPrintOption[] =>
  DEFAULT_PRINT_OPTIONS.map((option) => ({ ...option, label: { ...option.label }, extraPrice: null, active: true }));

export type ImportCostMode = "buyer" | "admin-rates";

export interface IAppSettings extends Document {
  key: string;
  businessMode: IBusinessMode;
  pricing: IPricingSettings;
  container: IContainerSettings;
  quotation: IQuotationConfig;
  importConfig: IImportLiteConfig;
  emailConfig: IEmailConfig;
  quotationPdfTemplate: IQuotationPdfTemplate;
  cataloguePdfTemplate?: ICataloguePdfTemplate;
  catalogueSettings?: ICatalogueSettings;
  /** Set once the starter staff roles were created, so deleting them does not bring them back. */
  staffRolesSeeded?: boolean;
  /** Print and finish methods buyers can pick on customizable products ("Other" is always added). */
  printOptions: IPrintOption[];
  /**
   * How quotations handle import costs. "buyer": totals are FOB plus port charges, buyers add
   * their own costs. "admin-rates": the admin's reviewed freight and import rates are added.
   */
  importCostMode: ImportCostMode;
  fxRates: IFxRates;
  createdAt: Date;
  updatedAt: Date;
  updatedBy?: mongoose.Types.ObjectId;
}

const dimsSchema = new Schema<ContainerDims>(
  {
    length: { type: Number, required: true, min: 1 },
    width: { type: Number, required: true, min: 1 },
    height: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const settingsSchema = new Schema<IAppSettings>(
  {
    key: { type: String, required: true, unique: true, default: "default" },
    businessMode: {
      b2b: { type: Boolean, default: true },
      b2c: { type: Boolean, default: true },
    },
    pricing: {
      visibility: { type: String, enum: ["approved", "public"], default: "approved" },
    },
    container: {
      twentyFoot: { type: dimsSchema, default: () => ({ ...DEFAULT_CONTAINER_CONFIG.twentyFoot }) },
      fortyFoot: { type: dimsSchema, default: () => ({ ...DEFAULT_CONTAINER_CONFIG.fortyFoot }) },
      fortyHighCube: { type: dimsSchema, default: () => ({ ...DEFAULT_CONTAINER_CONFIG.fortyHighCube }) },
      freeSpacePct: { type: Number, default: 20, min: 0, max: 90 },
      payloadKg: {
        twentyFoot: { type: Number, min: 1, default: DEFAULT_CONTAINER_CONFIG.payloadKg.twentyFoot },
        fortyFoot: { type: Number, min: 1, default: DEFAULT_CONTAINER_CONFIG.payloadKg.fortyFoot },
        fortyHighCube: { type: Number, min: 1, default: DEFAULT_CONTAINER_CONFIG.payloadKg.fortyHighCube },
      },
    },
    quotation: {
      prefix: { type: String, default: "QT", trim: true },
      autoGenerate: { type: Boolean, default: true },
      validDays: { type: Number, default: 30, min: 1 },
    },
    importConfig: {
      defaultShippingMethod: { type: String, enum: ["sea", "air", "rail"], default: "sea" },
      defaultContainer: { type: String, enum: ["twentyFoot", "fortyFoot"], default: "twentyFoot" },
      currency: { type: String, enum: ["USD", "EUR"], default: "EUR" },
    },
    emailConfig: {
      quotationSubject: { type: String, default: "Quotation {number} from GBL Jute" },
      quotationTemplate: {
        type: String,
        default:
          "Dear {clientName},\n\nPlease find your quotation {number} attached. It is valid for {validDays} days.\n\nKind regards,\nGBL Jute",
      },
      adminEmail: { type: String, default: "" },
    },
    staffRolesSeeded: { type: Boolean, default: false },
    importCostMode: { type: String, enum: ["buyer", "admin-rates"], default: "buyer" },
    printOptions: {
      type: [
        new Schema<IPrintOption>(
          {
            key: { type: String, required: true, trim: true },
            label: {
              en: { type: String, required: true, trim: true },
              es: { type: String, trim: true, default: "" },
              nl: { type: String, trim: true, default: "" },
              de: { type: String, trim: true, default: "" },
              ar: { type: String, trim: true, default: "" },
            },
            extraPrice: { type: Number, default: null, min: 0 },
            active: { type: Boolean, default: true },
          },
          { _id: false },
        ),
      ],
      default: defaultPrintOptions,
    },
    fxRates: {
      usdtToEur: { type: Number, default: 0.92, min: 0.0001 },
      usdPerEur: { type: Number, default: 1.08, min: 0.0001 },
      gbpPerEur: { type: Number, default: 0.86, min: 0.0001 },
      usdtWalletAddress: { type: String, default: "", trim: true },
      updatedAt: { type: Date },
    },
    cataloguePdfTemplate: {
      coverTitle: { type: String, default: "E-Catalogue" },
      coverSubtitle: { type: String, default: "Jute and seagrass collection" },
      introduction: { type: String, default: "Explore the published product families and their available specifications." },
      serviceTitle: { type: String, default: "Product options and customisation" },
      serviceText: { type: String, default: "Contact our team to discuss product options and customisation. Final specifications and feasibility are confirmed before quotation." },
      backTitle: { type: String, default: "Let's create together" },
      backText: { type: String, default: "Contact our team to discuss the products and specifications for your project." },
      backContactLine: { type: String, default: "GBL Jute · Product enquiries" },
      backLinkLabel: { type: String, default: "Contact us" },
      selectedCategories: { type: [String], default: () => defaultCataloguePdfTemplate().selectedCategories },
      accentColor: { type: String, default: "#223b33" },
    },
    catalogueSettings: {
      cover: {
        yearLabel: { type: String, default: "" }, mainTitle: { type: String, default: "E-Catalogue" }, subtitle: { type: String, default: "Jute and seagrass collection" },
        heroImage: { type: String, default: "" }, leftDecorImage: { type: String, default: "" }, rightDecorImage: { type: String, default: "" },
        footerBrand: { type: String, default: "GBL JUTE · NATURAL FIBER" }, footerEmail: { type: String, default: "" }, footerAddress: { type: String, default: "" },
      },
      overview: { blocks: { type: [new Schema({ titleHighlight: String, titleRest: String, description: String, image: String, bgVariant: { type: String, enum: ["cream", "sand"], default: "cream" } }, { _id: false })], default: [] } },
      reader: {
        collectionImage: { type: String, default: "" },
        overviewImage: { type: String, default: "" },
        backgroundImage: { type: String, default: "" },
        backgroundColor: { type: String, default: "#fbf9f5" },
        pageColor: { type: String, default: "#f4efe6" },
        textColor: { type: String, default: "#000000" },
        textSize: { type: Number, default: 12, min: 10, max: 24 },
        fontFamily: { type: String, enum: ["serif", "sans", "mono"], default: "serif" },
        header: { type: String, default: "" },
        footer: { type: String, default: "" },
        productsPerPage: { type: Number, enum: [1, 2, 4], default: 1 },
        groupVariants: { type: Boolean, default: false },
        showAddToQuote: { type: Boolean, default: false },
        logoImage: { type: String, default: "" },
        overlays: { type: [new Schema({ page: String, text: String, x: Number, y: Number, size: Number, bold: Boolean }, { _id: false })], default: [] },
      },
      contactPage: {
        title: { type: String, default: "Let's create together" }, subtitle: { type: String, default: "Contact our team to discuss the products and specifications for your project." },
        email: { type: String, default: "" }, phone: { type: String, default: "" }, website: { type: String, default: "gbljute.com" }, address: { type: String, default: "" }, secondaryInfo: { type: String, default: "" }, bannerImage: { type: String, default: "" },
      },
    },
    quotationPdfTemplate: {
      companyName: { type: String, default: "GBL Jute" },
      logoUrl: { type: String, default: "" },
      address: { type: String, default: "" },
      phone: { type: String, default: "" },
      email: { type: String, default: "" },
      website: { type: String, default: "" },
      taxId: { type: String, default: "" },
      documentTitle: { type: String, default: "Quotation" },
      incoterms: { type: String, default: "FOB" },
      currencyNote: { type: String, default: "Prices in EUR, FOB Chattogram" },
      paymentTerms: { type: String, default: "30% T/T deposit, 70% against B/L copy" },
      leadTime: { type: String, default: "45–60 days after deposit and artwork approval" },
      bankName: { type: String, default: "" },
      bankAccount: { type: String, default: "" },
      bankSwift: { type: String, default: "" },
      bankIban: { type: String, default: "" },
      showBankDetails: { type: Boolean, default: true },
      terms: {
        type: String,
        default:
          "This quotation is subject to stock, raw-material availability, and final artwork approval. Prices exclude destination duties unless stated. MOQ applies per item.",
      },
      footerNote: { type: String, default: "Thank you for your business." },
      preparedBy: { type: String, default: "" },
      accentColor: { type: String, default: "#3d5a45" },
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const AppSettings = mongoose.model<IAppSettings>("AppSettings", settingsSchema);

export const defaultQuotationPdfTemplate = (): IQuotationPdfTemplate => ({
  companyName: "GBL Jute",
  logoUrl: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  taxId: "",
  documentTitle: "Quotation",
  incoterms: "FOB",
  currencyNote: "Prices in EUR, FOB Chattogram",
  paymentTerms: "30% T/T deposit, 70% against B/L copy",
  leadTime: "45–60 days after deposit and artwork approval",
  bankName: "",
  bankAccount: "",
  bankSwift: "",
  bankIban: "",
  showBankDetails: true,
  terms:
    "This quotation is subject to stock, raw-material availability, and final artwork approval. Prices exclude destination duties unless stated. MOQ applies per item.",
  footerNote: "Thank you for your business.",
  preparedBy: "",
  accentColor: "#3d5a45",
});

export const defaultAppSettings = () => ({
  key: "default",
  businessMode: { b2b: true, b2c: true },
  pricing: { visibility: "approved" as PriceVisibility },
  container: {
    twentyFoot: { ...DEFAULT_CONTAINER_CONFIG.twentyFoot },
    fortyFoot: { ...DEFAULT_CONTAINER_CONFIG.fortyFoot },
    fortyHighCube: { ...DEFAULT_CONTAINER_CONFIG.fortyHighCube },
    freeSpacePct: DEFAULT_CONTAINER_CONFIG.freeSpacePct,
    payloadKg: { ...DEFAULT_CONTAINER_CONFIG.payloadKg },
  },
  quotation: { prefix: "QT", autoGenerate: true, validDays: 30 },
  importConfig: {
    defaultShippingMethod: "sea" as const,
    defaultContainer: "twentyFoot" as const,
    currency: "EUR" as const,
  },
  emailConfig: {
    quotationSubject: "Quotation {number} from GBL Jute",
    quotationTemplate:
      "Dear {clientName},\n\nPlease find your quotation {number} attached. It is valid for {validDays} days.\n\nKind regards,\nGBL Jute",
    adminEmail: "",
  },
  quotationPdfTemplate: defaultQuotationPdfTemplate(),
  cataloguePdfTemplate: defaultCataloguePdfTemplate(),
  catalogueSettings: defaultCatalogueSettings(),
  fxRates: {
    usdtToEur: 0.92,
    usdPerEur: 1.08,
    gbpPerEur: 0.86,
    usdtWalletAddress: "",
  },
});
