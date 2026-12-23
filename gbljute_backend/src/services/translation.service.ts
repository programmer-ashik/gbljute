import PQueue from "p-queue";
import { AsyncLocalStorage } from "node:async_hooks";
import { env } from "../config/env.js";
import logger from "../config/logger.js";
import {
  DEFAULT_LOCALE,
  emptyLocaleMap,
  SUPPORTED_LOCALES,
  type LocaleMap,
  type SupportedLocale,
} from "../constants/locales.js";

const CHUNK_SIZE = 4500;
const RATE_LIMIT_COOLDOWN_MS = 100_000;
const deferredProductStore = new AsyncLocalStorage<boolean>();
const failureStore = new AsyncLocalStorage<{ count: number }>();
let googleRateLimitedUntil = 0;
let myMemoryRateLimitedUntil = 0;
/** Product writes prepare source/manual text only; the durable job translates later. */
export const withDeferredTranslations = <T>(
  work: () => Promise<T>,
): Promise<T> => deferredProductStore.run(true, work);
export const withDeferredProductTranslations = withDeferredTranslations;
export const trackTranslationFailures = async <T>(
  work: () => Promise<T>,
): Promise<{ value: T; failed: boolean }> => {
  const state = { count: 0 };
  const value = await failureStore.run(state, work);
  return { value, failed: state.count > 0 };
};

/** Keep requests slow enough to avoid Google Translate IP rate limits. */
const queue = new PQueue({ concurrency: 1, interval: 1500, intervalCap: 1 });
const cache = new Map<string, string>();

const cacheKey = (text: string, from: SupportedLocale, to: SupportedLocale) =>
  `${from}:${to}:${text}`;

const retryDelayMs = (response: Response) => {
  const retryAfter = response.headers.get("retry-after");
  if (!retryAfter) return RATE_LIMIT_COOLDOWN_MS;
  const seconds = Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 10 * 60_000);
  }
  const date = Date.parse(retryAfter);
  return Number.isNaN(date)
    ? RATE_LIMIT_COOLDOWN_MS
    : Math.min(Math.max(date - Date.now(), 0), 10 * 60_000);
};

const googleTranslationText = (payload: unknown): string => {
  if (!Array.isArray(payload) || !Array.isArray(payload[0])) return "";
  return payload[0]
    .map((part) => Array.isArray(part) && typeof part[0] === "string"
      ? part[0]
      : "")
    .join("")
    .trim();
};

async function translateWithGoogle(
  text: string,
  from: SupportedLocale,
  to: SupportedLocale,
  signal: AbortSignal,
): Promise<string> {
  const url = new URL("https://translate.googleapis.com/translate_a/single");
  url.searchParams.set("client", "gtx");
  url.searchParams.set("sl", from);
  url.searchParams.set("tl", to);
  url.searchParams.set("dt", "t");
  url.searchParams.set("q", text);

  const response = await fetch(url, {
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(env.TRANSLATION_REQUEST_TIMEOUT_MS),
    ]),
  });
  if (!response.ok) {
    if (response.status === 429) {
      googleRateLimitedUntil = Date.now() + retryDelayMs(response);
    }
    throw new Error(`Google Translate HTTP ${response.status}`);
  }

  const translated = googleTranslationText(await response.json());
  if (!translated) throw new Error("Google Translate response unavailable");
  return translated;
}

async function translateWithMyMemory(
  text: string,
  from: SupportedLocale,
  to: SupportedLocale,
  signal: AbortSignal,
): Promise<string> {
  const MM_CHUNK = 450;
  if (text.length > MM_CHUNK) {
    const parts: string[] = [];
    for (let index = 0; index < text.length; index += MM_CHUNK) {
      parts.push(text.slice(index, index + MM_CHUNK));
    }
    const chunks: string[] = [];
    for (const part of parts) {
      chunks.push(await translateWithMyMemory(part, from, to, signal));
    }
    return chunks.join("");
  }

  const url = new URL("https://api.mymemory.translated.net/get");
  url.searchParams.set("q", text);
  url.searchParams.set("langpair", `${from}|${to}`);
  const response = await fetch(url, {
    signal: AbortSignal.any([
      signal,
      AbortSignal.timeout(env.TRANSLATION_REQUEST_TIMEOUT_MS),
    ]),
  });
  if (!response.ok) {
    if (response.status === 429) {
      myMemoryRateLimitedUntil = Date.now() + retryDelayMs(response);
    }
    throw new Error(`MyMemory HTTP ${response.status}`);
  }
  const payload = (await response.json()) as {
    responseData?: { translatedText?: string };
    responseStatus?: number | string;
  };
  const translated = payload.responseData?.translatedText?.trim();
  const status = Number(payload.responseStatus);
  if (!translated || (status && status !== 200)) {
    if (status === 429)
      myMemoryRateLimitedUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
    throw new Error("MyMemory translation unavailable");
  }
  return translated;
}

async function translateChunk(
  text: string,
  from: SupportedLocale,
  to: SupportedLocale,
  signal: AbortSignal,
): Promise<string> {
  if (Date.now() >= googleRateLimitedUntil) {
    try {
      const translated = await translateWithGoogle(text, from, to, signal);
      if (translated) return translated;
    } catch (error) {
      if (signal.aborted) throw error;
      const message = error instanceof Error ? error.message : String(error);
      if (/429|rate/i.test(message) && Date.now() >= googleRateLimitedUntil) {
        googleRateLimitedUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
      }
      logger.warn(
        `Google Translate ${from}->${to} unavailable; trying MyMemory fallback`,
      );
    }
  }
  if (Date.now() < myMemoryRateLimitedUntil)
    throw new Error("Translation providers rate-limited");
  return translateWithMyMemory(text, from, to, signal);
}

export async function translateText(
  text: string,
  from: SupportedLocale,
  to: SupportedLocale,
): Promise<string> {
  const source = text.trim();
  if (!source || from === to) return text;
  const key = cacheKey(source, from, to);
  const cached = cache.get(key);
  if (cached) return cached;
  const textBudget = failureStore.getStore()
    ? env.TRANSLATION_JOB_TIMEOUT_MS
    : env.TRANSLATION_CREATE_TIMEOUT_MS;
  const remaining = textBudget;
  if (
    remaining <= 0 ||
    (Date.now() < googleRateLimitedUntil &&
      Date.now() < myMemoryRateLimitedUntil)
  ) {
    const state = failureStore.getStore();
    if (state) state.count += 1;
    return text;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), remaining);
  try {
    const chunks: string[] = [];
    for (let index = 0; index < source.length; index += CHUNK_SIZE) {
      if (controller.signal.aborted) {
        const state = failureStore.getStore();
        if (state) state.count += 1;
        return text;
      }
      const part = source.slice(index, index + CHUNK_SIZE);
      const queued = queue.add(
        () => translateChunk(part, from, to, controller.signal),
        { signal: controller.signal },
      );
      // A provider can ignore AbortSignal. Bound the caller independently so
      // product creation can save source text while the provider winds down.
      const aborted = new Promise<never>((_, reject) => {
        if (controller.signal.aborted)
          reject(new Error("Translation deadline exceeded"));
        else
          controller.signal.addEventListener(
            "abort",
            () => reject(new Error("Translation deadline exceeded")),
            { once: true },
          );
      });
      const translated = await Promise.race([queued, aborted]);
      if (!translated) {
        const state = failureStore.getStore();
        if (state) state.count += 1;
        return text;
      }
      chunks.push(translated);
    }
    const translated = chunks.join("");
    if (translated.trim() !== source) cache.set(key, translated);
    return translated;
  } catch (error) {
    const state = failureStore.getStore();
    if (state) state.count += 1;
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(
      `Translation ${from}->${to} failed: ${message}. Using source text.`,
    );
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export const resolveSourceLocale = (
  values: Partial<LocaleMap> | undefined,
  fallbackText?: string,
  fallbackLocale: SupportedLocale = DEFAULT_LOCALE,
): { text: string; from: SupportedLocale } | null => {
  if (values?.[fallbackLocale]?.trim()) {
    return { text: values[fallbackLocale]!.trim(), from: fallbackLocale };
  }
  if (values) {
    for (const locale of SUPPORTED_LOCALES) {
      const value = values[locale]?.trim();
      if (value) return { text: value, from: locale };
    }
  }
  if (fallbackText?.trim()) {
    return { text: fallbackText.trim(), from: fallbackLocale };
  }
  return null;
};

/**
 * Product-style input: keep English (or source) plus only *distinct* manual
 * localizations. Drop empty values and English-mirrored placeholders that the
 * admin UI often copies into every locale key.
 */
export const toSourceLocaleInput = (
  provided?: Partial<LocaleMap> | null,
  preferredSource: SupportedLocale = DEFAULT_LOCALE,
): Partial<LocaleMap> => {
  if (!provided) return {};
  const source = resolveSourceLocale(provided, undefined, preferredSource);
  if (!source) return {};

  const input: Partial<LocaleMap> = { [source.from]: source.text };
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === source.from) continue;
    const value = provided[locale]?.trim();
    if (value && value !== source.text) {
      input[locale] = value;
    }
  }
  return input;
};

/**
 * True when a locale value is a real manual localization (not empty and not a
 * verbatim copy of the source-language text).
 */
const isDistinctLocalization = (
  value: string | undefined,
  sourceText: string,
  locale: SupportedLocale,
  sourceLocale: SupportedLocale,
) => {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  if (locale === sourceLocale) return true;
  return trimmed !== sourceText.trim();
};

/** Up to four words and 40 characters: a name or label, not a sentence. */
export const isSameWordTranslation = (text: string) => {
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= 40 && trimmed.split(/\s+/).length <= 4;
};

export async function fillLocaleMap(
  provided: Partial<LocaleMap> | undefined,
  fallbackText?: string,
  fallbackLocale: SupportedLocale = DEFAULT_LOCALE,
  existing?: Partial<LocaleMap>,
  refresh = false,
): Promise<LocaleMap> {
  const map = emptyLocaleMap();
  const normalized = toSourceLocaleInput(provided, fallbackLocale);
  const source = resolveSourceLocale(normalized, fallbackText, fallbackLocale);
  if (!source) {
    return { ...map, ...(existing ?? {}) };
  }

  const sourceText = source.text.trim();
  map[source.from] = sourceText;

  if (deferredProductStore.getStore()) {
    for (const locale of SUPPORTED_LOCALES) {
      if (locale === source.from) continue;
      const explicit = normalized[locale]?.trim();
      if (isDistinctLocalization(explicit, sourceText, locale, source.from)) {
        map[locale] = explicit as string;
      } else if (
        !refresh &&
        isDistinctLocalization(
          existing?.[locale],
          sourceText,
          locale,
          source.from,
        )
      ) {
        map[locale] = existing![locale] as string;
      }
    }
    return map;
  }

  // Translate locales one-by-one (same queue as products) to avoid 429 bursts.
  for (const locale of SUPPORTED_LOCALES) {
    if (locale === source.from) continue;

    const explicit = normalized[locale]?.trim();
    if (isDistinctLocalization(explicit, sourceText, locale, source.from)) {
      map[locale] = explicit as string;
      continue;
    }

    if (
      !refresh &&
      isDistinctLocalization(
        existing?.[locale],
        sourceText,
        locale,
        source.from,
      )
    ) {
      map[locale] = existing![locale] as string;
      continue;
    }

    try {
      const state = failureStore.getStore();
      const failuresBefore = state?.count ?? 0;
      const translated = await translateText(source.text, source.from, locale);
      const providerFailed = (state?.count ?? 0) > failuresBefore;
      if (translated.trim() === sourceText) {
        // Short names such as "Natural" (es) or "Bangladesh" (nl) are spelled
        // the same in both languages: that is a real translation, not a failure.
        if (!providerFailed && isSameWordTranslation(sourceText)) {
          map[locale] = sourceText;
          continue;
        }
        if (state && !providerFailed) state.count += 1;
        map[locale] = "";
      } else {
        map[locale] = translated;
      }
    } catch (error) {
      logger.warn(
        `fillLocaleMap ${source.from}->${locale} failed: ${(error as Error).message}. Keeping source text.`,
      );
      const state = failureStore.getStore();
      if (state) state.count += 1;
      map[locale] = "";
    }
  }

  return map;
}

/**
 * Expand an English (or partial) localized object into all supported locales.
 * Same behavior products use via buildFieldTranslations / expandFromEnglish.
 */
export async function expandFromEnglish(
  provided?: Partial<LocaleMap> | null,
  existing?: Partial<LocaleMap> | null,
  options: { refresh?: boolean; fallback?: string } = {},
): Promise<LocaleMap> {
  const normalized = toSourceLocaleInput(provided);
  const en =
    normalized.en?.trim() ||
    options.fallback?.trim() ||
    existing?.en?.trim() ||
    "";

  const refresh =
    options.refresh ??
    Boolean(en && existing?.en?.trim() && existing.en.trim() !== en);

  return fillLocaleMap(
    { ...normalized, ...(en ? { en } : {}) },
    en || undefined,
    DEFAULT_LOCALE,
    existing ?? undefined,
    refresh,
  );
}

export async function expandLocalizedFields<
  T extends Record<string, Partial<LocaleMap> | undefined | null>,
>(
  fields: T,
  existing?: Partial<Record<keyof T, Partial<LocaleMap> | null | undefined>>,
): Promise<Record<keyof T, LocaleMap>> {
  const result = {} as Record<keyof T, LocaleMap>;
  // Sequential like product buildFieldTranslations (title → description → seo).
  for (const key of Object.keys(fields) as Array<keyof T>) {
    result[key] = await expandFromEnglish(
      fields[key] as Partial<LocaleMap> | null | undefined,
      existing?.[key] as Partial<LocaleMap> | null | undefined,
    );
  }
  return result;
}

export type ProductFieldTranslations = {
  title: LocaleMap;
  description: LocaleMap;
  seoTitle: LocaleMap;
};

const sourceChanged = (
  provided: Partial<LocaleMap> | undefined,
  fallbackText: string | undefined,
  fallbackLocale: SupportedLocale,
  existing?: Partial<LocaleMap>,
) => {
  const source = resolveSourceLocale(
    toSourceLocaleInput(provided, fallbackLocale),
    fallbackText,
    fallbackLocale,
  );
  if (!source) return false;
  if (!existing?.[source.from]?.trim()) return true;
  return existing[source.from]!.trim() !== source.text.trim();
};

export async function buildFieldTranslations(input: {
  title?: Partial<LocaleMap>;
  description?: Partial<LocaleMap>;
  seoTitle?: Partial<LocaleMap>;
  primaryTitle?: string;
  primaryDescription?: string;
  sourceLocale?: SupportedLocale;
  existing?: {
    title?: Partial<LocaleMap>;
    description?: Partial<LocaleMap>;
    seoTitle?: Partial<LocaleMap>;
  };
}): Promise<ProductFieldTranslations> {
  const sourceLocale = input.sourceLocale ?? DEFAULT_LOCALE;
  const refreshTitle = sourceChanged(
    input.title,
    input.primaryTitle,
    sourceLocale,
    input.existing?.title,
  );
  const refreshDescription = sourceChanged(
    input.description,
    input.primaryDescription,
    sourceLocale,
    input.existing?.description,
  );
  const title = await fillLocaleMap(
    toSourceLocaleInput(input.title, sourceLocale),
    input.primaryTitle,
    sourceLocale,
    input.existing?.title,
    refreshTitle,
  );
  const description = await fillLocaleMap(
    toSourceLocaleInput(input.description, sourceLocale),
    input.primaryDescription,
    sourceLocale,
    input.existing?.description,
    refreshDescription,
  );
  const seoSource = SUPPORTED_LOCALES.some((locale) =>
    input.seoTitle?.[locale]?.trim(),
  )
    ? toSourceLocaleInput(input.seoTitle, sourceLocale)
    : title;
  const seoTitle = await fillLocaleMap(
    seoSource,
    title[sourceLocale] || input.primaryTitle,
    sourceLocale,
    input.existing?.seoTitle,
    refreshTitle,
  );
  return { title, description, seoTitle };
}

export type BlogFieldTranslations = {
  title: LocaleMap;
  excerpt: LocaleMap;
  body: LocaleMap;
};

/**
 * Blog auto-translate — same pipeline as product buildFieldTranslations:
 * translate title → excerpt → body into all 5 supported locales before save.
 */
export async function buildBlogTranslations(input: {
  title?: Partial<LocaleMap> | null;
  excerpt?: Partial<LocaleMap> | null;
  body?: Partial<LocaleMap> | null;
  existing?: {
    title?: Partial<LocaleMap> | null;
    excerpt?: Partial<LocaleMap> | null;
    body?: Partial<LocaleMap> | null;
  };
}): Promise<BlogFieldTranslations> {
  const titleInput = toSourceLocaleInput(input.title);
  const excerptInput = toSourceLocaleInput(input.excerpt);
  const bodyInput = toSourceLocaleInput(input.body);

  const refreshTitle = sourceChanged(
    titleInput,
    titleInput.en,
    DEFAULT_LOCALE,
    input.existing?.title ?? undefined,
  );
  const refreshExcerpt = sourceChanged(
    excerptInput,
    excerptInput.en,
    DEFAULT_LOCALE,
    input.existing?.excerpt ?? undefined,
  );
  const refreshBody = sourceChanged(
    bodyInput,
    bodyInput.en,
    DEFAULT_LOCALE,
    input.existing?.body ?? undefined,
  );

  const title = await fillLocaleMap(
    titleInput,
    titleInput.en,
    DEFAULT_LOCALE,
    input.existing?.title ?? undefined,
    refreshTitle,
  );
  const excerpt = await fillLocaleMap(
    excerptInput,
    excerptInput.en,
    DEFAULT_LOCALE,
    input.existing?.excerpt ?? undefined,
    refreshExcerpt,
  );
  const body = await fillLocaleMap(
    bodyInput,
    bodyInput.en,
    DEFAULT_LOCALE,
    input.existing?.body ?? undefined,
    refreshBody,
  );

  return { title, excerpt, body };
}

export const inferSourceLocale = (
  maps: Array<Partial<LocaleMap> | undefined>,
): SupportedLocale => {
  for (const map of maps) {
    const source = resolveSourceLocale(map);
    if (source) return source.from;
  }
  return DEFAULT_LOCALE;
};
