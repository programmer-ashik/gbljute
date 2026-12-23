import type { PreferredLanguage } from "../models/user.model.js";
import { ApiError } from "../utils/api-error.js";
import { slugify } from "../utils/slug.js";
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  type SupportedLocale,
} from "../constants/locales.js";
import {
  BlogPost,
  CatalogueRailItem,
  Certificate,
  DEFAULT_ACTIVE_LANGUAGES,
  HeroBanner,
  NavItem,
  Partner,
  SiteSettings,
  emptyLocalizedText,
  type ILocalizedText,
  type ISiteSettings,
} from "../models/cms.model.js";
import { buildBlogTranslations, expandFromEnglish } from "./translation.service.js";
import { destroyRemovedCloudinaryUrls } from "./upload.service.js";
import type { LocaleMap } from "../constants/locales.js";
import { env } from "../config/env.js";
import { Category } from "../models/category.model.js";

const emptyText = (): ILocalizedText => emptyLocalizedText();

export const normalizeActiveLanguages = (
  value?: string[] | null,
): SupportedLocale[] => {
  const incoming = (value ?? [])
    .map((code) => String(code).toLowerCase())
    .filter(isSupportedLocale);
  const unique = [...new Set(incoming)];
  if (!unique.includes(DEFAULT_LOCALE)) unique.unshift(DEFAULT_LOCALE);
  return unique.length ? unique : [...DEFAULT_ACTIVE_LANGUAGES];
};

const pickText = (text: ILocalizedText | undefined, lang: PreferredLanguage) => {
  if (!text) return "";
  const map = text as Partial<LocaleMap>;
  return (
    map[lang]?.trim() ||
    map.en?.trim() ||
    map.es?.trim() ||
    Object.values(map).find((value) => value?.trim())?.trim() ||
    ""
  );
};

const expandText = async (
  provided?: ILocalizedText | Partial<LocaleMap> | null,
  existing?: ILocalizedText | Partial<LocaleMap> | null,
): Promise<ILocalizedText> =>
  expandFromEnglish(provided ?? undefined, existing ?? undefined);

const expandTextFields = async <T extends Record<string, unknown>>(
  data: T,
  keys: string[],
  existing?: Record<string, unknown> | null,
): Promise<T> => {
  const next = { ...data };
  await Promise.all(
    keys.map(async (key) => {
      if (!(key in data) || data[key] == null) return;
      (next as Record<string, unknown>)[key] = await expandText(
        data[key] as ILocalizedText,
        (existing?.[key] as ILocalizedText | undefined) ?? null,
      );
    }),
  );
  return next;
};

export const defaultContact = () => ({
  phones: [
    {
      label: { en: "Call Us", es: "Llámanos" },
      number: "+880 1932-220222",
      href: "tel:+8801932220222",
    },
    {
      label: { en: "Spain", es: "España" },
      number: "+34 637 64 85 70",
      href: "tel:+34637648570",
    },
    {
      label: { en: "WhatsApp", es: "WhatsApp" },
      number: "+34 689 31 75 76",
      href: "https://wa.me/34689317576",
    },
  ],
  emails: [
    {
      label: { en: "Email", es: "Correo" },
      address: "management@gbljute.com",
    },
  ],
  addresses: [
    {
      title: { en: "Visit us in Bangladesh", es: "Visítanos en Bangladesh" },
      lines: {
        en: "3/13 Humayun Road, Block B, Mohammadpur, Dhaka 1207",
        es: "3/13 Humayun Road, Block B, Mohammadpur, Dhaka 1207",
      },
    },
    {
      title: { en: "Visit Us in Spain", es: "Visítanos en España" },
      lines: {
        en: "C. de Galileo, 78 Chamberí, 28015 Madrid, Spain",
        es: "C. de Galileo, 78 Chamberí, 28015 Madrid, España",
      },
    },
  ],
});

const defaultNav = () => [
  {
    label: {
      en: "Home",
      es: "Inicio",
      nl: "Home",
      de: "Start",
      ar: "الرئيسية",
    },
    href: "/",
    sortOrder: 0,
  },
  {
    label: {
      en: "Shop",
      es: "Tienda",
      nl: "Winkel",
      de: "Shop",
      ar: "المتجر",
    },
    href: "/categories",
    sortOrder: 1,
  },
  {
    label: {
      en: "B2B / Wholesale",
      es: "B2B / Mayorista",
      nl: "B2B / Groothandel",
      de: "B2B / Großhandel",
      ar: "جملة / B2B",
    },
    href: "/wholesale",
    sortOrder: 2,
  },
  {
    label: {
      en: "Blog",
      es: "Blog",
      nl: "Blog",
      de: "Blog",
      ar: "المدونة",
    },
    href: "/blog",
    sortOrder: 3,
  },
  {
    label: {
      en: "Contact",
      es: "Contacto",
      nl: "Contact",
      de: "Kontakt",
      ar: "اتصل بنا",
    },
    href: "/contact",
    sortOrder: 4,
  },
];

const defaultBanners = () => [
  {
    image:
      `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/images/placeholder.svg`,
    title: { en: "Jute, without compromise", es: "Yute, sin concesiones" },
    subtitle: {
      en: "Biodegradable fibre, quiet design, and materials chosen for a longer life — not a louder season.",
      es: "Fibra biodegradable, diseño sereno y materiales elegidos para durar — no para una temporada más ruidosa.",
    },
    kicker: { en: "Sustainable jute, made for Europe", es: "Yute sostenible, pensado para Europa" },
    ctaLabel: { en: "Shop the collection", es: "Ver la colección" },
    ctaHref: "/products",
    secondaryCtaLabel: { en: "Request a wholesale quote", es: "Solicitar presupuesto mayorista" },
    secondaryCtaHref: "/wholesale",
    sortOrder: 0,
    isActive: true,
  },
  {
    image:
      `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/images/placeholder.svg`,
    title: { en: "Craft you can trace", es: "Oficio que se puede rastrear" },
    subtitle: {
      en: "Fair Trade workshops, OEKO-TEX certified textiles, and zero plastic packaging from mill to door.",
      es: "Talleres de Comercio Justo, textiles certificados OEKO-TEX y embalaje sin plástico.",
    },
    kicker: { en: "Sustainable jute, made for Europe", es: "Yute sostenible, pensado para Europa" },
    ctaLabel: { en: "Shop the collection", es: "Ver la colección" },
    ctaHref: "/products",
    secondaryCtaLabel: { en: "Request a wholesale quote", es: "Solicitar presupuesto mayorista" },
    secondaryCtaHref: "/wholesale",
    sortOrder: 1,
    isActive: true,
  },
  {
    image:
      `${env.APP_PUBLIC_URL.replace(/\/$/, "")}/images/placeholder.svg`,
    title: { en: "Made for European homes", es: "Hecho para hogares europeos" },
    subtitle: {
      en: "Bags, rugs, and storage designed with restraint — warm neutrals, honest texture, lasting use.",
      es: "Bolsos, alfombras y almacenamiento con mesura: neutros cálidos, textura honesta, uso duradero.",
    },
    kicker: { en: "Sustainable jute, made for Europe", es: "Yute sostenible, pensado para Europa" },
    ctaLabel: { en: "Shop the collection", es: "Ver la colección" },
    ctaHref: "/products",
    secondaryCtaLabel: { en: "Request a wholesale quote", es: "Solicitar presupuesto mayorista" },
    secondaryCtaHref: "/wholesale",
    sortOrder: 2,
    isActive: true,
  },
];

const defaultCertificates = () => [
  {
    title: { en: "100% Biodegradable", es: "100% biodegradable" },
    issuer: { en: "Natural fibre", es: "Fibra natural" },
    description: {
      en: "Natural jute fibre, no plastic blend",
      es: "Fibra de yute natural, sin mezcla de plástico",
    },
    image: "",
    sortOrder: 0,
    isActive: true,
  },
  {
    title: { en: "OEKO-TEX Certified", es: "Certificado OEKO-TEX" },
    issuer: { en: "OEKO-TEX", es: "OEKO-TEX" },
    description: {
      en: "Tested for harmful substances",
      es: "Testado frente a sustancias nocivas",
    },
    image: "",
    sortOrder: 1,
    isActive: true,
  },
  {
    title: { en: "Fair Trade", es: "Comercio Justo" },
    issuer: { en: "Fair Trade", es: "Comercio Justo" },
    description: {
      en: "Responsible workshops and wages",
      es: "Talleres y salarios responsables",
    },
    image: "",
    sortOrder: 2,
    isActive: true,
  },
  {
    title: { en: "Zero Plastic Packaging", es: "Embalaje sin plástico" },
    issuer: { en: "GBL Jute", es: "GBL Jute" },
    description: {
      en: "Paper, jute, and compostable mailers",
      es: "Papel, yute y envíos compostables",
    },
    image: "",
    sortOrder: 3,
    isActive: true,
  },
];

const uniqueSlug = async (title: ILocalizedText, excludeId?: string) => {
  const base = slugify(title.es || title.en || `post-${Date.now()}`) || `post-${Date.now()}`;
  let slug = base;
  let n = 1;
  while (
    await BlogPost.exists({
      slug,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    })
  ) {
    n += 1;
    slug = `${base}-${n}`;
  }
  return slug;
};

const uniqueBy = <T,>(items: T[], keyFn: (item: T) => string) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = keyFn(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const textKey = (text?: ILocalizedText) =>
  `${text?.en ?? ""}|${text?.es ?? ""}`.trim().toLowerCase();

async function dedupeDocuments<T extends { _id: unknown }>(
  model: { find: () => { sort: (spec: Record<string, 1>) => Promise<T[]> }; deleteMany: (filter: object) => Promise<unknown> },
  keyFn: (doc: T) => string,
) {
  const docs = await model.find().sort({ createdAt: 1, _id: 1 });
  const seen = new Set<string>();
  const duplicateIds: unknown[] = [];
  for (const doc of docs) {
    const key = keyFn(doc);
    if (!key) continue;
    if (seen.has(key)) duplicateIds.push(doc._id);
    else seen.add(key);
  }
  if (duplicateIds.length) {
    await model.deleteMany({ _id: { $in: duplicateIds } });
  }
}

export class CmsService {
  private seedPromise: Promise<ISiteSettings> | null = null;

  async ensureDefaults() {
    if (!this.seedPromise) {
      this.seedPromise = this.seedDefaults().catch((error) => {
        this.seedPromise = null;
        throw error;
      });
    }
    return this.seedPromise;
  }

  private async seedDefaults() {
    let settings = await SiteSettings.findOne();
    if (!settings) {
      try {
        settings = await SiteSettings.create({
          logoUrl: "",
          logoAlt: { en: "GBL Jute", es: "GBL Jute" },
          activeLanguages: [...DEFAULT_ACTIVE_LANGUAGES],
          contact: defaultContact(),
        });
      } catch {
        settings = await SiteSettings.findOne();
      }
    }
    if (!settings) {
      throw new ApiError(500, "Could not load site settings");
    }

    if (!settings.activeLanguages?.length) {
      settings.activeLanguages = [...DEFAULT_ACTIVE_LANGUAGES];
      await settings.save();
    } else {
      // Ensure storefront always exposes every supported locale for language checks.
      const normalized = normalizeActiveLanguages([
        ...settings.activeLanguages,
        ...DEFAULT_ACTIVE_LANGUAGES,
      ]);
      if (
        normalized.length !== settings.activeLanguages.length ||
        normalized.some((code, index) => code !== settings.activeLanguages[index])
      ) {
        settings.activeLanguages = normalized;
        await settings.save();
      }
    }

    if ((await NavItem.countDocuments()) === 0) {
      try {
        await NavItem.insertMany(defaultNav());
      } catch {
        /* another request already seeded nav */
      }
    } else {
      // Backfill missing locale labels on existing nav rows (older seeds were en/es only).
      const navItems = await NavItem.find();
      for (const item of navItems) {
        const label = item.label ?? emptyText();
        const english = label.en?.trim();
        if (!english) continue;
        const missing = !(label.nl?.trim() && label.de?.trim() && label.ar?.trim());
        if (item.href === "/products") {
          item.href = "/categories";
          await item.save();
        }
        if (!missing && label.es?.trim() && item.href !== "/products") continue;
        item.label = await expandText(label, label);
        await item.save();
      }
    }
    if ((await HeroBanner.countDocuments()) === 0) {
      try {
        await HeroBanner.insertMany(defaultBanners());
      } catch {
        /* another request already seeded banners */
      }
    }
    if ((await Certificate.countDocuments()) === 0) {
      try {
        await Certificate.insertMany(defaultCertificates());
      } catch {
        /* another request already seeded certificates */
      }
    }

    await Promise.all([
      dedupeDocuments(NavItem as never, (doc) => String((doc as { href?: string }).href ?? "").trim().toLowerCase()),
      dedupeDocuments(
        Certificate as never,
        (doc) =>
          `${textKey((doc as { title?: ILocalizedText }).title)}|${textKey((doc as { issuer?: ILocalizedText }).issuer)}`,
      ),
      dedupeDocuments(
        HeroBanner as never,
        (doc) =>
          `${String((doc as { image?: string }).image ?? "")}|${textKey((doc as { title?: ILocalizedText }).title)}`,
      ),
      dedupeDocuments(
        Partner as never,
        (doc) =>
          `${String((doc as { image?: string }).image ?? "")}|${textKey((doc as { name?: ILocalizedText }).name)}`,
      ),
    ]);

    return settings;
  }

  async getPublicContent(lang: PreferredLanguage = "en") {
    await this.ensureDefaults();
    const [settings, banners, nav, certificates, partners, posts, catalogueRail] = await Promise.all([
      SiteSettings.findOne().lean(),
      HeroBanner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      NavItem.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      Certificate.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      Partner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean(),
      BlogPost.find({ isPublished: true })
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      CatalogueRailItem.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 }).limit(24).lean(),
    ]);

    const railCategories = catalogueRail.length ? [] : await Category.find({
      parentCategory: null,
      isActive: true,
      deletedAt: null,
      image: { $exists: true, $nin: [null, ""] },
    }).sort({ sortOrder: 1, name: 1 }).limit(24).lean();

    return {
      logo: {
        url: settings?.logoUrl || "",
        alt: pickText(settings?.logoAlt, lang) || "GBL Jute",
      },
      activeLanguages: normalizeActiveLanguages(settings?.activeLanguages),
      socialLinks: settings?.socialLinks ?? [],
      contact: {
        phones: (settings?.contact?.phones ?? []).map((item) => ({
          label: pickText(item.label, lang),
          number: item.number,
          href: item.href || `tel:${item.number.replace(/[^\d+]/g, "")}`,
        })),
        emails: (settings?.contact?.emails ?? []).map((item) => ({
          label: pickText(item.label, lang),
          address: item.address,
        })),
        addresses: (settings?.contact?.addresses ?? []).map((item) => ({
          title: pickText(item.title, lang),
          lines: pickText(item.lines, lang),
        })),
      },
      nav: uniqueBy(
        nav.map((item) => ({
          _id: String(item._id),
          label: pickText(item.label, lang),
          href: item.href,
          openInNewTab: item.openInNewTab,
        })),
        (item) => item.href.trim().toLowerCase() || item._id,
      ),
      banners: uniqueBy(
        banners.map((item) => ({
          _id: String(item._id),
          image: item.image,
          leftImage: item.leftImage || "",
          leftBottomImage: item.leftBottomImage || "",
          leftTopHref: item.leftTopHref || "",
          leftBottomHref: item.leftBottomHref || "",
          tabletImage: item.tabletImage || "",
          mobileImage: item.mobileImage || "",
          layout: item.layout,
          appearance: item.appearance,
          title: pickText(item.title, lang),
          subtitle: pickText(item.subtitle, lang),
          kicker: pickText(item.kicker, lang),
          ctaLabel: pickText(item.ctaLabel, lang),
          ctaHref: item.ctaHref,
          secondaryCtaLabel: pickText(item.secondaryCtaLabel, lang),
          secondaryCtaHref: item.secondaryCtaHref,
        })),
        (item) => `${item.image}|${item.title}`.toLowerCase() || item._id,
      ),
      certificates: uniqueBy(
        certificates.map((item) => ({
          _id: String(item._id),
          image: item.image,
          title: pickText(item.title, lang),
          issuer: pickText(item.issuer, lang),
          description: pickText(item.description, lang),
        })),
        (item) => `${item.title}|${item.issuer}`.toLowerCase() || item._id,
      ),
      partners: uniqueBy(
        partners.map((item) => ({
          _id: String(item._id),
          image: item.image,
          name: pickText(item.name, lang),
          href: item.href,
        })),
        (item) => `${item.image}|${item.name}`.toLowerCase() || item._id,
      ),
      blogs: posts.map((item) => this.localizeBlog(item, lang)),
      catalogueRail: catalogueRail.length ? catalogueRail.map((item) => ({
        _id: String(item._id),
        image: item.image,
        mobileImage: item.mobileImage || "",
        title: pickText(item.title, lang),
        subtitle: pickText(item.subtitle, lang),
        href: item.href,
      })) : railCategories.map((category) => ({
        _id: String(category._id),
        image: category.image || "",
        mobileImage: "",
        title: category.translations?.[lang]?.name?.trim() || category.translations?.en?.name?.trim() || category.name,
        subtitle: "",
        href: `/catalogue?category=${encodeURIComponent(category.slug)}`,
      })),
    };
  }

  async getSiteSettings() {
    return this.ensureDefaults();
  }

  async updateSiteSettings(data: {
    logoUrl?: string;
    logoAlt?: ILocalizedText;
    activeLanguages?: string[];
    socialLinks?: Array<{ platform: "instagram" | "youtube" | "facebook" | "linkedin"; url: string }>;
    contact?: {
      phones?: Array<{ label?: ILocalizedText; number: string; href?: string }>;
      emails?: Array<{ label?: ILocalizedText; address: string }>;
      addresses?: Array<{ title?: ILocalizedText; lines?: ILocalizedText }>;
    };
  }) {
    const settings = await this.ensureDefaults();
    const previousLogo = settings.logoUrl;
    if (data.logoUrl !== undefined) settings.logoUrl = data.logoUrl;
    if (data.logoAlt) {
      settings.logoAlt = await expandText(data.logoAlt, settings.logoAlt);
    }
    if (data.activeLanguages) {
      settings.activeLanguages = normalizeActiveLanguages(data.activeLanguages);
    }
    if (data.socialLinks) settings.socialLinks = data.socialLinks;
    if (data.contact?.phones) {
      settings.contact.phones = (await Promise.all(
        data.contact.phones.map(async (item, index) => ({
          ...item,
          label: await expandText(
            item.label,
            settings.contact.phones?.[index]?.label,
          ),
        })),
      )) as never;
    }
    if (data.contact?.emails) {
      settings.contact.emails = (await Promise.all(
        data.contact.emails.map(async (item, index) => ({
          ...item,
          label: await expandText(
            item.label,
            settings.contact.emails?.[index]?.label,
          ),
        })),
      )) as never;
    }
    if (data.contact?.addresses) {
      settings.contact.addresses = (await Promise.all(
        data.contact.addresses.map(async (item, index) => ({
          ...item,
          title: await expandText(
            item.title,
            settings.contact.addresses?.[index]?.title,
          ),
          lines: await expandText(
            item.lines,
            settings.contact.addresses?.[index]?.lines,
          ),
        })),
      )) as never;
    }
    await settings.save();
    if (data.logoUrl !== undefined) {
      await destroyRemovedCloudinaryUrls([previousLogo], [settings.logoUrl]);
    }
    return settings;
  }

  async listBanners() {
    await this.ensureDefaults();
    return HeroBanner.find().sort({ sortOrder: 1, createdAt: 1 });
  }
  listCatalogueRail() {
    return CatalogueRailItem.find().sort({ sortOrder: 1, createdAt: -1 });
  }
  async createCatalogueRail(data: Record<string, unknown>) {
    const payload = await expandTextFields(data, ["title", "subtitle"]);
    return CatalogueRailItem.create(payload);
  }
  async updateCatalogueRail(id: string, data: Record<string, unknown>) {
    const existing = await CatalogueRailItem.findById(id).lean();
    if (!existing) throw new ApiError(404, "Catalogue rail item not found");
    const payload = await expandTextFields(data, ["title", "subtitle"], existing as Record<string, unknown>);
    const doc = await CatalogueRailItem.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
    if (!doc) throw new ApiError(404, "Catalogue rail item not found");
    await destroyRemovedCloudinaryUrls([existing.image, existing.mobileImage], [doc.image, doc.mobileImage]);
    return doc;
  }
  async deleteCatalogueRail(id: string) {
    const doc = await CatalogueRailItem.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Catalogue rail item not found");
    await destroyRemovedCloudinaryUrls([doc.image, doc.mobileImage], []);
    return doc;
  }
  createBanner(data: Record<string, unknown>) {
    return this.saveBanner(data);
  }
  async updateBanner(id: string, data: Record<string, unknown>) {
    const existing = await HeroBanner.findById(id).lean();
    if (!existing) throw new ApiError(404, "Banner not found");
    const payload = await expandTextFields(
      data,
      ["title", "subtitle", "kicker", "ctaLabel", "secondaryCtaLabel"],
      existing as Record<string, unknown>,
    );
    const doc = await HeroBanner.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
    if (!doc) throw new ApiError(404, "Banner not found");
    await destroyRemovedCloudinaryUrls(
      [existing.image, existing.leftImage, existing.leftBottomImage, existing.tabletImage, existing.mobileImage],
      [doc.image, doc.leftImage, doc.leftBottomImage, doc.tabletImage, doc.mobileImage],
    );
    return doc;
  }
  private async saveBanner(data: Record<string, unknown>) {
    const payload = await expandTextFields(data, [
      "title",
      "subtitle",
      "kicker",
      "ctaLabel",
      "secondaryCtaLabel",
    ]);
    return HeroBanner.create(payload);
  }

  async listNav() {
    await this.ensureDefaults();
    return NavItem.find().sort({ sortOrder: 1, createdAt: 1 });
  }
  createNav(data: Record<string, unknown>) {
    return this.saveNav(data);
  }
  async updateNav(id: string, data: Record<string, unknown>) {
    const existing = await NavItem.findById(id).lean();
    if (!existing) throw new ApiError(404, "Nav item not found");
    const payload = await expandTextFields(data, ["label"], existing as Record<string, unknown>);
    const doc = await NavItem.findByIdAndUpdate(id, payload, { new: true });
    if (!doc) throw new ApiError(404, "Nav item not found");
    return doc;
  }
  private async saveNav(data: Record<string, unknown>) {
    const payload = await expandTextFields(data, ["label"]);
    return NavItem.create(payload);
  }

  async listCertificates() {
    await this.ensureDefaults();
    return Certificate.find().sort({ sortOrder: 1, createdAt: 1 });
  }
  createCertificate(data: Record<string, unknown>) {
    return this.saveCertificate(data);
  }
  async updateCertificate(id: string, data: Record<string, unknown>) {
    const existing = await Certificate.findById(id).lean();
    if (!existing) throw new ApiError(404, "Certificate not found");
    const payload = await expandTextFields(
      data,
      ["title", "issuer", "description"],
      existing as Record<string, unknown>,
    );
    const doc = await Certificate.findByIdAndUpdate(id, payload, { new: true });
    if (!doc) throw new ApiError(404, "Certificate not found");
    await destroyRemovedCloudinaryUrls([existing.image], [doc.image]);
    return doc;
  }
  private async saveCertificate(data: Record<string, unknown>) {
    const payload = await expandTextFields(data, ["title", "issuer", "description"]);
    return Certificate.create(payload);
  }

  async listPartners() {
    await this.ensureDefaults();
    return Partner.find().sort({ sortOrder: 1, createdAt: 1 });
  }
  createPartner(data: Record<string, unknown>) {
    return this.savePartner(data);
  }
  async updatePartner(id: string, data: Record<string, unknown>) {
    const existing = await Partner.findById(id).lean();
    if (!existing) throw new ApiError(404, "Partner not found");
    const payload = await expandTextFields(data, ["name"], existing as Record<string, unknown>);
    const doc = await Partner.findByIdAndUpdate(id, payload, { new: true });
    if (!doc) throw new ApiError(404, "Partner not found");
    await destroyRemovedCloudinaryUrls([existing.image], [doc.image]);
    return doc;
  }
  private async savePartner(data: Record<string, unknown>) {
    const payload = await expandTextFields(data, ["name"]);
    return Partner.create(payload);
  }

  async deleteBanner(id: string) {
    const doc = await HeroBanner.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Banner not found");
    await destroyRemovedCloudinaryUrls([doc.image, doc.leftImage, doc.leftBottomImage, doc.tabletImage, doc.mobileImage], []);
    return doc;
  }
  async deleteNav(id: string) {
    const doc = await NavItem.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Nav item not found");
    return doc;
  }
  async deleteCertificate(id: string) {
    const doc = await Certificate.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Certificate not found");
    await destroyRemovedCloudinaryUrls([doc.image], []);
    return doc;
  }
  async deletePartner(id: string) {
    const doc = await Partner.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Partner not found");
    await destroyRemovedCloudinaryUrls([doc.image], []);
    return doc;
  }

  listBlogsAdmin() {
    return BlogPost.find().sort({ sortOrder: 1, createdAt: -1 });
  }

  async listPublishedBlogs(lang: PreferredLanguage = "en", limit = 12) {
    const posts = await BlogPost.find({ isPublished: true })
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit)
      .lean();
    return posts.map((item) => this.localizeBlog(item, lang));
  }

  async getPublishedBlog(slug: string, lang: PreferredLanguage = "en") {
    const post = await BlogPost.findOne({
      slug: decodeURIComponent(slug).trim().toLowerCase(),
      isPublished: true,
    }).lean();
    if (!post) throw new ApiError(404, "Blog post not found");
    return this.localizeBlog(post, lang);
  }

  async createBlog(data: {
    slug?: string;
    image?: string;
    title: ILocalizedText;
    excerpt?: ILocalizedText;
    body?: ILocalizedText;
    isPublished?: boolean;
    publishedAt?: Date | null;
    sortOrder?: number;
  }) {
    // Same pattern as product createProduct → buildAutoTranslations:
    // translate title / excerpt / body into all 5 locales before save.
    const translations = await buildBlogTranslations({
      title: data.title,
      excerpt: data.excerpt,
      body: data.body,
    });
    const slug = data.slug
      ? slugify(data.slug)
      : await uniqueSlug(translations.title);
    return BlogPost.create({
      image: data.image ?? "",
      title: translations.title,
      excerpt: translations.excerpt,
      body: translations.body,
      slug,
      isPublished: data.isPublished ?? false,
      sortOrder: data.sortOrder ?? 0,
      publishedAt: data.isPublished
        ? data.publishedAt || new Date()
        : data.publishedAt ?? null,
    });
  }

  async updateBlog(
    id: string,
    data: Partial<{
      slug: string;
      image: string;
      title: ILocalizedText;
      excerpt: ILocalizedText;
      body: ILocalizedText;
      isPublished: boolean;
      publishedAt: Date | null;
      sortOrder: number;
    }>,
  ) {
    const current = await BlogPost.findById(id);
    if (!current) throw new ApiError(404, "Blog post not found");
    const previousImage = current.image;
    if (data.slug) current.slug = await uniqueSlug({ en: data.slug, es: data.slug }, id);
    if (data.image !== undefined) current.image = data.image;

    if (data.title || data.excerpt || data.body) {
      // Same pattern as product updateProduct → buildAutoTranslations
      const translations = await buildBlogTranslations({
        title: data.title ?? current.title,
        excerpt: data.excerpt ?? current.excerpt,
        body: data.body ?? current.body,
        existing: {
          title: current.title,
          excerpt: current.excerpt,
          body: current.body,
        },
      });
      current.title = translations.title;
      current.excerpt = translations.excerpt;
      current.body = translations.body;
      current.markModified("title");
      current.markModified("excerpt");
      current.markModified("body");
    }

    if (data.sortOrder !== undefined) current.sortOrder = data.sortOrder;
    if (data.isPublished !== undefined) {
      current.isPublished = data.isPublished;
      if (data.isPublished && !current.publishedAt) current.publishedAt = new Date();
    }
    if (data.publishedAt !== undefined) current.publishedAt = data.publishedAt;
    await current.save();
    if (data.image !== undefined) {
      await destroyRemovedCloudinaryUrls([previousImage], [current.image]);
    }
    return current;
  }

  async deleteBlog(id: string) {
    const doc = await BlogPost.findByIdAndDelete(id);
    if (!doc) throw new ApiError(404, "Blog post not found");
    await destroyRemovedCloudinaryUrls([doc.image], []);
    return doc;
  }

  private localizeBlog(
    item: {
      _id: unknown;
      slug: string;
      image?: string;
      title?: ILocalizedText;
      excerpt?: ILocalizedText;
      body?: ILocalizedText;
      publishedAt?: Date | null;
    },
    lang: PreferredLanguage,
  ) {
    return {
      _id: String(item._id),
      slug: item.slug,
      image: item.image || "",
      title: pickText(item.title, lang),
      excerpt: pickText(item.excerpt, lang),
      body: pickText(item.body, lang),
      publishedAt: item.publishedAt,
    };
  }
}

export const cmsService = new CmsService();
