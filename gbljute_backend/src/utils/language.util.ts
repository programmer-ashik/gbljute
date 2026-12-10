import mongoose from "mongoose";
import { PreferredLanguage } from "../models/user.model.js";
import { OrderStatus } from "../models/order.model.js";
import { DEFAULT_LOCALE, type SupportedLocale } from "../constants/locales.js";

const isPlainObject = (value: object) => {
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

const isObjectId = (value: object) =>
  value instanceof mongoose.Types.ObjectId ||
  (value as { _bsontype?: string })._bsontype === "ObjectId";

type LocaleBucket = { name?: string; description?: string };

export type Translatable = {
  name?: string;
  description?: string;
  translations?: {
    title?: Partial<Record<SupportedLocale, string>>;
    description?: Partial<Record<SupportedLocale, string>>;
    seoTitle?: Partial<Record<SupportedLocale, string>>;
    en?: LocaleBucket;
    es?: LocaleBucket;
    nl?: LocaleBucket;
    de?: LocaleBucket;
    ar?: LocaleBucket;
  };
};

const localeName = (entity: Translatable, language: SupportedLocale) =>
  entity.translations?.title?.[language] ||
  entity.translations?.[language]?.name ||
  entity.name;

const localeDescription = (entity: Translatable, language: SupportedLocale) =>
  entity.translations?.description?.[language] ||
  entity.translations?.[language]?.description ||
  entity.description;

export const getLocalizedField = <T extends Translatable>(
  entity: T,
  language: PreferredLanguage = DEFAULT_LOCALE,
) => {
  const translated = entity.translations?.[language];
  return {
    ...entity,
    name: localeName(entity, language) || entity.name,
    description: localeDescription(entity, language) || entity.description,
    localizedName: localeName(entity, language) || entity.name,
    seoTitle:
      entity.translations?.seoTitle?.[language] ||
      translated?.name ||
      entity.name,
  };
};

const ORDER_STATUS_LABELS: Record<
  "en" | "es",
  Record<OrderStatus, string>
> &
  Partial<Record<PreferredLanguage, Record<OrderStatus, string>>> = {
  en: {
    pending: "Pending",
    paid: "Paid",
    processing: "Processing",
    shipped: "Shipped",
    delivered: "Delivered",
    cancelled: "Cancelled",
  },
  es: {
    pending: "Pendiente",
    paid: "Pagado",
    processing: "En proceso",
    shipped: "Enviado",
    delivered: "Entregado",
    cancelled: "Cancelado",
  },
  nl: {
    pending: "In behandeling",
    paid: "Betaald",
    processing: "In verwerking",
    shipped: "Verzonden",
    delivered: "Geleverd",
    cancelled: "Geannuleerd",
  },
  de: {
    pending: "Ausstehend",
    paid: "Bezahlt",
    processing: "In Bearbeitung",
    shipped: "Versandt",
    delivered: "Geliefert",
    cancelled: "Storniert",
  },
  ar: {
    pending: "قيد الانتظار",
    paid: "مدفوع",
    processing: "قيد المعالجة",
    shipped: "تم الشحن",
    delivered: "تم التسليم",
    cancelled: "ملغى",
  },
};

export const getOrderStatusLabel = (
  status: OrderStatus,
  language: PreferredLanguage = DEFAULT_LOCALE,
) => ORDER_STATUS_LABELS[language]?.[status] || ORDER_STATUS_LABELS.en[status];

const apiMessages: Record<string, Partial<Record<PreferredLanguage, string>> & { en: string; es: string }> = {
  UNAUTHORIZED: { en: "Unauthorized", es: "No autorizado" },
  INVALID_CREDENTIALS: { en: "Invalid credentials", es: "Credenciales inválidas" },
  VALIDATION_ERROR: { en: "Validation error", es: "Error de validación" },
  NOT_FOUND: { en: "Not found", es: "No encontrado" },
  CATEGORY_NOT_FOUND: {
    en: "Category not found",
    es: "Categoría no encontrada",
  },
  INTERNAL_SERVER_ERROR: {
    en: "Internal Server Error",
    es: "Error interno del servidor",
  },
};

export const getApiMessage = (
  code: string | undefined,
  fallback: string,
  language: PreferredLanguage = DEFAULT_LOCALE,
) => {
  if (!code || !apiMessages[code]) {
    return fallback;
  }
  return apiMessages[code][language] || apiMessages[code].en || fallback;
};

export const localizePayload = (
  value: unknown,
  language: PreferredLanguage,
  seen = new WeakSet<object>(),
): unknown => {
  if (!value || typeof value !== "object") {
    return value;
  }

  if (value instanceof Date || Buffer.isBuffer(value)) {
    return value;
  }

  if (isObjectId(value)) {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map((item) => localizePayload(item, language, seen));
  }

  if (!isPlainObject(value)) {
    return value;
  }

  if (seen.has(value)) {
    return value;
  }
  seen.add(value);

  const source = value as Record<string, unknown>;
  const next: Record<string, unknown> = { ...source };

  if (source.translations && typeof source.translations === "object") {
    const localized = getLocalizedField(source as Translatable, language);
    next.name = localized.name;
    next.description = localized.description;
    next.localizedName = localized.localizedName;
    next.seoTitle = localized.seoTitle;
  }

  if (typeof source.status === "string" && !source.statusLabel) {
    const status = source.status as OrderStatus;
    const labels = ["pending", "paid", "processing", "shipped", "delivered", "cancelled"];
    if (labels.includes(status)) {
      next.statusLabel = getOrderStatusLabel(status, language);
    }
  }

  for (const [key, nested] of Object.entries(next)) {
    if (key === "translations") {
      continue;
    }
    next[key] = localizePayload(nested, language, seen);
  }

  return next;
};
