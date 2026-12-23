import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { SupportedLocale } from "../constants/locales.js";
import type { readEditorialPages } from "./catalogue-editorial.service.js";
import type { CanvasElement, CatalogueDesign, Localized } from "../validations/catalogue-design.validation.js";

type Data = Awaited<ReturnType<typeof readEditorialPages>>;
type Product = Data["products"][number];
type Variant = Product["variants"][number];
type Category = Data["categories"][number];
export type DesignContact = {
  phones: { label: string; number: string }[];
  emails: { label: string; address: string }[];
  addresses: { title: string; lines: string }[];
};
export type DesignRenderOptions = {
  language: SupportedLocale;
  siteUrl: string;
  contact: DesignContact;
  qr: (url: string) => Promise<string>;
  /** QR code in custom colours (free-design pages). Returns an image URL. */
  qrColored?: (url: string, dark: string, light: string) => Promise<string>;
  /** Preview in the admin: grey canvas, page shadows and fewer product pages. */
  preview?: { maxProductPages: number };
  now?: Date;
};

/* ---------- built-in labels (admin text is edited in the design itself) ---------- */
const LABELS = {
  en: { perSet: "price per set", material: "Material", moq: "MOQ", hsCode: "HS code", origin: "Origin", itemCode: "Item code", customizable: "Customizable", sku: "SKU", color: "Colour", size: "Size", dimensions: "Dimensions (W × H × D)", weight: "Weight", viewOnline: "View online", viewOnlineSub: "Specifications and photos", products: "products", variants: "variants", pcs: "pcs", set: "Set", sets: "sets", more: "more variants online", contact: "Contact", previewNote: "Preview shows the first product pages only." },
  es: { perSet: "precio por juego", material: "Material", moq: "Pedido mínimo", hsCode: "Código HS", origin: "Origen", itemCode: "Código", customizable: "Personalizable", sku: "SKU", color: "Color", size: "Talla", dimensions: "Medidas (An × Al × P)", weight: "Peso", viewOnline: "Ver en línea", viewOnlineSub: "Especificaciones y fotos", products: "productos", variants: "variantes", pcs: "uds", set: "Juego", sets: "juegos", more: "variantes más en línea", contact: "Contacto", previewNote: "La vista previa muestra solo las primeras páginas." },
  nl: { perSet: "prijs per set", material: "Materiaal", moq: "MOQ", hsCode: "HS-code", origin: "Herkomst", itemCode: "Artikelcode", customizable: "Aanpasbaar", sku: "SKU", color: "Kleur", size: "Maat", dimensions: "Afmetingen (B × H × D)", weight: "Gewicht", viewOnline: "Online bekijken", viewOnlineSub: "Specificaties en foto's", products: "producten", variants: "varianten", pcs: "st.", set: "Set", sets: "sets", more: "varianten meer online", contact: "Contact", previewNote: "Het voorbeeld toont alleen de eerste productpagina's." },
  de: { perSet: "Preis pro Set", material: "Material", moq: "MOQ", hsCode: "HS-Code", origin: "Herkunft", itemCode: "Artikelnr.", customizable: "Anpassbar", sku: "SKU", color: "Farbe", size: "Größe", dimensions: "Maße (B × H × T)", weight: "Gewicht", viewOnline: "Online ansehen", viewOnlineSub: "Spezifikationen und Fotos", products: "Produkte", variants: "Varianten", pcs: "Stk.", set: "Set", sets: "Sets", more: "weitere Varianten online", contact: "Kontakt", previewNote: "Die Vorschau zeigt nur die ersten Produktseiten." },
  ar: { perSet: "السعر لكل طقم", material: "الخامة", moq: "الحد الأدنى للطلب", hsCode: "رمز HS", origin: "بلد المنشأ", itemCode: "رمز المنتج", customizable: "قابل للتخصيص", sku: "SKU", color: "اللون", size: "المقاس", dimensions: "الأبعاد (عرض × ارتفاع × عمق)", weight: "الوزن", viewOnline: "اعرض عبر الإنترنت", viewOnlineSub: "المواصفات والصور", products: "منتجات", variants: "أنواع", pcs: "قطعة", set: "الطقم", sets: "أطقم", more: "أنواع أخرى عبر الإنترنت", contact: "التواصل", previewNote: "تعرض المعاينة صفحات المنتجات الأولى فقط." },
} satisfies Record<SupportedLocale, Record<string, string>>;

/* ---------- fonts (bundled, embedded so the PDF looks the same on every server) ---------- */
const FONT_FILES = {
  inter: ["inter-latin-wght-normal.woff2", "inter-latin-ext-wght-normal.woff2"],
  jakarta: ["plus-jakarta-sans-latin-wght-normal.woff2", "plus-jakarta-sans-latin-ext-wght-normal.woff2"],
} as const;
const FONT_STACK: Record<CatalogueDesign["theme"]["fonts"]["heading"], string> = {
  jakarta: "'GBL Jakarta', 'GBL Inter', Arial, sans-serif",
  inter: "'GBL Inter', Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', 'Noto Serif', serif",
  sans: "Helvetica, Arial, 'Noto Sans', sans-serif",
};
let fontCss: string | undefined;
function embeddedFonts(): string {
  if (fontCss !== undefined) return fontCss;
  const here = dirname(fileURLToPath(import.meta.url));
  const dirs = [join(here, "../templates/fonts"), join(process.cwd(), "src/templates/fonts"), join(process.cwd(), "dist/templates/fonts")];
  const read = (file: string) => {
    for (const dir of dirs) {
      try { return readFileSync(join(dir, file)).toString("base64"); } catch { /* try next */ }
    }
    return undefined;
  };
  const face = (family: string, files: readonly string[]) => files.map(file => {
    const data = read(file);
    return data ? `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${data}) format('woff2');font-weight:100 900;font-display:block}` : "";
  }).join("");
  fontCss = face("GBL Inter", FONT_FILES.inter) + face("GBL Jakarta", FONT_FILES.jakarta);
  return fontCss;
}

/* ---------- helpers ---------- */
const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const pick = (value: Localized, language: SupportedLocale) => value[language]?.trim() || value.en?.trim() || "";
const cleanTitle = (value: string) => value.replace(/\s*\/\s*D:.*$/i, "").trim();
const dims = (v?: Variant) => v ? [v.widthCm, v.heightCm, v.depthCm].filter(x => x != null).join(" × ") : "";
const ratioCss = (ratio: string) => ratio.replace(":", " / ");
const chunk = <T,>(rows: T[], size: number) => Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, i * size + size));
const img = (src: string | undefined, alt = "") => src ? `<img src="${esc(src)}" alt="${esc(alt)}">` : `<span class="empty-img"></span>`;
const ROW_CAP: Record<1 | 2 | 4, number> = { 1: 26, 2: 10, 4: 3 };
const QR_PATH: Record<CatalogueDesign["cover"]["qrTarget"], string> = { catalogue: "/catalogue", quote: "/quote", contact: "/contact", register: "/register" };

export async function buildDesignHtml(design: CatalogueDesign, data: Data, options: DesignRenderOptions): Promise<string> {
  const { language, siteUrl, contact } = options;
  const t = LABELS[language] ?? LABELS.en;
  const brandName = design.brand.name || "GBL JUTE";
  // The PDF template has its own logo; without one it uses the book view logo, so one upload covers both.
  const logo = design.brand.logo || data.config.reader.logoImage || "";
  const website = design.brand.website || new URL(siteUrl).host;
  const catalogueTitle = pick(design.brand.catalogueTitle, language);
  const date = (options.now ?? new Date()).toLocaleDateString(language === "ar" ? "ar" : language, { month: "long", year: "numeric" });
  const url = (path: string) => new URL(path, siteUrl).toString();
  const qrCache = new Map<string, Promise<string>>();
  const qr = (target: string) => {
    if (!qrCache.has(target)) qrCache.set(target, options.qr(target));
    return qrCache.get(target)!;
  };

  /* data selection */
  const wanted = new Set(design.products.categories);
  const sortKey = (p: Product) => (design.products.sort === "sku" ? p.itemCode || p.variants[0]?.sku || p.name : p.name).toLowerCase();
  const groups = data.categories
    .filter(cat => !wanted.size || wanted.has(cat.slug))
    .map(cat => ({ cat, items: data.products.filter(p => p.bookCategory === cat.slug).sort((a, b) => sortKey(a).localeCompare(sortKey(b))) }))
    .filter(group => group.items.length);

  const sheets: string[] = [];
  let pageNo = 0;

  const slot = (name: CatalogueDesign["header"]["left"], bar: CatalogueDesign["header"], section: string, page: number) => {
    switch (name) {
      case "brand": return `<span class="brand">${esc(brandName)}</span>`;
      case "logo": return logo ? `<img class="bar-logo" src="${esc(logo)}" alt="${esc(brandName)}">` : `<span class="brand">${esc(brandName)}</span>`;
      case "text": return esc(pick(bar.text, language));
      case "section": return esc(section);
      case "page": return `<b class="num">${page}</b>`;
      case "date": return esc(date);
      case "website": return esc(website);
      case "catalogueTitle": return esc(catalogueTitle);
      default: return "";
    }
  };
  const bar = (kind: "header" | "footer", section: string, page: number) => {
    const b = design[kind];
    if (!b.enabled) return "";
    return `<div class="bar ${kind}${b.divider ? " divided" : ""}"><span class="l">${slot(b.left, b, section, page)}</span><span class="c">${slot(b.center, b, section, page)}</span><span class="r">${slot(b.right, b, section, page)}</span></div>`;
  };
  const inner = (section: string, body: string, extraClass = "") => {
    pageNo++;
    return `<section class="sheet page ${extraClass}">${bar("header", section, pageNo)}<div class="body">${body}</div>${bar("footer", section, pageNo)}</section>`;
  };

  /* full-bleed pages: cover and back */
  /* free design: absolutely positioned elements in mm */
  const fieldHtml = (field: Extract<CanvasElement, { type: "field" }>["field"]) => {
    switch (field) {
      case "brandName": return esc(brandName);
      case "catalogueTitle": return esc(catalogueTitle);
      case "website": return esc(website);
      case "date": return esc(date);
      case "collections": return groups.map(g => `<span class="f-row"><span>${esc(g.cat.name)}</span><em>${g.items.length} ${esc(t.products)}</em></span>`).join("");
      case "contacts": return [...contact.phones.map(p => `<span class="f-row"><span>${esc(p.label)}</span><b>${esc(p.number)}</b></span>`), ...contact.emails.map(e => `<span class="f-row"><span>${esc(e.label)}</span><b>${esc(e.address)}</b></span>`)].join("");
      case "addresses": return contact.addresses.map(a => `<span class="f-block"><b>${esc(a.title)}</b><span>${esc(a.lines)}</span></span>`).join("");
      default: return "";
    }
  };
  const textCss = (el: Extract<CanvasElement, { type: "text" | "field" }>) =>
    `font-family:${FONT_STACK[el.font]};font-size:${el.size}pt;font-weight:${el.weight};color:${el.color};text-align:${el.align};justify-content:${{ top: "flex-start", middle: "center", bottom: "flex-end" }[el.valign]};line-height:${el.lineHeight};letter-spacing:${el.letterSpacing}em;${el.uppercase ? "text-transform:uppercase;" : ""}${el.italic ? "font-style:italic;" : ""}`;
  const elementHtml = async (el: CanvasElement, index: number) => {
    const box = `left:${el.x}mm;top:${el.y}mm;width:${el.w}mm;height:${el.h}mm;transform:rotate(${el.rotation}deg);opacity:${el.opacity};z-index:${index + 3};`;
    switch (el.type) {
      case "text": return `<div class="el el-text" style="${box}${textCss(el)}"><span>${esc(pick(el.text, language))}</span></div>`;
      case "field": return `<div class="el el-text el-field f-${el.field}" style="${box}${textCss(el)}"><span>${fieldHtml(el.field)}</span></div>`;
      case "image": return el.src ? `<div class="el el-image" style="${box}border-radius:${el.radius}mm"><img src="${esc(el.src)}" alt="" style="object-fit:${el.fit}"></div>` : "";
      case "shape": return `<div class="el" style="${box}background:${el.noFill ? "transparent" : el.fill};border:${el.strokeWidth}mm solid ${el.strokeWidth ? el.stroke : "transparent"};border-radius:${el.shape === "ellipse" ? "50%" : `${el.radius}mm`}"></div>`;
      case "qr": {
        const target = url(QR_PATH[el.target]);
        const src = options.qrColored ? await options.qrColored(target, el.dark, el.light) : await qr(target);
        return `<div class="el el-image" style="${box}"><img src="${src}" alt="" style="object-fit:contain"></div>`;
      }
      case "logo": {
        const src = el.variant === "dark" ? design.brand.logoOnDark || logo : logo;
        return src ? `<div class="el el-image" style="${box}"><img src="${esc(src)}" alt="${esc(brandName)}" style="object-fit:contain;object-position:left center"></div>`
          : `<div class="el el-text" style="${box}font-family:${FONT_STACK[design.theme.fonts.heading]};font-weight:800;letter-spacing:.18em;font-size:${Math.max(6, Math.min(40, el.h * 1.6))}pt;justify-content:center;color:${el.variant === "dark" ? "#fbf9f5" : design.theme.colors.primary}"><span>${esc(brandName)}</span></div>`;
      }
      default: return "";
    }
  };
  const customPage = async (kind: "cover" | "back", page: CatalogueDesign["cover"] | CatalogueDesign["back"]) => {
    const elements = await Promise.all(page.canvas.elements.map(elementHtml));
    return `<section class="sheet fullpage custom ${kind}" style="--fp-bg:${page.background};--fp-text:${page.textColor};--fp-accent:${page.accentColor};--fp-overlay:${page.overlayOpacity / 100}">
      ${page.backgroundImage ? `<img class="fp-bg" src="${esc(page.backgroundImage)}" alt=""><span class="fp-wash"></span>` : ""}${elements.join("")}</section>`;
  };

  const fullPage = async (kind: "cover" | "back", page: CatalogueDesign["cover"] | CatalogueDesign["back"], content: string, fallbackImage?: string) => {
    pageNo++;
    if (page.mode === "custom") return customPage(kind, page);
    const mainImage = page.image || fallbackImage;
    const layout = page.layout === "full" && !mainImage && !page.backgroundImage ? "split" : page.layout;
    const bgImage = page.backgroundImage || (layout === "full" ? mainImage : "");
    const qrBlock = page.showQr
      ? `<div class="qr-row"><span class="qr-box"><img src="${await qr(url(QR_PATH[page.qrTarget]))}" alt=""></span><span><b>${esc(pick(page.qrText, language))}</b><br>${esc(website + QR_PATH[page.qrTarget])}</span></div>`
      : "";
    const coverBar = kind === "cover" ? (design.cover.showHeaderBar ? `<div class="fp-top"><span>${design.brand.logoOnDark ? `<img class="bar-logo" src="${esc(design.brand.logoOnDark)}" alt="${esc(brandName)}">` : `<span class="brand">${esc(brandName)}</span>`}</span><span>${esc(catalogueTitle)}</span></div>` : "")
      : `<div class="fp-top"><span class="brand">${esc(brandName)}</span><span>${esc(website)}</span></div>`;
    const media = layout !== "full" && mainImage ? `<figure class="fp-photo" style="aspect-ratio:${ratioCss(page.imageRatio)}">${img(mainImage)}</figure>` : "";
    return `<section class="sheet fullpage ${kind} layout-${layout}" style="--fp-bg:${page.background};--fp-text:${page.textColor};--fp-accent:${page.accentColor};--fp-overlay:${page.overlayOpacity / 100}">
      ${bgImage ? `<img class="fp-bg" src="${esc(bgImage)}" alt=""><span class="fp-wash"></span>` : ""}
      ${coverBar}
      <div class="fp-main${media ? " has-media" : ""}"><div class="fp-copy">${content}</div>${media}</div>
      <div class="fp-bottom">${qrBlock}${page.showDate ? `<span class="fp-date">${esc(date)}</span>` : ""}</div>
    </section>`;
  };

  /* 1. cover */
  if (design.cover.enabled) {
    const cover = design.cover;
    const fallback = data.products.find(p => p.customizable)?.image || data.products[0]?.image;
    const list = cover.showCollections && groups.length
      ? `<ul class="fp-list">${groups.map(g => `<li><span>${esc(g.cat.name)}</span><em>${g.items.length} ${esc(t.products)}</em></li>`).join("")}</ul>` : "";
    sheets.push(await fullPage("cover", cover, `${pick(cover.kicker, language) ? `<p class="kicker">${esc(pick(cover.kicker, language))}</p>` : ""}${pick(cover.title, language) ? `<h1>${esc(pick(cover.title, language))}</h1>` : ""}${pick(cover.text, language) ? `<p class="lead">${esc(pick(cover.text, language))}</p>` : ""}${list}`, fallback));
  }

  /* 2. contents */
  if (design.contents.enabled) {
    const ct = design.contents;
    const cards = ct.showCollections && groups.length ? `<h2>${esc(pick(ct.collectionsTitle, language))}</h2><div class="collections">${groups.map(g => {
      const variants = g.items.reduce((sum, p) => sum + Math.max(1, p.variants.length), 0);
      return `<a class="col-card" href="${esc(url(`/catalogue?category=${encodeURIComponent(g.cat.slug)}`))}"><span class="col-img">${img(g.cat.image || g.items[0]?.image, g.cat.name)}</span><span class="col-copy"><strong>${esc(g.cat.name)}</strong>${g.cat.description ? `<span>${esc(g.cat.description)}</span>` : ""}<em>${g.items.length} ${esc(t.products)} · ${variants} ${esc(t.variants)}</em></span></a>`;
    }).join("")}</div>` : "";
    const steps = ct.showSteps && ct.steps.length ? `<h2 class="mt">${esc(pick(ct.stepsTitle, language))}</h2><ol class="steps">${ct.steps.map(s => `<li><b>${esc(pick(s.title, language))}</b><span>${esc(pick(s.text, language))}</span></li>`).join("")}</ol>` : "";
    const note = ct.showPriceNote && pick(ct.priceNote, language) ? `<div class="note">${esc(pick(ct.priceNote, language))}</div>` : "";
    sheets.push(inner(pick(ct.kicker, language), `${pick(ct.kicker, language) ? `<p class="kicker dark">${esc(pick(ct.kicker, language))}</p>` : ""}${cards}${steps}${note}`));
  }

  /* 3. products */
  const perPage = design.products.perPage;
  const cap = ROW_CAP[perPage];
  const fields = design.products.fields.filter(f => f.enabled).map(f => f.key);
  const columns = design.products.columns.filter(col => col.enabled).map(col => col.key);
  const colLabel = { sku: t.sku, color: t.color, size: t.size, dimensions: t.dimensions, weight: t.weight } as const;
  const cell = (key: (typeof columns)[number], v: Variant) => {
    if (key === "sku") return v.sku;
    if (key === "color") return v.color || "—";
    if (key === "size") return v.size && v.size !== "ONE" ? v.size : "—";
    if (key === "dimensions") return v.sizeText || (dims(v) ? `${dims(v)} cm` : "—");
    return v.weightKg != null ? `${v.weightKg} kg` : "—";
  };
  const productBlock = async (p: Product, cat: Category) => {
    const first = p.variants[0];
    const link = first?.sku ? url(`/catalogue/variants/${encodeURIComponent(first.sku)}`) : url("/catalogue");
    const extras = [...new Set([...(p.images ?? []), ...p.variants.flatMap(v => [v.image, ...(v.images ?? [])])].filter((u): u is string => Boolean(u) && u !== p.image))].slice(0, design.products.extraImages);
    const specs: [string, string][] = [];
    for (const key of fields) {
      if (key === "material" && p.materials) specs.push([t.material, p.materials]);
      if (key === "moq" && p.moq) specs.push([t.moq, `${p.moq} ${p.unitType === "set" ? t.sets : t.pcs}`]);
      if (key === "hsCode" && p.hsCode) specs.push([t.hsCode, p.hsCode]);
      if (key === "origin" && p.origin) specs.push([t.origin, p.origin]);
      if (key === "itemCode" && p.itemCode) specs.push([t.itemCode, p.itemCode]);
    }
    // A set's contents always print: without them buyers cannot tell what one unit is.
    // A set's contents always print. With piece sizes the table lists them, so the line stays short.
    if (p.setPieces?.length) specs.unshift([t.set, `${p.setShort} · ${t.perSet}`]);
    else if (p.setSummary) specs.unshift([t.set, p.setSummary]);
    const tag = fields.includes("customizable") && p.customizable ? ` · <span class="tag">${esc(t.customizable)}</span>` : "";
    const desc = fields.includes("description") && p.description ? `<p class="desc">${esc(p.description)}</p>` : "";
    // A set is one SKU: its rows are the pieces (L, M, S…), SKU and colour on the first row only.
    const pieces = p.setPieces ?? [];
    const rows = p.variants.slice(0, pieces.length ? Math.max(1, Math.floor(cap / pieces.length)) : cap);
    const hidden = p.variants.length - rows.length;
    // The size column says how sizes are written for this product's shape ("Diameter × height"…).
    const headerOf = (key: (typeof columns)[number]) =>
      key === "dimensions" && p.sizeLabel ? p.sizeLabel : colLabel[key];
    const pieceCell = (key: (typeof columns)[number], v: Variant, piece: (typeof pieces)[number], index: number) => {
      if (key === "sku" || key === "color") return index === 0 ? cell(key, v) : "";
      if (key === "size") return piece.size;
      if (key === "dimensions") {
        const text = piece.sizeText || "—";
        return columns.includes("size") ? text : `${piece.size}: ${text}`;
      }
      return piece.weightKg != null ? `${piece.weightKg} kg` : "—";
    };
    const body = pieces.length
      ? rows.map(v => pieces.map((piece, i) => `<tr class="${i ? "cont" : "first"}">${columns.map(k => `<td>${esc(pieceCell(k, v, piece, i))}</td>`).join("")}</tr>`).join("")).join("")
      : rows.map(v => `<tr>${columns.map(k => `<td>${esc(cell(k, v))}</td>`).join("")}</tr>`).join("");
    const table = columns.length && p.variants.length
      ? `<table${pieces.length ? ' class="set-table"' : ""}><thead><tr>${columns.map(k => `<th>${esc(headerOf(k))}</th>`).join("")}</tr></thead><tbody>${body}${hidden > 0 ? `<tr class="more"><td colspan="${columns.length}">+${hidden} ${esc(t.more)}</td></tr>` : ""}</tbody></table>` : "";
    const qrLink = design.products.showQr
      ? `<a class="p-link" href="${esc(link)}"><span class="qr-small"><img src="${await qr(link)}" alt=""></span><span>${esc(t.viewOnline)}<br><small>${esc(t.viewOnlineSub)}</small></span></a>` : "";
    return `<article class="product">
      <div class="p-top">
        <div class="p-photos"><figure class="p-main" style="aspect-ratio:${ratioCss(design.products.imageRatio)}">${img(p.image, p.name)}</figure>${extras.length ? `<div class="p-thumbs">${extras.map(u => `<figure>${img(u).replace("<img ", "<img data-optional ")}</figure>`).join("")}</div>` : ""}</div>
        <div class="p-info"><p class="kicker dark">${esc(cat.name)}${tag}</p><h3>${esc(cleanTitle(p.name))}</h3>${desc}${specs.length ? `<dl>${specs.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>` : ""}${qrLink}</div>
      </div>${table}
    </article>`;
  };

  let productPages = 0;
  const maxPages = options.preview?.maxProductPages ?? Number.POSITIVE_INFINITY;
  outer: for (const { cat, items } of groups) {
    if (design.dividers.enabled) {
      if (productPages >= maxPages) break;
      const count = design.dividers.showCount ? `<p class="div-count">${items.length} ${esc(t.products)}</p>` : "";
      sheets.push(inner(cat.name, `<div class="divider"><figure>${img(cat.heroSection?.imageUrl || cat.image || items[0]?.image, cat.name)}</figure><h2>${esc(cat.name)}</h2>${design.dividers.showDescription && cat.description ? `<p class="lead-dark">${esc(cat.description)}</p>` : ""}${count}</div>`));
    }
    for (const pageItems of chunk(items, perPage)) {
      if (productPages >= maxPages) break outer;
      productPages++;
      const blocks = await Promise.all(pageItems.map(p => productBlock(p, cat)));
      sheets.push(inner(cat.name, blocks.join(perPage === 4 ? "" : "<hr>"), `products per-${perPage}`));
    }
  }

  /* 4. back page */
  if (design.back.enabled) {
    const back = design.back;
    const contacts = back.showContacts && (contact.phones.length || contact.emails.length)
      ? `<div><h4>${esc(t.contact)}</h4>${contact.phones.map(p => `<p><span>${esc(p.label)}</span>${esc(p.number)}</p>`).join("")}${contact.emails.map(e => `<p><span>${esc(e.label)}</span>${esc(e.address)}</p>`).join("")}</div>` : "";
    const addresses = back.showAddresses ? contact.addresses.map(a => `<div><h4>${esc(a.title)}</h4><p>${esc(a.lines)}</p></div>`).join("") : "";
    const grid = contacts || addresses ? `<div class="contact-grid">${contacts}${addresses}</div>` : "";
    sheets.push(await fullPage("back", back, `${pick(back.kicker, language) ? `<p class="kicker">${esc(pick(back.kicker, language))}</p>` : ""}${pick(back.title, language) ? `<h1 class="back-title">${esc(pick(back.title, language))}</h1>` : ""}${pick(back.text, language) ? `<p class="lead">${esc(pick(back.text, language))}</p>` : ""}${grid}`));
  }

  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><title>${esc(`${brandName} · ${catalogueTitle}`)}</title><style>${embeddedFonts()}${css(design, language)}${options.preview ? previewCss : ""}</style></head><body>${sheets.join("\n")}</body></html>`;
}

const previewCss = `html{background:#8a8f8c}body{padding:8mm 0}.sheet{margin:0 auto 8mm;box-shadow:0 2mm 8mm rgba(0,0,0,.35)}`;

function css(d: CatalogueDesign, language: SupportedLocale): string {
  const c = d.theme.colors;
  const s = d.theme.sizes;
  const r = { none: "0", small: "2mm", large: "4.5mm" }[d.theme.radius];
  const m = `${d.theme.margin}mm`;
  const bar = (b: CatalogueDesign["header"]) => `color:${b.textColor};background:${b.transparent ? "transparent" : b.background};font-size:${b.size}pt;`;
  return `
@page{size:A4;margin:0}
*{box-sizing:border-box}
html,body{margin:0;font-family:${FONT_STACK[d.theme.fonts.body]};color:${c.text};-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3,h4,.brand{font-family:${FONT_STACK[d.theme.fonts.heading]}}
${language === "ar" ? "p,h1,h2,h3,h4,li,dt,dd,td,th,span,strong,em,b,a{unicode-bidi:plaintext}" : ""}
.sheet{width:210mm;height:297mm;position:relative;overflow:hidden;break-after:page;page-break-after:always;display:flex;flex-direction:column}
.sheet:last-child{break-after:auto;page-break-after:auto}
img{display:block;width:100%;height:100%;object-fit:cover}
.empty-img{display:block;width:100%;height:100%;background:${c.line}}
.placeholder{display:flex;align-items:center;justify-content:center;width:100%;height:100%;padding:4mm;background:${c.line};color:${c.muted};text-align:center;font-size:7.5pt;letter-spacing:.12em}
.kicker{margin:0 0 3mm;font-size:7.5pt;letter-spacing:.2em;text-transform:uppercase;font-weight:600;color:var(--fp-accent,${c.accent})}
.kicker.dark{color:${c.primary}}
.brand{font-weight:800;letter-spacing:.18em}
.bar-logo{height:7mm;width:auto;object-fit:contain}

/* cover & back */
.fullpage{background:var(--fp-bg);color:var(--fp-text);padding:${m}}
.fp-bg{position:absolute;inset:0;z-index:0}
.fp-wash{position:absolute;inset:0;background:var(--fp-bg);opacity:var(--fp-overlay);z-index:1}
.fullpage>*:not(.fp-bg):not(.fp-wash){position:relative;z-index:2}
.fp-top{display:flex;justify-content:space-between;align-items:center;font-size:8pt;letter-spacing:.06em;opacity:.9;border-bottom:1px solid color-mix(in srgb,var(--fp-text) 22%,transparent);padding-bottom:5mm}
.fp-top .brand{font-size:10pt}
.fp-main{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;padding:10mm 0}
.fp-main.has-media{display:grid;grid-template-columns:1fr 1fr;gap:10mm;align-items:center}
.layout-centered .fp-main{text-align:center;align-items:center}
.layout-centered .fp-main.has-media{display:flex;flex-direction:column;gap:8mm}
.layout-centered .fp-photo{width:60%}
.layout-centered .fp-list{text-align:left;width:100%}
.layout-full .fp-main{justify-content:flex-end}
.fp-photo{margin:0;border-radius:${r};overflow:hidden;width:100%}
.fullpage h1{font-size:${s.coverTitle}pt;line-height:1.08;margin:0 0 6mm;font-weight:700;letter-spacing:-.01em}
.fullpage .lead{font-size:${s.body + 2.5}pt;line-height:1.55;opacity:.85;margin:0 0 8mm;max-width:150mm}
.fp-list{list-style:none;margin:0;padding:0;border-top:1px solid color-mix(in srgb,var(--fp-text) 22%,transparent)}
.fp-list li{display:flex;justify-content:space-between;gap:4mm;padding:3mm 0;border-bottom:1px solid color-mix(in srgb,var(--fp-text) 22%,transparent);font-size:${s.body + 1.5}pt;font-weight:600}
.fp-list em{font-style:normal;font-weight:400;color:var(--fp-accent);font-size:${s.body}pt}
.fp-bottom{display:flex;align-items:center;gap:6mm;border-top:1px solid color-mix(in srgb,var(--fp-text) 22%,transparent);padding-top:6mm;font-size:${s.body}pt;line-height:1.5;min-height:12mm}
.qr-row{display:flex;align-items:center;gap:5mm}
.qr-box{width:24mm;height:24mm;padding:1.5mm;background:#fff;border-radius:${r};flex:none}
.qr-box img{object-fit:contain}
.fp-date{margin-left:auto;opacity:.8}
.back-title{font-size:${Math.round(s.coverTitle * 1.1)}pt !important}
.contact-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:7mm;border-top:1px solid color-mix(in srgb,var(--fp-text) 22%,transparent);padding-top:7mm;margin-top:4mm;text-align:left}
.contact-grid h4{margin:0 0 3mm;font-size:${s.body + .5}pt;color:var(--fp-accent);letter-spacing:.04em}
.contact-grid p{margin:0 0 2mm;font-size:${s.body}pt;line-height:1.5}
.contact-grid p span{display:inline-block;min-width:18mm;opacity:.65;margin-right:2mm}
.has-media .contact-grid{grid-template-columns:1fr}

/* free design */
.fullpage.custom{padding:0}
.fullpage.custom>.el{position:absolute!important;overflow:hidden;transform-origin:center center}
.el-text{display:flex;flex-direction:column;white-space:pre-wrap;overflow-wrap:anywhere}
.el-image img{width:100%;height:100%}
.el-image{border-radius:inherit}
.el-image>img{border-radius:inherit}
.el-field>span{display:flex;flex-direction:column;gap:.35em}
.f-row{display:flex;justify-content:space-between;gap:4mm;border-bottom:1px solid color-mix(in srgb,currentColor 22%,transparent);padding-bottom:.35em}
.f-row em{font-style:normal;opacity:.75}
.f-contacts .f-row{justify-content:flex-start;border:0;padding:0}.f-contacts .f-row span{min-width:22mm;opacity:.7}
.f-block{display:flex;flex-direction:column;margin-bottom:.6em}
.f-collections .f-row:first-child{border-top:1px solid color-mix(in srgb,currentColor 22%,transparent);padding-top:.35em}

/* inner pages */
.page{background:${c.page};padding:0 ${m}}
.bar{flex:none;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:4mm;letter-spacing:.04em;margin:0 -${m};padding:0 ${m}}
.bar .c{text-align:center}.bar .r{text-align:right;display:flex;justify-content:flex-end}
.bar .brand{color:${c.primary}}
.bar .num{color:${c.primary}}
.header{${bar(d.header)}height:16mm}
.header.divided{box-shadow:inset 0 -1px 0 ${c.line}}
.footer{${bar(d.footer)}height:13mm}
.footer.divided{box-shadow:inset 0 1px 0 ${c.line}}
.body{flex:1;min-height:0;padding:8mm 0;overflow:hidden}
.page h2{font-size:${s.pageTitle}pt;margin:0 0 6mm;color:${c.primary};font-weight:700}
.page h2.mt{margin-top:10mm}
.collections{display:grid;grid-template-columns:1fr 1fr;gap:5mm}
.col-card{display:flex;gap:4mm;background:${c.card};border:1px solid ${c.line};border-radius:${r};padding:4mm;color:inherit;text-decoration:none}
.col-img{width:26mm;height:32.5mm;flex:none;border-radius:calc(${r} * .7);overflow:hidden;background:${c.line}}
.col-copy{display:flex;flex-direction:column;gap:1.5mm;font-size:${s.body}pt;line-height:1.45;color:${c.muted}}
.col-copy strong{font-family:${FONT_STACK[d.theme.fonts.heading]};font-size:${s.body + 3.5}pt;color:${c.text}}
.col-copy em{font-style:normal;margin-top:auto;color:${c.primary};font-weight:600}
.steps{list-style:none;counter-reset:s;margin:0;padding:0}
.steps li{counter-increment:s;display:grid;grid-template-columns:12mm 52mm 1fr;align-items:baseline;padding:3.5mm 0;border-bottom:1px solid ${c.line};font-size:${s.body + .5}pt;color:${c.muted}}
.steps li::before{content:counter(s,decimal-leading-zero);font-weight:700;color:${c.accent};font-family:${FONT_STACK[d.theme.fonts.heading]}}
.steps b{color:${c.text};font-family:${FONT_STACK[d.theme.fonts.heading]};font-size:${s.body + 1.5}pt}
.note{margin-top:8mm;padding:4mm 5mm;background:color-mix(in srgb,${c.accent} 22%,${c.page});border-radius:${r};font-size:${s.body}pt}
.divider{height:100%;display:flex;flex-direction:column}
.divider figure{margin:0 0 8mm;flex:1;min-height:0;border-radius:${r};overflow:hidden;background:${c.line}}
.divider h2{font-size:${s.coverTitle}pt}
.lead-dark{font-size:${s.body + 2.5}pt;line-height:1.55;color:${c.muted};margin:0 0 4mm;max-width:150mm}
.div-count{color:${c.primary};font-weight:600;font-size:${s.body + 1}pt;margin:0}

/* products */
.products .body{display:flex;flex-direction:column}
.products hr{border:0;border-top:1px solid ${c.line};margin:6mm 0}
.product{display:flex;flex-direction:column;gap:4mm;min-width:0}
.p-top{display:grid;grid-template-columns:auto 1fr;gap:7mm;align-items:start}
/* Photos keep their frame's ratio whatever the text height, and are never cropped. */
.p-photos{display:flex;gap:2mm;align-items:flex-start}
.p-main{margin:0;width:44mm;border-radius:${r};overflow:hidden;background:#fff}
.p-thumbs{display:flex;flex-direction:column;gap:2mm;width:12mm}
.p-thumbs figure{margin:0;width:12mm;height:12mm;border-radius:calc(${r} * .7);overflow:hidden;background:#fff}
.p-main img,.p-thumbs img{object-fit:contain}
.p-info{min-width:0;display:flex;flex-direction:column}
.p-info h3{font-size:${s.productTitle}pt;margin:0 0 2mm;color:${c.text};font-weight:700}
.tag{color:${c.primary};background:color-mix(in srgb,${c.accent} 30%,${c.page});padding:.4mm 2mm;border-radius:5mm;letter-spacing:.08em}
.desc{font-size:${s.body}pt;line-height:1.5;color:${c.muted};margin:0 0 3mm;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.p-info dl{margin:0;display:grid;grid-template-columns:1fr 1fr;column-gap:5mm}
.p-info dl div{display:flex;justify-content:space-between;gap:2mm;padding:1.4mm 0;border-bottom:1px solid ${c.line};font-size:${s.body - .5}pt}
.p-info dt{color:${c.muted}}
.p-info dd{margin:0;font-weight:600;text-align:right}
.p-link{margin-top:auto;display:flex;align-items:center;gap:3mm;color:${c.primary};text-decoration:none;font-size:${s.body - .5}pt;font-weight:700;padding-top:3mm}
.p-link small{font-weight:400;color:${c.muted}}
.qr-small{width:14mm;height:14mm;flex:none}
.qr-small img{object-fit:contain}
table{width:100%;border-collapse:collapse;font-size:${s.table}pt}
th{text-align:left;font-weight:600;color:${c.tableHeaderText};background:${c.tableHeader};padding:1.6mm 2mm}
th:first-child{border-top-left-radius:calc(${r} * .7)}th:last-child{border-top-right-radius:calc(${r} * .7)}
td{padding:1.4mm 2mm;border-bottom:1px solid ${c.line}}
tbody tr:nth-child(even) td{background:${c.tableStripe}}
.set-table tbody tr:nth-child(even) td{background:none}
/* One line under each whole set, none between its pieces. */
.set-table tr:has(+ tr.cont) td{border-bottom:0}
td:first-child{font-weight:600}
tr.more td{font-weight:400;color:${c.primary};font-style:italic}
.per-1 .p-top{grid-template-columns:auto 1fr}
.per-1 .p-main{width:78mm}
.per-1 .p-photos{flex-direction:column}
.per-1 .p-thumbs{flex-direction:row;width:auto}
.per-1 .p-thumbs figure{width:18mm;height:18mm}
.per-1 .desc{-webkit-line-clamp:8}
.per-4 .body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:6mm}
.per-4 .product{border:1px solid ${c.line};border-radius:${r};padding:4mm;background:${c.card};overflow:hidden}
.per-4 .p-top{gap:4mm}
.per-4 .p-main{width:26mm}
.per-4 .p-thumbs{display:none}
.per-4 .p-info h3{font-size:${Math.max(9, s.productTitle - 4)}pt}
.per-4 .desc{-webkit-line-clamp:2}
.per-4 .p-info dl{grid-template-columns:1fr}
.per-4 .p-info dl div{padding:.8mm 0;font-size:${Math.max(6, s.body - 1.5)}pt}
.per-4 .p-info h3{line-height:1.15}
.per-4 .kicker{font-size:6pt;margin-bottom:1.5mm}
.per-4 .p-link{padding-top:2mm}
.per-4 td:first-child{white-space:nowrap}
.per-4 .qr-small{width:11mm;height:11mm}
.per-4 table{font-size:${Math.max(5.5, s.table - 1.5)}pt}
.per-4 th,.per-4 td{padding:1mm 1.2mm}
`;
}
