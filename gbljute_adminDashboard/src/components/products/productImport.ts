import type { CategoryTreeNode } from '@/types';

/**
 * Excel product import: the template columns, reading a filled sheet in the
 * browser, and matching photo file names. The backend
 * (gbljute_backend/src/utils/product-import.ts) normalizes headers the same way.
 */

export type ImportRow = { row: number; values: Record<string, string> };

type TemplateColumn = { header: string; key: string; width: number; required?: boolean; help: string };

export const IMPORT_TEMPLATE_COLUMNS: TemplateColumn[] = [
  { header: 'Product group', key: 'group', width: 16, help: 'Same text on several rows = one product with several variants (e.g. colours). Leave empty for a product with one row.' },
  { header: 'Product name*', key: 'name', width: 34, required: true, help: 'English name. Translated into ES, NL, DE and AR after saving. Only needed on the first row of a group.' },
  { header: 'Description', key: 'description', width: 44, help: 'English, at least 10 characters, or empty.' },
  { header: 'Category*', key: 'category', width: 22, required: true, help: 'Category name or slug from the Categories sheet.' },
  { header: 'Subcategory', key: 'subcategory', width: 22, help: 'Optional. Must sit under the category. Name or slug.' },
  { header: 'Materials', key: 'materials', width: 22, help: 'English, e.g. 100% natural seagrass.' },
  { header: 'GSM (g/m²)', key: 'gsm', width: 10, help: 'Fabric weight, e.g. 170. Only for fabric products such as jute or cotton bags. Leave empty for seagrass, rugs and other products.' },
  { header: 'Shape', key: 'shape', width: 9, help: 'How the size is shown: round (Ø × H; put the diameter in Width), box (L × W × H), bag (W × H × gusset) or flat (rugs, mats). Empty = from the category.' },
  { header: 'Specifications', key: 'specifications', width: 30, help: 'English, free text.' },
  { header: 'Price (EUR)*', key: 'price', width: 12, required: true, help: 'FOB price per unit, or per set for sets. 12.5 or 12,5.' },
  { header: 'MOQ', key: 'moq', width: 8, help: 'Minimum order, in units (or sets).' },
  { header: 'Unit type', key: 'unittype', width: 10, help: 'piece, set or dozen. Empty = piece.' },
  { header: 'Set pieces', key: 'setpieces', width: 34, help: 'Only for sets: quantity, name (L, M, S, XS, piece or own name), optional W x H x D cm and kg. Separate pieces with ;  e.g. 1 L 40x30x25; 1 M 33x25x21; 1 S 26x20x17  or  6 Placemat 45x32x0.5' },
  { header: 'Nested set', key: 'nestedset', width: 10, help: 'yes if the pieces stack inside each other.' },
  { header: 'Units per carton', key: 'unitspercarton', width: 12, help: 'Units (or sets) in one export carton.' },
  { header: 'Carton L (cm)', key: 'cartonl', width: 11, help: 'Export carton length. Fill in L, W and H together.' },
  { header: 'Carton W (cm)', key: 'cartonw', width: 11, help: 'Export carton width.' },
  { header: 'Carton H (cm)', key: 'cartonh', width: 11, help: 'Export carton height.' },
  { header: 'CBM per carton', key: 'cbmpercarton', width: 12, help: 'Volume of one export carton in m³, e.g. 0.095. Used for the container calculator when carton L, W and H are unknown.' },
  { header: 'HS code', key: 'hscode', width: 10, help: '4 to 12 characters, e.g. 630510.' },
  { header: 'Country of origin', key: 'countryoforigin', width: 14, help: 'Empty = Bangladesh.' },
  { header: 'Customizable', key: 'customizable', width: 11, help: 'yes or no.' },
  { header: 'Volume discounts', key: 'volumediscounts', width: 12, help: 'no = one price for every quantity (no volume tiers, no full-carton discount). Empty or yes = the shop defaults.' },
  { header: 'SKU', key: 'sku', width: 14, help: 'Leave empty to get the next item code of the category automatically.' },
  { header: 'Colour', key: 'colour', width: 12, help: 'Needed on every row of a group with several rows.' },
  { header: 'Colour hex', key: 'colourhex', width: 10, help: 'Optional swatch colour, e.g. #C4A574.' },
  { header: 'Size code', key: 'sizecode', width: 9, help: 'S, M, L, XL or ONE. Internal only; the website shows the cm sizes. Empty = ONE.' },
  { header: 'Width (cm)', key: 'width', width: 10, help: 'Real product size. Leave empty if unknown: nothing is invented.' },
  { header: 'Height (cm)', key: 'height', width: 10, help: 'Real product size.' },
  { header: 'Depth (cm)', key: 'depth', width: 10, help: 'Real product size.' },
  { header: 'Weight (g)', key: 'weight', width: 10, help: 'Real weight in grams.' },
  { header: 'Variant price (EUR)', key: 'variantprice', width: 12, help: 'Only if this colour or size costs more or less than Price.' },
  { header: 'Stock', key: 'stock', width: 8, help: 'Whole number. Empty = 0.' },
  { header: 'Photos', key: 'photos', width: 40, help: 'Photo file names from the folder you choose in the import (e.g. JUTO-006-1.jpg, JUTO-006-2.jpg) or https links. Separate with commas. The first photo is the main one.' },
];

const KNOWN_KEYS = new Set(IMPORT_TEMPLATE_COLUMNS.map((column) => column.key));
const ALIASES: Record<string, string> = {
  productgroup: 'group', productname: 'name', color: 'colour', colorhex: 'colourhex', colourcode: 'colourhex',
  size: 'sizecode', widthcm: 'width', heightcm: 'height', depthcm: 'depth', weightg: 'weight',
  priceeur: 'price', variantpriceeur: 'variantprice', photo: 'photos', images: 'photos', image: 'photos',
  setcontents: 'setpieces', nested: 'nestedset', origin: 'countryoforigin', hs: 'hscode',
  cartoncbm: 'cbmpercarton', cbm: 'cbmpercarton', fabricweight: 'gsm',
};

/** "Carton L (cm)" -> "cartonl". Same rule as the backend. */
export function normalizeHeader(header: string): string | null {
  const key = header.toLowerCase().replace(/\([^)]*\)/g, '').replace(/[^a-z0-9]/g, '');
  if (KNOWN_KEYS.has(key)) return key;
  return ALIASES[key] ?? null;
}

const flattenCategories = (nodes: CategoryTreeNode[], path: string[] = []): { node: CategoryTreeNode; path: string[] }[] =>
  nodes.flatMap((node) => [{ node, path }, ...flattenCategories(node.children ?? [], [...path, node.name])]);

/** Downloads the template: an empty Products sheet, a How to fill sheet and the live category list. */
export async function downloadImportTemplate(tree: CategoryTreeNode[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const head = (value: string) => ({ value, fontWeight: 'bold' as const, backgroundColor: '#E8DFD0' });
  const categories = flattenCategories(tree).filter(({ node }) => node.isActive && !node.deletedAt);
  await writeXlsxFile([
    {
      sheet: 'Products',
      data: [IMPORT_TEMPLATE_COLUMNS.map((column) => head(column.header))],
      columns: IMPORT_TEMPLATE_COLUMNS.map((column) => ({ width: column.width })),
      stickyRowsCount: 1,
    },
    {
      sheet: 'How to fill',
      data: [
        [head('Column'), head('Required'), head('What to write')],
        ...IMPORT_TEMPLATE_COLUMNS.map((column) => [
          { value: column.header.replace('*', '') },
          { value: column.required ? 'Yes' : '' },
          { value: column.help, wrap: true },
        ]),
        [],
        [{ value: 'One row is one variant. Rows with the same Product group become one product; product details only need to be on its first row.', wrap: true }],
        [{ value: 'Every product is saved as a draft. Check it in the admin, then publish it.', wrap: true }],
      ],
      columns: [{ width: 22 }, { width: 10 }, { width: 100 }],
      stickyRowsCount: 1,
    },
    {
      sheet: 'Categories',
      data: [
        [head('Category name'), head('Slug'), head('Sits under')],
        ...categories.map(({ node, path }) => [{ value: node.name }, { value: node.slug }, { value: path.join(' > ') }]),
      ],
      columns: [{ width: 34 }, { width: 34 }, { width: 50 }],
      stickyRowsCount: 1,
    },
  ]).toFile('gbljute-product-import-template.xlsx');
}

const cellText = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return String(value).trim();
};

/**
 * Reads the "Products" sheet (or the first sheet). Returns the rows with
 * normalized column keys, plus headers that were not recognised.
 */
export async function readImportFile(file: File): Promise<{ rows: ImportRow[]; unknownHeaders: string[] }> {
  const { default: readXlsxFile } = await import('read-excel-file/browser');
  const sheets = await readXlsxFile(file);
  const sheet = sheets.find((item) => item.sheet.trim().toLowerCase() === 'products') ?? sheets[0];
  const [headerRow = [], ...body] = sheet?.data ?? [];
  const headers = headerRow.map((cell) => cellText(cell));
  const keys = headers.map(normalizeHeader);
  const unknownHeaders = headers.filter((header, index) => header && !keys[index]);
  const rows: ImportRow[] = [];
  body.forEach((cells, index) => {
    const values: Record<string, string> = {};
    keys.forEach((key, column) => {
      const value = cellText(cells[column]);
      if (key && value) values[key] = value;
    });
    if (Object.keys(values).length) rows.push({ row: index + 2, values });
  });
  return { rows, unknownHeaders };
}

const isLink = (value: string) => /^https?:\/\//i.test(value);
const splitPhotos = (value?: string) => (value ?? '').split(/[\n,;]+/).map((item) => item.trim()).filter(Boolean);
const baseName = (name: string) => name.split(/[\\/]/).pop()!.toLowerCase();
const withoutExtension = (name: string) => name.replace(/\.[a-z0-9]+$/i, '');

/** Every photo file name the sheet refers to (links are left alone). */
export function referencedPhotoNames(rows: ImportRow[]): string[] {
  return [...new Set(rows.flatMap((row) => splitPhotos(row.values.photos)).filter((photo) => !isLink(photo)))];
}

/** Matches "JUTO-006-1.jpg" or "JUTO-006-1" to a chosen file, ignoring case and folders. */
export function matchPhotos(names: string[], files: File[]) {
  const byName = new Map<string, File>();
  for (const file of files) {
    byName.set(baseName(file.name), file);
    if (!byName.has(withoutExtension(baseName(file.name)))) byName.set(withoutExtension(baseName(file.name)), file);
  }
  const matched = new Map<string, File>();
  const missing: string[] = [];
  for (const name of names) {
    const file = byName.get(baseName(name)) ?? byName.get(withoutExtension(baseName(name)));
    if (file) matched.set(name, file);
    else missing.push(name);
  }
  return { matched, missing };
}

/** Replaces photo file names with URLs (real ones after upload, placeholders while checking). */
export function withPhotoUrls(rows: ImportRow[], urlFor: (name: string) => string): ImportRow[] {
  return rows.map((row) => {
    const photos = splitPhotos(row.values.photos);
    if (!photos.length) return row;
    return { ...row, values: { ...row.values, photos: photos.map((photo) => (isLink(photo) ? photo : urlFor(photo))).join(', ') } };
  });
}

/** Placeholder the backend recognises and refuses to save. */
export const pendingPhotoUrl = (name: string) => `https://pending-upload.invalid/${encodeURIComponent(name)}`;
