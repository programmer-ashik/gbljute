import type {
  CanvasElement,
  CanvasField,
  CatalogueDesign,
  DesignFont,
  DesignFullPage,
  ElementBase,
  Localized,
  TextElement,
  TextStyle,
} from '@/types/catalogueDesign.types';

/** A4 in millimetres; 1 mm = 96 / 25.4 CSS px. */
export const PAGE_W = 210;
export const PAGE_H = 297;
export const PX_PER_MM = 96 / 25.4;
export const SAFE_MARGIN = 10;

export const FONT_STACK: Record<DesignFont, string> = {
  jakarta: "'Plus Jakarta Sans Variable', 'Plus Jakarta Sans', 'Inter Variable', Arial, sans-serif",
  inter: "'Inter Variable', Inter, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  sans: 'Helvetica, Arial, sans-serif',
};

export const FIELD_LABEL: Record<CanvasField, string> = {
  brandName: 'Brand name',
  catalogueTitle: 'Catalogue title',
  website: 'Website',
  date: 'Month and year',
  collections: 'Collection list with counts',
  contacts: 'Phones, WhatsApp, email',
  addresses: 'Office addresses',
};

const blank = (en = ''): Localized => ({ en, es: '', nl: '', de: '', ar: '' });
export const newId = () => `el-${Math.random().toString(36).slice(2, 10)}`;

const base = (x: number, y: number, w: number, h: number): ElementBase => ({ id: newId(), x, y, w, h, rotation: 0, opacity: 1, locked: false });
const style = (over: Partial<TextStyle> = {}): TextStyle => ({
  font: 'inter', size: 11, weight: 400, color: '#1a1a1a', align: 'left', valign: 'top',
  lineHeight: 1.4, letterSpacing: 0, uppercase: false, italic: false, ...over,
});

export const make = {
  text: (x: number, y: number, w: number, h: number, text: Localized, s: Partial<TextStyle> = {}): TextElement =>
    ({ ...base(x, y, w, h), type: 'text', text: structuredClone(text), ...style(s) }),
  field: (x: number, y: number, w: number, h: number, field: CanvasField, s: Partial<TextStyle> = {}): CanvasElement =>
    ({ ...base(x, y, w, h), type: 'field', field, ...style(s) }),
  image: (x: number, y: number, w: number, h: number, src = '', radius = 2): CanvasElement =>
    ({ ...base(x, y, w, h), type: 'image', src, fit: 'cover', radius }),
  rect: (x: number, y: number, w: number, h: number, fill: string, over: Partial<{ noFill: boolean; stroke: string; strokeWidth: number; radius: number; opacity: number }> = {}): CanvasElement =>
    ({ ...base(x, y, w, h), type: 'shape', shape: 'rect', fill, noFill: false, stroke: '#1a1a1a', strokeWidth: 0, radius: 0, ...over }),
  ellipse: (x: number, y: number, w: number, h: number, fill: string): CanvasElement =>
    ({ ...base(x, y, w, h), type: 'shape', shape: 'ellipse', fill, noFill: false, stroke: '#1a1a1a', strokeWidth: 0, radius: 0 }),
  qr: (x: number, y: number, size: number, target: DesignFullPage['qrTarget'], dark = '#14271c', light = '#ffffff'): CanvasElement =>
    ({ ...base(x, y, size, size), type: 'qr', target, dark, light }),
  logo: (x: number, y: number, w: number, h: number, variant: 'light' | 'dark'): CanvasElement =>
    ({ ...base(x, y, w, h), type: 'logo', variant }),
};

/** New elements added from the toolbar, centred on the page. */
export function createElement(kind: 'heading' | 'text' | 'image' | 'rect' | 'ellipse' | 'line' | 'qr' | 'logo' | CanvasField, page: DesignFullPage, design: CatalogueDesign): CanvasElement {
  const text = page.textColor;
  const accent = page.accentColor;
  const dark = isDark(page.background);
  switch (kind) {
    case 'heading': return make.text(25, 110, 160, 30, blank('Your heading'), { font: design.theme.fonts.heading, size: 30, weight: 700, color: text, lineHeight: 1.1 });
    case 'text': return make.text(25, 140, 120, 25, blank('Your text'), { font: design.theme.fonts.body, size: 11, color: text });
    case 'image': return make.image(55, 90, 100, 125);
    case 'rect': return make.rect(55, 120, 100, 60, accent, { radius: 2 });
    case 'ellipse': return make.ellipse(80, 125, 50, 50, accent);
    case 'line': return make.rect(25, 148, 160, 0.4, text, { opacity: 0.35 });
    case 'qr': return make.qr(90, 125, 30, 'catalogue', dark ? '#14271c' : design.theme.colors.primaryDark, '#ffffff');
    case 'logo': return make.logo(20, 18, 60, 10, dark ? 'dark' : 'light');
    default: return make.field(25, 130, 90, kind === 'collections' || kind === 'contacts' || kind === 'addresses' ? 40 : 10, kind, {
      font: design.theme.fonts.body, size: kind === 'brandName' ? 12 : 10, weight: kind === 'brandName' ? 800 : 400,
      letterSpacing: kind === 'brandName' ? 0.18 : 0, color: text,
    });
  }
}

export function isDark(hex: string): boolean {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 140;
}

export type StarterKey = 'split' | 'photo' | 'centered' | 'contact' | 'blank';
export const STARTERS: Record<'cover' | 'back', { key: StarterKey; label: string }[]> = {
  cover: [
    { key: 'split', label: 'Text left, photo right' },
    { key: 'photo', label: 'Full-page photo' },
    { key: 'centered', label: 'Centred' },
    { key: 'blank', label: 'Blank page' },
  ],
  back: [
    { key: 'contact', label: 'Contact details' },
    { key: 'photo', label: 'Full-page photo' },
    { key: 'centered', label: 'Centred' },
    { key: 'blank', label: 'Blank page' },
  ],
};

/** Ready layouts built from the page's current texts, colours and photo. */
export function starterElements(kind: 'cover' | 'back', key: StarterKey, page: DesignFullPage, design: CatalogueDesign, fallbackImage = ''): CanvasElement[] {
  const photo = page.image || fallbackImage;
  const t = page.textColor;
  const a = page.accentColor;
  const heading = design.theme.fonts.heading;
  const body = design.theme.fonts.body;
  const logoVariant = isDark(page.background) ? 'dark' : 'light';
  const kicker = make.text(16, 0, 120, 6, page.kicker, { font: body, size: 7.5, weight: 600, color: a, letterSpacing: 0.2, uppercase: true });
  const title = (x: number, y: number, w: number, h: number, align: TextStyle['align'] = 'left', size = 30) =>
    make.text(x, y, w, h, page.title, { font: heading, size, weight: 700, color: t, lineHeight: 1.08, align });
  const lead = (x: number, y: number, w: number, h: number, align: TextStyle['align'] = 'left') =>
    make.text(x, y, w, h, page.text, { font: body, size: 11, color: t, lineHeight: 1.55, align, });
  const qrText = (x: number, y: number, w: number, align: TextStyle['align'] = 'left') =>
    make.text(x, y, w, 12, page.qrText, { font: body, size: 8.5, weight: 600, color: t, align, lineHeight: 1.4 });
  const rule = (y: number) => make.rect(16, y, 178, 0.3, t, { opacity: 0.25 });
  const qr = (x: number, y: number, size = 24) => make.qr(x, y, size, page.qrTarget, '#14271c', '#ffffff');

  if (key === 'blank') return [];

  if (key === 'photo') {
    return [
      make.image(0, 0, PAGE_W, PAGE_H, photo, 0),
      make.rect(0, 150, PAGE_W, 147, page.background, { opacity: 0.82 }),
      make.logo(16, 16, 60, 9, 'dark'),
      { ...kicker, y: 170 },
      title(16, 178, 178, 40),
      lead(16, 222, 150, 22),
      qr(16, 257),
      qrText(44, 263, 110),
      make.field(150, 266, 44, 6, 'date', { font: body, size: 8.5, color: t, align: 'right' }),
    ];
  }

  if (key === 'centered') {
    return [
      make.logo(75, 20, 60, 10, logoVariant),
      { ...kicker, x: 25, y: 48, w: 160, align: 'center' as const },
      title(20, 56, 170, 36, 'center', 28),
      lead(35, 96, 140, 20, 'center'),
      make.image(55, 122, 100, 125, photo, 3),
      qr(93, 256, 22),
      make.field(55, 281, 100, 6, 'website', { font: body, size: 8.5, color: t, align: 'center' }),
    ];
  }

  if (key === 'contact' || kind === 'back') {
    return [
      make.logo(16, 16, 60, 9, logoVariant),
      make.field(110, 18, 84, 6, 'website', { font: body, size: 8, color: t, align: 'right' }),
      rule(30),
      { ...kicker, y: 92 },
      title(16, 100, 178, 22, 'left', 32),
      lead(16, 126, 150, 16),
      qr(16, 150, 32),
      qrText(54, 160, 110),
      rule(194),
      make.text(16, 201, 50, 6, blank('Contact'), { font: body, size: 9, weight: 600, color: a }),
      make.field(16, 209, 62, 40, 'contacts', { font: body, size: 8.5, color: t }),
      make.field(86, 201, 108, 45, 'addresses', { font: body, size: 8.5, color: t }),
      make.field(150, 278, 44, 6, 'date', { font: body, size: 8, color: t, align: 'right' }),
    ];
  }

  // cover: text left, photo right
  return [
    make.logo(16, 16, 60, 9, logoVariant),
    make.field(110, 18, 84, 6, 'catalogueTitle', { font: body, size: 8, color: t, align: 'right' }),
    rule(30),
    { ...kicker, y: 98 },
    title(16, 106, 84, 62),
    lead(16, 170, 84, 26),
    make.field(16, 200, 84, 34, 'collections', { font: body, size: 9.5, weight: 600, color: t }),
    make.image(108, 92, 86, 107.5, photo, 3),
    rule(254),
    qr(16, 260),
    qrText(44, 267, 100),
    make.field(150, 270, 44, 6, 'date', { font: body, size: 8.5, color: t, align: 'right' }),
  ];
}
