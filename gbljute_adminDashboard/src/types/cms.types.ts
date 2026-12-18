import type { ApiSuccessResponse } from '@/types';

export interface LocalizedText {
  en: string;
  es?: string;
  nl?: string;
  de?: string;
  ar?: string;
}

export interface SitePhone {
  label?: LocalizedText;
  number: string;
  href?: string;
}

export interface SiteEmail {
  label?: LocalizedText;
  address: string;
}

export interface SiteAddress {
  title?: LocalizedText;
  lines?: LocalizedText;
}

export interface SiteSettings {
  _id: string;
  logoUrl: string;
  logoAlt: LocalizedText;
  activeLanguages?: Array<'en' | 'es' | 'nl' | 'de' | 'ar'>;
  socialLinks?: Array<{ platform: 'instagram' | 'youtube' | 'facebook' | 'linkedin'; url: string }>;
  contact: {
    phones: SitePhone[];
    emails: SiteEmail[];
    addresses: SiteAddress[];
  };
}

export interface HeroBanner {
  _id: string;
  image: string;
  leftImage?: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  kicker: LocalizedText;
  ctaLabel: LocalizedText;
  ctaHref: string;
  secondaryCtaLabel: LocalizedText;
  secondaryCtaHref: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CatalogueRailItem {
  _id: string;
  image: string;
  mobileImage?: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
}

export interface NavItem {
  _id: string;
  label: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
  openInNewTab: boolean;
}

export interface Certificate {
  _id: string;
  image: string;
  title: LocalizedText;
  issuer: LocalizedText;
  description: LocalizedText;
  sortOrder: number;
  isActive: boolean;
}

export interface Partner {
  _id: string;
  image: string;
  name: LocalizedText;
  href: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BlogPost {
  _id: string;
  slug: string;
  image: string;
  title: LocalizedText;
  excerpt: LocalizedText;
  body: LocalizedText;
  isPublished: boolean;
  publishedAt?: string | null;
  sortOrder: number;
}

export type CmsMutationResponse<T> = ApiSuccessResponse<T>;
