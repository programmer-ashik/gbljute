/** Mirrors gbljute_backend/src/validations/catalogue-design.validation.ts */
export const DESIGN_LANGUAGES = ['en', 'es', 'nl', 'de', 'ar'] as const;
export type DesignLanguage = (typeof DESIGN_LANGUAGES)[number];
export type Localized = Record<DesignLanguage, string>;

export type DesignFont = 'jakarta' | 'inter' | 'serif' | 'sans';
export type HeaderSlot = 'none' | 'brand' | 'logo' | 'text' | 'section' | 'page' | 'date' | 'website' | 'catalogueTitle';
export type ProductField = 'description' | 'material' | 'moq' | 'hsCode' | 'origin' | 'itemCode' | 'customizable';
export type TableColumn = 'sku' | 'color' | 'size' | 'dimensions' | 'weight';
export type ThemePreset = 'forest' | 'sage' | 'charcoal' | 'custom';

export type DesignBar = {
  enabled: boolean;
  left: HeaderSlot; center: HeaderSlot; right: HeaderSlot;
  text: Localized;
  textColor: string;
  background: string;
  transparent: boolean;
  size: number;
  divider: boolean;
};

/* ---------- free design (drag and drop), units: mm on an A4 page ---------- */
export type ElementBase = { id: string; x: number; y: number; w: number; h: number; rotation: number; opacity: number; locked: boolean };
export type FontWeight = 300 | 400 | 500 | 600 | 700 | 800;
export type TextStyle = {
  font: DesignFont; size: number; weight: FontWeight; color: string;
  align: 'left' | 'center' | 'right'; valign: 'top' | 'middle' | 'bottom';
  lineHeight: number; letterSpacing: number; uppercase: boolean; italic: boolean;
};
export type CanvasField = 'brandName' | 'catalogueTitle' | 'website' | 'date' | 'collections' | 'contacts' | 'addresses';
export type QrTarget = 'catalogue' | 'quote' | 'contact' | 'register';
export type TextElement = ElementBase & TextStyle & { type: 'text'; text: Localized };
export type FieldElement = ElementBase & TextStyle & { type: 'field'; field: CanvasField };
export type ImageElement = ElementBase & { type: 'image'; src: string; fit: 'cover' | 'contain'; radius: number };
export type ShapeElement = ElementBase & { type: 'shape'; shape: 'rect' | 'ellipse'; fill: string; noFill: boolean; stroke: string; strokeWidth: number; radius: number };
export type QrElement = ElementBase & { type: 'qr'; target: QrTarget; dark: string; light: string };
export type LogoElement = ElementBase & { type: 'logo'; variant: 'light' | 'dark' };
export type CanvasElement = TextElement | FieldElement | ImageElement | ShapeElement | QrElement | LogoElement;

export type DesignFullPage = {
  enabled: boolean;
  mode: 'template' | 'custom';
  canvas: { elements: CanvasElement[] };
  layout: 'split' | 'full' | 'centered';
  background: string;
  textColor: string;
  accentColor: string;
  backgroundImage: string;
  overlayOpacity: number;
  image: string;
  imageRatio: '4:5' | '1:1' | '3:4';
  kicker: Localized;
  title: Localized;
  text: Localized;
  showQr: boolean;
  qrTarget: QrTarget;
  qrText: Localized;
  showDate: boolean;
};

export type ThemeColors = {
  primary: string; primaryDark: string; page: string; card: string; text: string;
  muted: string; accent: string; line: string; tableHeader: string; tableHeaderText: string; tableStripe: string;
};

export type CatalogueDesign = {
  brand: { name: string; logo: string; logoOnDark: string; website: string; catalogueTitle: Localized };
  theme: {
    preset: ThemePreset;
    colors: ThemeColors;
    fonts: { heading: DesignFont; body: DesignFont };
    sizes: { coverTitle: number; pageTitle: number; productTitle: number; body: number; table: number };
    radius: 'none' | 'small' | 'large';
    margin: number;
  };
  header: DesignBar;
  footer: DesignBar;
  cover: DesignFullPage & { showCollections: boolean; showHeaderBar: boolean };
  contents: {
    enabled: boolean;
    kicker: Localized;
    collectionsTitle: Localized;
    showCollections: boolean;
    stepsTitle: Localized;
    showSteps: boolean;
    steps: { title: Localized; text: Localized }[];
    showPriceNote: boolean;
    priceNote: Localized;
  };
  dividers: { enabled: boolean; showDescription: boolean; showCount: boolean };
  products: {
    perPage: 1 | 2 | 4;
    imageRatio: '4:5' | '1:1';
    extraImages: 0 | 2 | 4;
    fields: { key: ProductField; enabled: boolean }[];
    columns: { key: TableColumn; enabled: boolean }[];
    showQr: boolean;
    sort: 'name' | 'sku';
    categories: string[];
  };
  back: DesignFullPage & { showContacts: boolean; showAddresses: boolean };
};

export type CatalogueDesignAdmin = {
  design: CatalogueDesign;
  defaults: CatalogueDesign;
  updatedAt: string | null;
  history: { index: number; savedAt: string; savedBy: string | null }[];
};

export const THEME_PRESETS: Record<Exclude<ThemePreset, 'custom'>, { label: string; colors: ThemeColors }> = {
  forest: {
    label: 'Forest & Cream',
    colors: { primary: '#1f3d2b', primaryDark: '#14271c', page: '#fbf9f5', card: '#ffffff', text: '#1a1a1a', muted: '#5c574e', accent: '#c4a574', line: '#ddd4c5', tableHeader: '#1f3d2b', tableHeaderText: '#fbf9f5', tableStripe: '#f3eee5' },
  },
  sage: {
    label: 'Sage & Sand',
    colors: { primary: '#6d7c61', primaryDark: '#4c5843', page: '#fbf9f5', card: '#ffffff', text: '#1a1a1a', muted: '#5c574e', accent: '#c4a574', line: '#ddd4c5', tableHeader: '#6d7c61', tableHeaderText: '#fbf9f5', tableStripe: '#f1efe8' },
  },
  charcoal: {
    label: 'Charcoal & Jute',
    colors: { primary: '#2b2b2b', primaryDark: '#1a1a1a', page: '#faf8f4', card: '#ffffff', text: '#1a1a1a', muted: '#5c574e', accent: '#c4a574', line: '#ddd4c5', tableHeader: '#2b2b2b', tableHeaderText: '#faf8f4', tableStripe: '#f2efe9' },
  },
};
