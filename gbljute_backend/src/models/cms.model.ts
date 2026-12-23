import mongoose, { Schema, type Document } from "mongoose";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type SupportedLocale,
} from "../constants/locales.js";

export interface ILocalizedText {
  en: string;
  es: string;
  nl?: string;
  de?: string;
  ar?: string;
}

export const DEFAULT_ACTIVE_LANGUAGES: SupportedLocale[] = [
  "en",
  "es",
  "nl",
  "de",
  "ar",
];

export const emptyLocalizedText = (): ILocalizedText => ({
  en: "",
  es: "",
  nl: "",
  de: "",
  ar: "",
});

export interface ISitePhone {
  label: ILocalizedText;
  number: string;
  href?: string;
}

export interface ISiteEmail {
  label: ILocalizedText;
  address: string;
}

export interface ISiteAddress {
  title: ILocalizedText;
  lines: ILocalizedText;
}

export interface ISiteSettings extends Document {
  logoUrl: string;
  logoAlt: ILocalizedText;
  /** Storefront language switcher options (must include `en`). */
  activeLanguages: SupportedLocale[];
  socialLinks: Array<{ platform: "instagram" | "youtube" | "facebook" | "linkedin"; url: string }>;
  contact: {
    phones: ISitePhone[];
    emails: ISiteEmail[];
    addresses: ISiteAddress[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface IHeroBanner extends Document {
  image: string;
  leftImage?: string;
  leftBottomImage?: string;
  leftTopHref?: string;
  leftBottomHref?: string;
  tabletImage?: string;
  mobileImage?: string;
  layout?: IHeroLayout;
  appearance?: IHeroAppearance;
  title: ILocalizedText;
  subtitle: ILocalizedText;
  kicker: ILocalizedText;
  ctaLabel: ILocalizedText;
  ctaHref: string;
  secondaryCtaLabel: ILocalizedText;
  secondaryCtaHref: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IHeroLayout {
  desktopHeight: number;
  tabletHeight: number;
  mobileCardHeight: number;
  desktopWidth: number;
  tabletWidth: number;
  mobileWidth: number;
  leftColumnWidth: number;
  gap: number;
  autoplayMs: number;
  showArrows: boolean;
  showDots: boolean;
}

export interface IHeroAppearance {
  showCopy: boolean;
  titleSize: number;
  tabletTitleSize: number;
  mobileTitleSize: number;
  subtitleSize: number;
  mobileSubtitleSize: number;
  titleColor: string;
  subtitleColor: string;
  kickerColor: string;
  buttonBackground: string;
  buttonColor: string;
  secondaryButtonColor: string;
  overlayOpacity: number;
  contentX: number;
  contentY: number;
  buttonX: number;
  buttonY: number;
  textAlign: "left" | "center" | "right";
  imageFit: "cover" | "contain";
  imagePositionX: number;
  imagePositionY: number;
}

export interface ICatalogueRailItem extends Document {
  image: string;
  /** Optional phone-sized image (under 640px wide); falls back to image. */
  mobileImage?: string;
  title: ILocalizedText;
  subtitle: ILocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface INavItem extends Document {
  label: ILocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  openInNewTab: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ICertificate extends Document {
  image: string;
  title: ILocalizedText;
  issuer: ILocalizedText;
  description: ILocalizedText;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IPartner extends Document {
  image: string;
  name: ILocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBlogPost extends Document {
  slug: string;
  image: string;
  title: ILocalizedText;
  excerpt: ILocalizedText;
  body: ILocalizedText;
  isPublished: boolean;
  publishedAt?: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const localizedTextSchema = new Schema<ILocalizedText>(
  {
    en: { type: String, default: "" },
    es: { type: String, default: "" },
    nl: { type: String, default: "" },
    de: { type: String, default: "" },
    ar: { type: String, default: "" },
  },
  { _id: false },
);

const emptyText = (): ILocalizedText => emptyLocalizedText();

const siteSettingsSchema = new Schema<ISiteSettings>(
  {
    logoUrl: { type: String, default: "" },
    logoAlt: { type: localizedTextSchema, default: emptyText },
    activeLanguages: {
      type: [String],
      enum: SUPPORTED_LOCALES,
      default: () => [...DEFAULT_ACTIVE_LANGUAGES],
      validate: {
        validator(value: string[]) {
          return (
            Array.isArray(value) &&
            value.includes(DEFAULT_LOCALE) &&
            value.every((code) =>
              (SUPPORTED_LOCALES as readonly string[]).includes(code),
            )
          );
        },
        message: "activeLanguages must include en and only supported locales",
      },
    },
    socialLinks: {
      type: [{
        platform: { type: String, enum: ["instagram", "youtube", "facebook", "linkedin"], required: true },
        url: { type: String, required: true },
      }],
      default: [],
    },
    contact: {
      phones: {
        type: [
          {
            label: { type: localizedTextSchema, default: emptyText },
            number: { type: String, default: "" },
            href: { type: String, default: "" },
          },
        ],
        default: [],
      },
      emails: {
        type: [
          {
            label: { type: localizedTextSchema, default: emptyText },
            address: { type: String, default: "" },
          },
        ],
        default: [],
      },
      addresses: {
        type: [
          {
            title: { type: localizedTextSchema, default: emptyText },
            lines: { type: localizedTextSchema, default: emptyText },
          },
        ],
        default: [],
      },
    },
  },
  { timestamps: true },
);

const heroBannerSchema = new Schema<IHeroBanner>(
  {
    image: { type: String, required: true },
    leftImage: { type: String, default: "" },
    leftBottomImage: { type: String, default: "" },
    leftTopHref: { type: String, default: "" },
    leftBottomHref: { type: String, default: "" },
    tabletImage: { type: String, default: "" },
    mobileImage: { type: String, default: "" },
    layout: {
      desktopHeight: { type: Number, min: 320, max: 1200, default: 720 },
      tabletHeight: { type: Number, min: 300, max: 1000, default: 560 },
      mobileCardHeight: { type: Number, min: 180, max: 900, default: 300 },
      desktopWidth: { type: Number, min: 50, max: 100, default: 100 },
      tabletWidth: { type: Number, min: 50, max: 100, default: 100 },
      mobileWidth: { type: Number, min: 50, max: 100, default: 100 },
      leftColumnWidth: { type: Number, min: 20, max: 70, default: 34 },
      gap: { type: Number, min: 0, max: 80, default: 24 },
      autoplayMs: { type: Number, min: 1500, max: 30000, default: 5500 },
      showArrows: { type: Boolean, default: true },
      showDots: { type: Boolean, default: true },
    },
    appearance: {
      showCopy: { type: Boolean, default: true },
      titleSize: { type: Number, min: 16, max: 120, default: 64 },
      tabletTitleSize: { type: Number, min: 16, max: 100, default: 48 },
      mobileTitleSize: { type: Number, min: 16, max: 72, default: 30 },
      subtitleSize: { type: Number, min: 12, max: 48, default: 20 },
      mobileSubtitleSize: { type: Number, min: 12, max: 32, default: 16 },
      titleColor: { type: String, default: "#ffffff" },
      subtitleColor: { type: String, default: "#ffffff" },
      kickerColor: { type: String, default: "#f4e8d4" },
      buttonBackground: { type: String, default: "#ffffff" },
      buttonColor: { type: String, default: "#17221d" },
      secondaryButtonColor: { type: String, default: "#ffffff" },
      overlayOpacity: { type: Number, min: 0, max: 80, default: 30 },
      contentX: { type: Number, min: 0, max: 80, default: 6 },
      contentY: { type: Number, min: 0, max: 80, default: 8 },
      buttonX: { type: Number, min: 0, max: 80, default: 6 },
      buttonY: { type: Number, min: 0, max: 80, default: 8 },
      textAlign: { type: String, enum: ["left", "center", "right"], default: "left" },
      imageFit: { type: String, enum: ["cover", "contain"], default: "cover" },
      imagePositionX: { type: Number, min: 0, max: 100, default: 50 },
      imagePositionY: { type: Number, min: 0, max: 100, default: 50 },
    },
    title: { type: localizedTextSchema, default: emptyText },
    subtitle: { type: localizedTextSchema, default: emptyText },
    kicker: { type: localizedTextSchema, default: emptyText },
    ctaLabel: { type: localizedTextSchema, default: emptyText },
    ctaHref: { type: String, default: "/products" },
    secondaryCtaLabel: { type: localizedTextSchema, default: emptyText },
    secondaryCtaHref: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const catalogueRailItemSchema = new Schema<ICatalogueRailItem>(
  {
    image: { type: String, required: true },
    mobileImage: { type: String, default: "" },
    title: { type: localizedTextSchema, default: emptyLocalizedText },
    subtitle: { type: localizedTextSchema, default: emptyLocalizedText },
    href: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const navItemSchema = new Schema<INavItem>(
  {
    label: { type: localizedTextSchema, default: emptyText },
    href: { type: String, required: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    openInNewTab: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const certificateSchema = new Schema<ICertificate>(
  {
    image: { type: String, default: "" },
    title: { type: localizedTextSchema, default: emptyText },
    issuer: { type: localizedTextSchema, default: emptyText },
    description: { type: localizedTextSchema, default: emptyText },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const partnerSchema = new Schema<IPartner>(
  {
    image: { type: String, required: true },
    name: { type: localizedTextSchema, default: emptyText },
    href: { type: String, default: "" },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

const blogPostSchema = new Schema<IBlogPost>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    image: { type: String, default: "" },
    title: { type: localizedTextSchema, default: emptyText },
    excerpt: { type: localizedTextSchema, default: emptyText },
    body: { type: localizedTextSchema, default: emptyText },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

heroBannerSchema.index({ isActive: 1, sortOrder: 1 });
catalogueRailItemSchema.index({ isActive: 1, sortOrder: 1 });
navItemSchema.index({ isActive: 1, sortOrder: 1 });
certificateSchema.index({ isActive: 1, sortOrder: 1 });
partnerSchema.index({ isActive: 1, sortOrder: 1 });
blogPostSchema.index({ isPublished: 1, publishedAt: -1 });

export const SiteSettings = mongoose.model<ISiteSettings>("SiteSettings", siteSettingsSchema);
export const HeroBanner = mongoose.model<IHeroBanner>("HeroBanner", heroBannerSchema);
export const CatalogueRailItem = mongoose.model<ICatalogueRailItem>("CatalogueRailItem", catalogueRailItemSchema);
export const NavItem = mongoose.model<INavItem>("NavItem", navItemSchema);
export const Certificate = mongoose.model<ICertificate>("Certificate", certificateSchema);
export const Partner = mongoose.model<IPartner>("Partner", partnerSchema);
export const BlogPost = mongoose.model<IBlogPost>("BlogPost", blogPostSchema);
