import { emptyLocaleMap, type LocaleMap } from "./locales.js";

type CatalogSize = "S" | "M" | "L" | "XL" | "ONE";

export const COLOR_LABELS: Record<string, LocaleMap> = {
  Natural: { en: "Natural", es: "Natural", nl: "Naturel", de: "Natur", ar: "طبيعي" },
  Brown: { en: "Brown", es: "Marrón", nl: "Bruin", de: "Braun", ar: "بني" },
  Black: { en: "Black", es: "Negro", nl: "Zwart", de: "Schwarz", ar: "أسود" },
  White: { en: "White", es: "Blanco", nl: "Wit", de: "Weiß", ar: "أبيض" },
  Green: { en: "Green", es: "Verde", nl: "Groen", de: "Grün", ar: "أخضر" },
  Blue: { en: "Blue", es: "Azul", nl: "Blauw", de: "Blau", ar: "أزرق" },
};

export const SIZE_LABELS: Record<CatalogSize, LocaleMap> = {
  S: { en: "Small", es: "Pequeño", nl: "Klein", de: "Klein", ar: "صغير" },
  M: { en: "Medium", es: "Mediano", nl: "Middel", de: "Mittel", ar: "متوسط" },
  L: { en: "Large", es: "Grande", nl: "Groot", de: "Groß", ar: "كبير" },
  XL: {
    en: "Extra large",
    es: "Extra grande",
    nl: "Extra groot",
    de: "Extra groß",
    ar: "كبير جداً",
  },
  ONE: {
    en: "One size",
    es: "Talla única",
    nl: "Eén maat",
    de: "Einheitsgröße",
    ar: "مقاس واحد",
  },
};

export const colorLocaleMap = (color: string): LocaleMap => ({
  ...emptyLocaleMap(),
  ...(COLOR_LABELS[color] ?? { en: color, es: color, nl: color, de: color, ar: color }),
});

export const sizeLocaleMap = (size: CatalogSize): LocaleMap => ({
  ...emptyLocaleMap(),
  ...SIZE_LABELS[size],
});
