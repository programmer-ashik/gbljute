/**
 * Customization modules a product can open to buyers.
 * The admin ticks "Customizable" on a product, then picks a preset or the modules one by one.
 */
export const CUSTOMIZATION_MODULES = [
  "size",
  "colour",
  "material",
  "parts",
  "print",
  "template",
  "attachment",
  "requirement",
  "proposal",
] as const;

export type CustomizationModule = (typeof CUSTOMIZATION_MODULES)[number];

export const CUSTOMIZATION_PRESETS = ["jute-bag", "seagrass", "jute-rug", "custom"] as const;
export type CustomizationPreset = (typeof CUSTOMIZATION_PRESETS)[number];

/** The modules each preset opens. "custom" keeps whatever the admin ticked. */
export const PRESET_MODULES: Record<Exclude<CustomizationPreset, "custom">, CustomizationModule[]> = {
  "jute-bag": [...CUSTOMIZATION_MODULES],
  seagrass: ["colour", "requirement", "proposal"],
  "jute-rug": ["size", "colour", "attachment", "requirement", "proposal"],
};

/** Parts a buyer can change on a bag. The admin lists the choices per part on each product. */
export const CUSTOMIZATION_PARTS = ["handles", "lining", "zipper"] as const;
export type CustomizationPart = (typeof CUSTOMIZATION_PARTS)[number];

/** Starter print and finish methods (labels only; prices are never assumed). */
export const DEFAULT_PRINT_OPTIONS = [
  { key: "laminated", label: { en: "Laminated", es: "Laminado", nl: "Gelamineerd", de: "Laminiert", ar: "مغلف" } },
  { key: "unlaminated", label: { en: "Unlaminated", es: "Sin laminar", nl: "Ongelamineerd", de: "Unlaminiert", ar: "غير مغلف" } },
  { key: "logo-only", label: { en: "Logo only", es: "Solo logotipo", nl: "Alleen logo", de: "Nur Logo", ar: "الشعار فقط" } },
  { key: "screen-print", label: { en: "Screen print", es: "Serigrafía", nl: "Zeefdruk", de: "Siebdruck", ar: "طباعة بالشاشة الحريرية" } },
  { key: "embroidery", label: { en: "Embroidery", es: "Bordado", nl: "Borduurwerk", de: "Stickerei", ar: "تطريز" } },
];

/** Limits for what a buyer can send with one quote line. */
export const CUSTOM_SPEC_LIMITS = {
  attachments: 5,
  text: 2000,
  other: 200,
  dimensionCm: 1000,
} as const;
