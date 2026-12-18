import { z } from "zod";
import { isCatalogueTemplateImagePath } from "../utils/catalogue-template-image.js";

/**
 * PDF catalogue design: every visual and text option the admin can control.
 * Stored as one document; read back through `catalogueDesignSchema` so new
 * fields always fall back to the defaults below.
 */
const text = (max = 400) => z.string().trim().max(max);
const localized = (max = 400) => z.object({
  en: text(max), es: text(max), nl: text(max), de: text(max), ar: text(max),
}).strict();
const color = z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour");
const image = z.string().trim().max(2048).refine(
  value => !value || /^https:\/\//.test(value) || isCatalogueTemplateImagePath(value),
  "Use an HTTPS image URL or an uploaded template image",
);

export const DESIGN_FONTS = ["jakarta", "inter", "serif", "sans"] as const;
export const HEADER_SLOTS = ["none", "brand", "logo", "text", "section", "page", "date", "website", "catalogueTitle"] as const;
export const PRODUCT_FIELDS = ["description", "material", "moq", "hsCode", "origin", "itemCode", "customizable"] as const;
export const TABLE_COLUMNS = ["sku", "color", "size", "dimensions", "weight"] as const;

const slot = z.enum(HEADER_SLOTS);
const bar = z.object({
  enabled: z.boolean(),
  left: slot, center: slot, right: slot,
  text: localized(120),
  textColor: color,
  background: color,
  transparent: z.boolean(),
  size: z.number().min(6).max(14),
  divider: z.boolean(),
}).strict();

/* ---------- free design (drag and drop) for cover and back page; units: mm on an A4 page ---------- */
export const CANVAS_FIELDS = ["brandName", "catalogueTitle", "website", "date", "collections", "contacts", "addresses"] as const;
export const CANVAS_QR_TARGETS = ["catalogue", "quote", "contact", "register"] as const;
const elementBase = {
  id: z.string().trim().min(1).max(40),
  x: z.number().min(-100).max(310),
  y: z.number().min(-100).max(400),
  w: z.number().min(0.2).max(420),
  h: z.number().min(0.2).max(500),
  rotation: z.number().min(-360).max(360),
  opacity: z.number().min(0).max(1),
  locked: z.boolean(),
};
const textStyle = {
  font: z.enum(DESIGN_FONTS),
  size: z.number().min(4).max(140),
  weight: z.union([z.literal(300), z.literal(400), z.literal(500), z.literal(600), z.literal(700), z.literal(800)]),
  color,
  align: z.enum(["left", "center", "right"]),
  valign: z.enum(["top", "middle", "bottom"]),
  lineHeight: z.number().min(0.7).max(3),
  letterSpacing: z.number().min(-0.1).max(1),
  uppercase: z.boolean(),
  italic: z.boolean(),
};
export const canvasElementSchema = z.discriminatedUnion("type", [
  z.object({ ...elementBase, type: z.literal("text"), text: localized(1000), ...textStyle }).strict(),
  z.object({ ...elementBase, type: z.literal("field"), field: z.enum(CANVAS_FIELDS), ...textStyle }).strict(),
  z.object({ ...elementBase, type: z.literal("image"), src: image, fit: z.enum(["cover", "contain"]), radius: z.number().min(0).max(200) }).strict(),
  z.object({ ...elementBase, type: z.literal("shape"), shape: z.enum(["rect", "ellipse"]), fill: color, noFill: z.boolean(), stroke: color, strokeWidth: z.number().min(0).max(20), radius: z.number().min(0).max(200) }).strict(),
  z.object({ ...elementBase, type: z.literal("qr"), target: z.enum(CANVAS_QR_TARGETS), dark: color, light: color }).strict(),
  z.object({ ...elementBase, type: z.literal("logo"), variant: z.enum(["light", "dark"]) }).strict(),
]);
export type CanvasElement = z.infer<typeof canvasElementSchema>;
const canvas = z.object({ elements: z.array(canvasElementSchema).max(80) }).strict();

const fullPage = z.object({
  enabled: z.boolean(),
  mode: z.enum(["template", "custom"]),
  canvas,
  layout: z.enum(["split", "full", "centered"]),
  background: color,
  textColor: color,
  accentColor: color,
  backgroundImage: image,
  overlayOpacity: z.number().int().min(0).max(95),
  image,
  imageRatio: z.enum(["4:5", "1:1", "3:4"]),
  kicker: localized(120),
  title: localized(160),
  text: localized(600),
  showQr: z.boolean(),
  qrTarget: z.enum(["catalogue", "quote", "contact", "register"]),
  qrText: localized(160),
  showDate: z.boolean(),
}).strict();

export const catalogueDesignSchema = z.object({
  brand: z.object({
    name: text(60),
    logo: image,
    logoOnDark: image,
    website: text(120),
    catalogueTitle: localized(120),
  }).strict(),
  theme: z.object({
    preset: z.enum(["forest", "sage", "charcoal", "custom"]),
    colors: z.object({
      primary: color, primaryDark: color, page: color, card: color, text: color,
      muted: color, accent: color, line: color, tableHeader: color, tableHeaderText: color, tableStripe: color,
    }).strict(),
    fonts: z.object({ heading: z.enum(DESIGN_FONTS), body: z.enum(DESIGN_FONTS) }).strict(),
    sizes: z.object({
      coverTitle: z.number().min(18).max(64),
      pageTitle: z.number().min(12).max(40),
      productTitle: z.number().min(9).max(26),
      body: z.number().min(6.5).max(13),
      table: z.number().min(6).max(11),
    }).strict(),
    radius: z.enum(["none", "small", "large"]),
    margin: z.number().min(8).max(25),
  }).strict(),
  header: bar,
  footer: bar,
  cover: fullPage.extend({ showCollections: z.boolean(), showHeaderBar: z.boolean() }).strict(),
  contents: z.object({
    enabled: z.boolean(),
    kicker: localized(120),
    collectionsTitle: localized(120),
    showCollections: z.boolean(),
    stepsTitle: localized(120),
    showSteps: z.boolean(),
    steps: z.array(z.object({ title: localized(80), text: localized(240) }).strict()).max(8),
    showPriceNote: z.boolean(),
    priceNote: localized(300),
  }).strict(),
  dividers: z.object({
    enabled: z.boolean(),
    showDescription: z.boolean(),
    showCount: z.boolean(),
  }).strict(),
  products: z.object({
    perPage: z.union([z.literal(1), z.literal(2), z.literal(4)]),
    imageRatio: z.enum(["4:5", "1:1"]),
    extraImages: z.union([z.literal(0), z.literal(2), z.literal(4)]),
    fields: z.array(z.object({ key: z.enum(PRODUCT_FIELDS), enabled: z.boolean() }).strict()).max(PRODUCT_FIELDS.length),
    columns: z.array(z.object({ key: z.enum(TABLE_COLUMNS), enabled: z.boolean() }).strict()).max(TABLE_COLUMNS.length),
    showQr: z.boolean(),
    sort: z.enum(["name", "sku"]),
    categories: z.array(text(200)).max(100),
  }).strict(),
  back: fullPage.extend({ showContacts: z.boolean(), showAddresses: z.boolean() }).strict(),
}).strict();

export type CatalogueDesign = z.infer<typeof catalogueDesignSchema>;
export type Localized = CatalogueDesign["brand"]["catalogueTitle"];

const l = (en: string, es = "", nl = "", de = "", ar = ""): Localized => ({ en, es, nl, de, ar });

export const THEME_PRESETS: Record<Exclude<CatalogueDesign["theme"]["preset"], "custom">, CatalogueDesign["theme"]["colors"]> = {
  forest: {
    primary: "#1f3d2b", primaryDark: "#14271c", page: "#fbf9f5", card: "#ffffff", text: "#1a1a1a",
    muted: "#5c574e", accent: "#c4a574", line: "#ddd4c5", tableHeader: "#1f3d2b", tableHeaderText: "#fbf9f5", tableStripe: "#f3eee5",
  },
  sage: {
    primary: "#6d7c61", primaryDark: "#4c5843", page: "#fbf9f5", card: "#ffffff", text: "#1a1a1a",
    muted: "#5c574e", accent: "#c4a574", line: "#ddd4c5", tableHeader: "#6d7c61", tableHeaderText: "#fbf9f5", tableStripe: "#f1efe8",
  },
  charcoal: {
    primary: "#2b2b2b", primaryDark: "#1a1a1a", page: "#faf8f4", card: "#ffffff", text: "#1a1a1a",
    muted: "#5c574e", accent: "#c4a574", line: "#ddd4c5", tableHeader: "#2b2b2b", tableHeaderText: "#faf8f4", tableStripe: "#f2efe9",
  },
};

export const defaultCatalogueDesign = (): CatalogueDesign => ({
  brand: {
    name: "GBL JUTE",
    logo: "",
    logoOnDark: "",
    website: "gbltrade.es",
    catalogueTitle: l("Wholesale catalogue", "Catálogo mayorista", "Groothandelscatalogus", "Großhandelskatalog", "كتالوج الجملة"),
  },
  theme: {
    preset: "forest",
    colors: { ...THEME_PRESETS.forest },
    fonts: { heading: "jakarta", body: "inter" },
    sizes: { coverTitle: 30, pageTitle: 22, productTitle: 15, body: 8.5, table: 7.5 },
    radius: "small",
    margin: 16,
  },
  header: {
    // Logo on the left (brand name until a logo is uploaded), like the book view.
    enabled: true, left: "logo", center: "none", right: "section", text: l(""),
    textColor: "#5c574e", background: "#fbf9f5", transparent: true, size: 7.5, divider: true,
  },
  footer: {
    enabled: true, left: "website", center: "catalogueTitle", right: "page", text: l(""),
    textColor: "#5c574e", background: "#fbf9f5", transparent: true, size: 7.5, divider: true,
  },
  cover: {
    enabled: true,
    mode: "template",
    canvas: { elements: [] },
    layout: "split",
    background: "#1f3d2b",
    textColor: "#fbf9f5",
    accentColor: "#c4a574",
    backgroundImage: "",
    overlayOpacity: 60,
    image: "",
    imageRatio: "4:5",
    kicker: l("Wholesale catalogue", "Catálogo mayorista", "Groothandelscatalogus", "Großhandelskatalog", "كتالوج الجملة"),
    title: l(
      "Jute and seagrass products for your business",
      "Productos de yute y fibra marina para su empresa",
      "Jute- en zeegrasproducten voor uw bedrijf",
      "Jute- und Seegrasprodukte für Ihr Unternehmen",
      "منتجات الجوت وعشب البحر لأعمالك",
    ),
    text: l(
      "Bags, totes, rugs and home décor, handmade and available for custom orders.",
      "Bolsas, totes, alfombras y decoración, hechos a mano y disponibles para pedidos personalizados.",
      "Tassen, totes, vloerkleden en woondecoratie, handgemaakt en beschikbaar op maat.",
      "Taschen, Totes, Teppiche und Wohndeko, handgefertigt und auf Wunsch individuell.",
      "حقائب وسجاد وديكور منزلي مصنوعة يدويًا ومتاحة للطلبات المخصصة.",
    ),
    showQr: true,
    qrTarget: "catalogue",
    qrText: l("See the full catalogue online", "Vea el catálogo completo en línea", "Bekijk de volledige catalogus online", "Den vollständigen Katalog online ansehen", "شاهد الكتالوج كاملًا عبر الإنترنت"),
    showDate: true,
    showCollections: true,
    showHeaderBar: true,
  },
  contents: {
    enabled: true,
    kicker: l("Inside this catalogue", "En este catálogo", "In deze catalogus", "In diesem Katalog", "داخل هذا الكتالوج"),
    collectionsTitle: l("Collections", "Colecciones", "Collecties", "Kollektionen", "المجموعات"),
    showCollections: true,
    stepsTitle: l("How to order", "Cómo hacer un pedido", "Zo bestelt u", "So bestellen Sie", "كيفية الطلب"),
    showSteps: true,
    steps: [
      { title: l("Choose", "Elija", "Kiezen", "Auswählen", "اختر"), text: l("Pick products and note the SKU codes from this catalogue.", "Elija productos y anote los códigos SKU de este catálogo.", "Kies producten en noteer de SKU-codes uit deze catalogus.", "Wählen Sie Produkte und notieren Sie die SKU-Codes aus diesem Katalog.", "اختر المنتجات ودوّن رموز SKU من هذا الكتالوج.") },
      { title: l("Customize", "Personalice", "Personaliseren", "Anpassen", "خصّص"), text: l("Size, colour, materials, print or logo on customizable products.", "Tamaño, color, materiales, impresión o logotipo en productos personalizables.", "Maat, kleur, materialen, print of logo op aanpasbare producten.", "Größe, Farbe, Material, Druck oder Logo bei anpassbaren Produkten.", "المقاس واللون والخامات والطباعة أو الشعار في المنتجات القابلة للتخصيص.") },
      { title: l("Request a quotation", "Solicite un presupuesto", "Offerte aanvragen", "Angebot anfordern", "اطلب عرض سعر"), text: l("Send your list online or by email. We reply with price and lead time.", "Envíe su lista en línea o por correo. Le respondemos con precio y plazo.", "Stuur uw lijst online of per e-mail. Wij antwoorden met prijs en levertijd.", "Senden Sie Ihre Liste online oder per E-Mail. Wir antworten mit Preis und Lieferzeit.", "أرسل قائمتك عبر الإنترنت أو البريد الإلكتروني، ونرد بالسعر ومدة التنفيذ.") },
      { title: l("Approve a sample or proof", "Apruebe una muestra o prueba", "Monster of proef goedkeuren", "Muster oder Entwurf freigeben", "اعتمد عينة أو نموذجًا"), text: l("Check a sample or a digital proof before production starts.", "Revise una muestra o una prueba digital antes de producir.", "Controleer een monster of digitale proef vóór de productie.", "Prüfen Sie ein Muster oder einen digitalen Entwurf vor der Produktion.", "راجع عينة أو نموذجًا رقميًا قبل بدء الإنتاج.") },
      { title: l("Production and shipping", "Producción y envío", "Productie en verzending", "Produktion und Versand", "الإنتاج والشحن"), text: l("We produce, pack and ship your order.", "Producimos, embalamos y enviamos su pedido.", "Wij produceren, verpakken en verzenden uw bestelling.", "Wir produzieren, verpacken und versenden Ihre Bestellung.", "ننتج طلبك ونغلفه ونشحنه.") },
    ],
    showPriceNote: true,
    priceNote: l(
      "Wholesale prices are shown to approved buyers. Register your company at gbltrade.es/register.",
      "Los precios mayoristas se muestran a compradores aprobados. Registre su empresa en gbltrade.es/register.",
      "Groothandelsprijzen zijn zichtbaar voor goedgekeurde kopers. Registreer uw bedrijf op gbltrade.es/register.",
      "Großhandelspreise sehen freigegebene Käufer. Registrieren Sie Ihr Unternehmen unter gbltrade.es/register.",
      "تظهر أسعار الجملة للمشترين المعتمدين. سجّل شركتك على gbltrade.es/register.",
    ),
  },
  dividers: { enabled: false, showDescription: true, showCount: true },
  products: {
    perPage: 2,
    imageRatio: "4:5",
    extraImages: 2,
    // Item code is off by default, as in the book view; the SKU table still lists every variant.
    fields: PRODUCT_FIELDS.map(key => ({ key, enabled: key !== "itemCode" })),
    columns: TABLE_COLUMNS.map(key => ({ key, enabled: true })),
    showQr: true,
    sort: "name",
    categories: [],
  },
  back: {
    enabled: true,
    mode: "template",
    canvas: { elements: [] },
    layout: "split",
    background: "#14271c",
    textColor: "#fbf9f5",
    accentColor: "#c4a574",
    backgroundImage: "",
    overlayOpacity: 60,
    image: "",
    imageRatio: "4:5",
    kicker: l("Next step", "Siguiente paso", "Volgende stap", "Nächster Schritt", "الخطوة التالية"),
    title: l("Request a quotation", "Solicite un presupuesto", "Offerte aanvragen", "Angebot anfordern", "اطلب عرض سعر"),
    text: l(
      "Send us the SKU codes and quantities you need. We reply with price and lead time.",
      "Envíenos los códigos SKU y las cantidades. Le respondemos con precio y plazo.",
      "Stuur ons de SKU-codes en aantallen. Wij antwoorden met prijs en levertijd.",
      "Senden Sie uns SKU-Codes und Mengen. Wir antworten mit Preis und Lieferzeit.",
      "أرسل لنا رموز SKU والكميات المطلوبة، ونرد بالسعر ومدة التنفيذ.",
    ),
    showQr: true,
    qrTarget: "quote",
    qrText: l("Scan to start your quotation", "Escanee para iniciar su presupuesto", "Scan om uw offerte te starten", "Scannen, um Ihr Angebot zu starten", "امسح الرمز لبدء طلب عرض السعر"),
    showDate: true,
    showContacts: true,
    showAddresses: true,
  },
});

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Fill missing keys from the defaults so older saved designs keep working when fields are added. */
export function mergeWithDefaults<T>(defaults: T, stored: unknown): T {
  if (!isPlainObject(defaults) || !isPlainObject(stored)) {
    if (Array.isArray(defaults)) return (Array.isArray(stored) ? stored : defaults) as T;
    return (stored === undefined || stored === null ? defaults : stored) as T;
  }
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(defaults)) {
    out[key] = mergeWithDefaults((defaults as Record<string, unknown>)[key], stored[key]);
  }
  return out as T;
}

/** Product fields and table columns always contain every key once, in the saved order. */
export function normalizeDesign(design: CatalogueDesign): CatalogueDesign {
  const order = <K extends string>(rows: { key: K; enabled: boolean }[], keys: readonly K[]) => {
    const seen = new Set<K>();
    const kept = rows.filter(row => keys.includes(row.key) && !seen.has(row.key) && seen.add(row.key));
    return [...kept, ...keys.filter(key => !seen.has(key)).map(key => ({ key, enabled: false }))];
  };
  return {
    ...design,
    products: {
      ...design.products,
      fields: order(design.products.fields, PRODUCT_FIELDS),
      columns: order(design.products.columns, TABLE_COLUMNS),
    },
  };
}
