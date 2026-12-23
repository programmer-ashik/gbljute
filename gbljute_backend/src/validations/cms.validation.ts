import { z } from "zod";
import { idSchema, languageSchema, slugSchema } from "./common.validation.js";

const localizedTextSchema = z.object({
  en: z.string().optional().default(""),
  es: z.string().optional().default(""),
  nl: z.string().optional().default(""),
  de: z.string().optional().default(""),
  ar: z.string().optional().default(""),
});

/**
 * Links typed by staff and rendered on the public site. Allows site paths (/contact)
 * and web addresses; rejects javascript:, data:, vbscript: and protocol-relative (//) links.
 */
const SITE_OR_WEB_LINK = /^(\/(?!\/)\S*|https?:\/\/\S+)$/i;
const CONTACT_LINK = /^(tel:|mailto:|https?:\/\/)\S+$/i;
const siteOrWebLink = z
  .string()
  .trim()
  .max(400)
  .refine((value) => SITE_OR_WEB_LINK.test(value), "Use a site path starting with / or a full https:// address");
const optionalSiteOrWebLink = z.union([siteOrWebLink, z.literal("")]);

export const cmsLangQuerySchema = z.object({
  query: z.object({
    lang: languageSchema,
  }),
});

export const cmsIdParamsSchema = z.object({
  params: z.object({
    id: idSchema,
  }),
});

export const blogSlugParamsSchema = z.object({
  params: z.object({
    slug: z.string().min(1).max(220),
  }),
  query: z.object({
    lang: languageSchema,
  }),
});

export const blogListQuerySchema = z.object({
  query: z.object({
    lang: languageSchema,
    limit: z.coerce.number().int().positive().max(50).optional(),
  }),
});

const phoneSchema = z.object({
  label: localizedTextSchema.optional(),
  number: z.string().min(3).max(80),
  href: z
    .string()
    .trim()
    .max(200)
    .refine((value) => value === "" || CONTACT_LINK.test(value), "Use a tel:, mailto: or https:// link")
    .optional(),
});

const emailSchema = z.object({
  label: localizedTextSchema.optional(),
  address: z.string().email(),
});

const addressSchema = z.object({
  title: localizedTextSchema.optional(),
  lines: localizedTextSchema.optional(),
});

export const updateSiteSettingsSchema = z.object({
  body: z.object({
    logoUrl: z.string().url().optional().or(z.literal("")),
    logoAlt: localizedTextSchema.optional(),
    activeLanguages: z
      .array(z.enum(["en", "es", "nl", "de", "ar"]))
      .min(1)
      .optional(),
    socialLinks: z.array(z.object({
      platform: z.enum(["instagram", "youtube", "facebook", "linkedin"]),
      url: z.string().url().max(500).refine((value) => value.startsWith("https://"), "Use an HTTPS link"),
    })).max(4).refine((links) => new Set(links.map((link) => link.platform)).size === links.length, "Each platform can appear once").optional(),
    contact: z
      .object({
        phones: z.array(phoneSchema).optional(),
        emails: z.array(emailSchema).optional(),
        addresses: z.array(addressSchema).optional(),
      })
      .optional(),
  }),
});

const bannerBody = z.object({
  image: z.string().url(),
  leftImage: z.union([z.string().url(), z.literal("")]).optional(),
  leftBottomImage: z.union([z.string().url(), z.literal("")]).optional(),
  leftTopHref: z.string().max(400).refine((value) => !value || (/^\/(?!\/)/.test(value) || /^https:\/\//.test(value)), "Use a site path or HTTPS URL").optional(),
  leftBottomHref: z.string().max(400).refine((value) => !value || (/^\/(?!\/)/.test(value) || /^https:\/\//.test(value)), "Use a site path or HTTPS URL").optional(),
  tabletImage: z.union([z.string().url(), z.literal("")]).optional(),
  mobileImage: z.union([z.string().url(), z.literal("")]).optional(),
  layout: z.object({
    desktopHeight: z.number().int().min(320).max(1200),
    tabletHeight: z.number().int().min(300).max(1000),
    mobileCardHeight: z.number().int().min(180).max(900),
    desktopWidth: z.number().int().min(50).max(100),
    tabletWidth: z.number().int().min(50).max(100),
    mobileWidth: z.number().int().min(50).max(100),
    leftColumnWidth: z.number().int().min(20).max(70),
    gap: z.number().int().min(0).max(80),
    autoplayMs: z.number().int().min(1500).max(30000),
    showArrows: z.boolean(),
    showDots: z.boolean(),
  }).partial().optional(),
  appearance: z.object({
    showCopy: z.boolean(),
    titleSize: z.number().int().min(16).max(120),
    tabletTitleSize: z.number().int().min(16).max(100),
    mobileTitleSize: z.number().int().min(16).max(72),
    subtitleSize: z.number().int().min(12).max(48),
    mobileSubtitleSize: z.number().int().min(12).max(32),
    titleColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    subtitleColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    kickerColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    buttonBackground: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    buttonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    secondaryButtonColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    overlayOpacity: z.number().int().min(0).max(80),
    contentX: z.number().int().min(0).max(80),
    contentY: z.number().int().min(0).max(80),
    buttonX: z.number().int().min(0).max(80),
    buttonY: z.number().int().min(0).max(80),
    textAlign: z.enum(["left", "center", "right"]),
    imageFit: z.enum(["cover", "contain"]),
    imagePositionX: z.number().int().min(0).max(100),
    imagePositionY: z.number().int().min(0).max(100),
  }).partial().optional(),
  title: localizedTextSchema.optional(),
  subtitle: localizedTextSchema.optional(),
  kicker: localizedTextSchema.optional(),
  ctaLabel: localizedTextSchema.optional(),
  ctaHref: siteOrWebLink.optional(),
  secondaryCtaLabel: localizedTextSchema.optional(),
  secondaryCtaHref: optionalSiteOrWebLink.optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const createBannerSchema = z.object({ body: bannerBody });
export const updateBannerSchema = z.object({
  params: z.object({ id: idSchema }),
  body: bannerBody.partial(),
});

const catalogueRailBody = z.object({
  image: z.string().url().refine((value) => value.startsWith("https://"), "Use an HTTPS image URL"),
  mobileImage: z
    .union([z.string().url().refine((value) => value.startsWith("https://"), "Use an HTTPS image URL"), z.literal("")])
    .optional(),
  title: localizedTextSchema.refine((value) => Boolean(value.en?.trim()), "English title is required"),
  subtitle: localizedTextSchema.optional(),
  href: z.string().min(2).max(400).refine((value) => /^\/(?!\/)[A-Za-z0-9/?#&=%._~-]*$/.test(value), "Use an internal page path"),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  isActive: z.boolean().optional(),
});
export const createCatalogueRailSchema = z.object({ body: catalogueRailBody });
export const updateCatalogueRailSchema = z.object({ params: z.object({ id: idSchema }), body: catalogueRailBody.partial() });

const navBody = z.object({
  label: localizedTextSchema,
  href: siteOrWebLink,
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
  openInNewTab: z.boolean().optional(),
});

export const createNavSchema = z.object({ body: navBody });
export const updateNavSchema = z.object({
  params: z.object({ id: idSchema }),
  body: navBody.partial(),
});

const certificateBody = z.object({
  image: z.string().url().optional().or(z.literal("")),
  title: localizedTextSchema,
  issuer: localizedTextSchema.optional(),
  description: localizedTextSchema.optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const createCertificateSchema = z.object({ body: certificateBody });
export const updateCertificateSchema = z.object({
  params: z.object({ id: idSchema }),
  body: certificateBody.partial(),
});

const partnerBody = z.object({
  image: z.string().url(),
  name: localizedTextSchema,
  href: optionalSiteOrWebLink.optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

export const createPartnerSchema = z.object({ body: partnerBody });
export const updatePartnerSchema = z.object({
  params: z.object({ id: idSchema }),
  body: partnerBody.partial(),
});

const blogBody = z.object({
  slug: slugSchema.optional(),
  image: z.string().url().optional().or(z.literal("")),
  title: localizedTextSchema,
  excerpt: localizedTextSchema.optional(),
  body: localizedTextSchema.optional(),
  isPublished: z.boolean().optional(),
  publishedAt: z.coerce.date().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

export const createBlogSchema = z.object({ body: blogBody });
export const updateBlogSchema = z.object({
  params: z.object({ id: idSchema }),
  body: blogBody.partial(),
});
