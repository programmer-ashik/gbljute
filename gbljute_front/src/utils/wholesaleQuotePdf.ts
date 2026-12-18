import type { jsPDF as JsPdf } from 'jspdf';
import type { ContainerSpec, OptimizedWholesalePlan, WholesaleCalcLine } from '@/utils/cbm';
import { calcLineMetrics } from '@/utils/cbm';
import { t } from '@/i18n/dictionary';
import { LOCALE_INTL } from '@/i18n/locales';
import type { Language, UnitType } from '@/types';

export interface WholesaleQuotePdfParams {
  container: ContainerSpec;
  current: OptimizedWholesalePlan;
  optimized: OptimizedWholesalePlan;
  rows: WholesaleCalcLine[];
  language: Language;
  /** Currency the FOB prices are in (the admin's quotation currency). */
  currency: string;
  unitLabel: Record<UnitType, string>;
}

/**
 * jsPDF's built-in Helvetica has no Arabic letters. For Arabic (or any Arabic product
 * name) we load IBM Plex Sans Arabic (OFL, public/fonts/pdf), which also has Latin, and
 * jsPDF joins the Arabic letters itself.
 */
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const PDF_FONT = 'PlexArabic';

async function fontBase64(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`font ${path}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function loadArabicFont(doc: JsPdf) {
  const [regular, bold] = await Promise.all([
    fontBase64('/fonts/pdf/IBMPlexSansArabic-Regular.ttf'),
    fontBase64('/fonts/pdf/IBMPlexSansArabic-Bold.ttf'),
  ]);
  doc.addFileToVFS('IBMPlexSansArabic-Regular.ttf', regular);
  doc.addFont('IBMPlexSansArabic-Regular.ttf', PDF_FONT, 'normal');
  doc.addFileToVFS('IBMPlexSansArabic-Bold.ttf', bold);
  doc.addFont('IBMPlexSansArabic-Bold.ttf', PDF_FONT, 'bold');
}

/**
 * Every string, including the cells jspdf-autotable draws, goes through doc.text, so we
 * patch it once per document:
 * - Neither font has the prime sign: "20′ GP" becomes "20' GP".
 * - With the Arabic font, jsPDF's bidi engine must treat our strings as logical order
 *   (it assumes visual order by default), so mixed Arabic/Latin lines and brackets come
 *   out right. 'rtl' = Arabic paragraphs; 'auto' = direction from the first strong letter
 *   (an Arabic product name inside an English PDF). The page layout itself stays LTR.
 */
function patchTextOutput(doc: JsPdf, direction: 'rtl' | 'auto' | null) {
  const original = doc.text.bind(doc) as (...args: unknown[]) => JsPdf;
  const bidi = direction
    ? {
        isInputVisual: false,
        isOutputVisual: true,
        isInputRtl: direction === 'rtl' ? true : undefined,
        isOutputRtl: false,
        isSymmetricSwapping: true,
      }
    : null;
  const clean = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(clean);
    if (typeof value !== 'string') return value;
    // Neither font has the prime sign. In Arabic text a left-to-right mark keeps a
    // Latin label such as "20' GP" in reading order.
    const text = value.replace(/′/g, "'");
    return direction === 'rtl' ? text.replace(/(\d+' ?[A-Z]{2}\b)/g, '\u200E$1') : text;
  };
  doc.text = ((text: unknown, x: unknown, y: unknown, options?: object, ...rest: unknown[]) =>
    original(clean(text), x, y, bidi ? { ...bidi, ...options } : options, ...rest)) as typeof doc.text;
}

/** Build the container estimate PDF. Kept separate from the download so it can be tested. */
export async function buildWholesaleQuotePdf(params: WholesaleQuotePdfParams): Promise<JsPdf> {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const copy = t(params.language).quote;
  const locale = LOCALE_INTL[params.language];
  const number = (value: number, digits = 0) =>
    value.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  // "US$" falls apart in right-to-left lines, so Arabic gets the number plus the plain sign.
  const sign =
    new Intl.NumberFormat('en', { style: 'currency', currency: params.currency, currencyDisplay: 'narrowSymbol' })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? params.currency;
  const money = (value: number) =>
    params.language === 'ar'
      ? `${number(value, 2)} ${sign}`
      : new Intl.NumberFormat(locale, { style: 'currency', currency: params.currency }).format(value);
  const fill = (text: string, values: Record<string, string>) =>
    Object.entries(values).reduce((out, [key, value]) => out.replace(`{${key}}`, value), text);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const rows = params.rows.filter((row) => row.name.trim());
  const needsArabic =
    params.language === 'ar' || rows.some((row) => ARABIC.test(row.name));
  let font = 'helvetica';
  if (needsArabic) {
    await loadArabicFont(doc);
    font = PDF_FONT;
  }
  patchTextOutput(doc, needsArabic ? (params.language === 'ar' ? 'rtl' : 'auto') : null);
  const pageWidth = doc.internal.pageSize.getWidth();
  const created = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  // Header band: forest green, as on the website.
  doc.setFillColor(31, 61, 43);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setTextColor(196, 165, 116);
  doc.setFont(font, 'bold');
  doc.setFontSize(11);
  doc.text('GBL JUTE  ·  B2B', 14, 12);
  doc.setTextColor(251, 249, 245);
  doc.setFontSize(16);
  doc.text(copy.pdfTitle, 14, 21);
  doc.setFont(font, 'normal');
  doc.setFontSize(9);
  doc.text(created, pageWidth - 14, 12, { align: 'right' });
  doc.text(fill(copy.pdfContainer, { name: params.container.label }), pageWidth - 14, 21, { align: 'right' });

  doc.setTextColor(26, 26, 26);
  doc.setFontSize(8);
  doc.text(
    fill(copy.pdfUsable, {
      cbm: number(params.container.usableCbm, 2),
      free: number(params.container.freeSpacePct),
      kg: number(params.container.maxWeightKg),
    }),
    14,
    36,
  );

  const tableStyles = { font, fontSize: 8, textColor: [26, 26, 26] as [number, number, number], cellPadding: 2 };

  autoTable(doc, {
    startY: 40,
    head: [[
      copy.products,
      copy.unit,
      copy.colUnitsPerCarton,
      copy.colCartonCm,
      copy.colCartonKg,
      `${copy.fobPrice} (${params.currency})`,
      copy.colCbmCarton,
      copy.colFobCbm,
    ]],
    body: rows.map((row) => {
      const metrics = calcLineMetrics(row);
      return [
        row.name,
        params.unitLabel[row.unitType] ?? row.unitType,
        number(metrics.unitsPerCarton),
        `${number(row.lengthCm)} × ${number(row.widthCm)} × ${number(row.heightCm)}`,
        number(metrics.cartonWeightKg, 1),
        money(row.fobPerUnit),
        number(metrics.cartonCbm, 4),
        money(metrics.valueDensity),
      ];
    }),
    theme: 'plain',
    styles: tableStyles,
    headStyles: { font, fillColor: [232, 223, 208], textColor: [92, 87, 78], fontStyle: 'bold', fontSize: 7 },
    alternateRowStyles: { fillColor: [251, 249, 245] },
  });

  const afterInputs = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 70;

  autoTable(doc, {
    startY: afterInputs + 8,
    head: [[copy.bestMix, copy.cartons, copy.qtyInUnits, 'CBM', `${copy.weight} (kg)`, copy.value]],
    body: [
      ...params.optimized.lines.map((line) => [
        line.name,
        number(line.cartons),
        `${number(line.units)} ${params.unitLabel[line.unitType] ?? line.unitType}`,
        number(line.cbm, 4),
        number(line.weightKg, 1),
        money(line.fobValue),
      ]),
      [
        copy.total,
        number(params.optimized.lines.reduce((sum, line) => sum + line.cartons, 0)),
        number(params.optimized.lines.reduce((sum, line) => sum + line.units, 0)),
        number(params.optimized.totalCbm, 4),
        number(params.optimized.totalWeightKg, 1),
        money(params.optimized.totalValue),
      ],
    ],
    theme: 'plain',
    styles: tableStyles,
    headStyles: { font, fillColor: [31, 61, 43], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
  });

  const afterMix = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterInputs + 40;

  doc.setFont(font, 'normal');
  doc.setFontSize(9);
  doc.setTextColor(92, 87, 78);
  doc.text(
    fill(copy.pdfFill, {
      cbm: number(params.optimized.fillPct, 1),
      kg: number(params.optimized.weightPct, 1),
      remCbm: number(params.optimized.remainingCbm, 2),
      remKg: number(params.optimized.remainingKg),
    }),
    14,
    afterMix + 10,
  );
  doc.text(
    fill(copy.pdfRequested, {
      cbm: number(params.current.totalCbm, 2),
      kg: number(params.current.totalWeightKg, 1),
      value: money(params.current.totalValue),
    }),
    14,
    afterMix + 16,
  );
  doc.setFontSize(8);
  doc.text(copy.pdfDisclaimer, 14, afterMix + 24);

  return doc;
}

export async function downloadWholesaleQuotePdf(params: WholesaleQuotePdfParams) {
  const doc = await buildWholesaleQuotePdf(params);
  doc.save(`GBL-Jute-container-estimate-${params.container.label.replace(/[^A-Za-z0-9]+/g, '')}.pdf`);
}
