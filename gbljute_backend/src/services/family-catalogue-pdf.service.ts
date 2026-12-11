import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { readCatalogueTemplate } from './catalogue-template.service.js';
import { Category } from '../models/category.model.js';
import { families } from '../constants/product-families.js';
import { Product } from '../models/product.model.js';
import { cataloguePriceCode } from '../utils/catalogue-price-code.js';
import { catalogueQrPng, catalogueQrUrl } from './family-catalogue-qr.service.js';
import { readCatalogue } from './family-catalogue.service.js';
import type { SupportedLocale } from '../constants/locales.js';

type CatalogResult = Awaited<ReturnType<typeof readCatalogue>>;
type CatalogProduct = CatalogResult['data'][number];
type CatalogVariant = CatalogProduct['variants'][number];
type Card = { product: CatalogProduct; variant?: CatalogVariant };
type PriceEntry = { price: number; code: string };
const PAGE = { width: 595.28, height: 841.89, margin: 36, gap: 12, cardHeight: 320 };
const CARD_WIDTH = (PAGE.width - PAGE.margin * 2 - PAGE.gap) / 2;

async function safeProductImage(raw?: string): Promise<Buffer | undefined> {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') return;
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    if (!response.ok || !/^image\/(jpeg|png)$/.test(response.headers.get('content-type')?.split(';')[0] ?? '')) return;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length <= 2_000_000 ? bytes : undefined;
  } catch { return; }
}

function clipped(value: unknown, length: number): string {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > length ? text.slice(0, length - 1).trimEnd() + '…' : text;
}

async function staffPrices(cards: Card[]): Promise<Map<string, PriceEntry>> {
  const skus = cards.map(card => card.variant?.sku).filter((sku): sku is string => Boolean(sku));
  if (!skus.length) return new Map();
  const rows = await Product.find({ lifecycle: { $nin: ['draft', 'archived'] }, isActive: true,
    'variants.sku': { $in: skus } }).select('variants.sku variants.price').lean();
  const allowed = new Set(skus);
  return new Map(rows.flatMap(row => (row.variants ?? []).filter(variant => allowed.has(variant.sku)).map(variant => [variant.sku,
    { price: variant.price, code: cataloguePriceCode(variant.price) }] as const)));
}

export async function streamFamilyCataloguePdf(res: Response, language: SupportedLocale, category?: string, sku?: string, staff = false) {
  if (sku) await readCatalogue({ sort: 'name', page: 1, limit: 1 }, language, sku, false);
  const qrUrl = await catalogueQrUrl(sku ? 'product' : category ? 'category' : 'catalogue', language, category, sku);
  const template = await readCatalogueTemplate();
  const selectedSlugs = category ? [category] : template.selectedCategories;
  const categoryRows = await Category.find({ slug: { $in: selectedSlugs }, isActive: true, deletedAt: { $in: [null, undefined] } })
    .select('name slug description translations').lean();
  const categoryMap = new Map(categoryRows.map(row => [row.slug, row]));
  const categoryLabel = (slug: string) => categoryMap.get(slug)?.translations?.[language]?.name ||
    categoryMap.get(slug)?.name || (language === 'es' ? families.find(f => f.slug === slug)?.es : families.find(f => f.slug === slug)?.name) || slug;
  const doc = new PDFDocument({ size: 'A4', margin: PAGE.margin, bufferPages: false, autoFirstPage: false,
    info: { Title: sku ? `GBL Jute · ${sku}` : 'GBL Jute E-Catalogue', Author: 'GBL Jute' } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${sku ? 'spec-sheet' : category ? 'category-catalogue' : 'full-catalogue'}.pdf"`, 'Cache-Control': 'private, no-store' });
  doc.pipe(res);

  doc.addPage();
  doc.rect(0, 0, PAGE.width, PAGE.height).fill('#eee9de');
  doc.fillColor('#223b33').font('Helvetica-Bold').fontSize(13).text('GBL JUTE', PAGE.margin, 70, { characterSpacing: 3 });
  doc.moveTo(PAGE.margin, 106).lineTo(PAGE.width - PAGE.margin, 106).lineWidth(1).stroke('#9ca99f');
  doc.font('Helvetica').fontSize(11).fillColor('#6b786e').text(language === 'es' ? 'COLECCIÓN MAYORISTA' : 'WHOLESALE COLLECTION', PAGE.margin, 285, { characterSpacing: 2 });
  doc.font('Helvetica-Bold').fontSize(37).fillColor(template.accentColor).text(sku ? (language === 'es' ? 'Ficha técnica' : 'Technical sheet') :
    template.coverTitle, PAGE.margin, 318, { width: 480 });
  doc.font('Helvetica').fontSize(14).fillColor('#53645d').text(template.coverSubtitle, PAGE.margin, 390, { width: 480 });
  const coverCategories = selectedSlugs.map(categoryLabel).join('  ·  ');
  doc.font('Helvetica').fontSize(11).fillColor('#223b33').text(coverCategories, PAGE.margin, 450, { width: 490, height: 68 });
  const qr = await catalogueQrPng(qrUrl);
  doc.image(qr, PAGE.margin, 595, { width: 100 });
  doc.font('Helvetica').fontSize(9).fillColor('#4f6257').text(qrUrl, PAGE.margin + 115, 616, { width: 395 });
  doc.text(new Date().toISOString().slice(0, 10), PAGE.margin, 776);

  doc.addPage();
  doc.rect(0, 0, PAGE.width, PAGE.height).fill('#faf8f3');
  doc.font('Helvetica-Bold').fontSize(12).fillColor(template.accentColor).text('GBL JUTE', PAGE.margin, 42, { characterSpacing: 2 });
  doc.moveTo(PAGE.margin, 70).lineTo(PAGE.width - PAGE.margin, 70).stroke('#d1cabc');
  doc.font('Helvetica-Bold').fontSize(27).fillColor(template.accentColor).text(language === 'es' ? 'Colecciones y servicios' : 'Collections & services', PAGE.margin, 104);
  doc.font('Helvetica').fontSize(11).fillColor('#53645d').text(template.introduction, PAGE.margin, 157, { width: 505, height: 70 });
  let infoY = 255;
  for (const slug of selectedSlugs.slice(0, 5)) {
    const row = categoryMap.get(slug);
    const description = row?.translations?.[language]?.description || row?.description || '';
    doc.roundedRect(PAGE.margin, infoY, PAGE.width - PAGE.margin * 2, 69, 6).fillAndStroke('#ffffff', '#e4ded2');
    doc.font('Helvetica-Bold').fontSize(13).fillColor(template.accentColor).text(categoryLabel(slug), PAGE.margin + 15, infoY + 12, { width: 490, height: 18 });
    if (description) doc.font('Helvetica').fontSize(9).fillColor('#53645d').text(clipped(description, 170), PAGE.margin + 15, infoY + 34, { width: 490, height: 25, ellipsis: true });
    infoY += 78;
  }
  const serviceY = Math.min(infoY + 12, 665);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(template.accentColor).text(template.serviceTitle, PAGE.margin, serviceY, { width: 500, height: 24 });
  doc.font('Helvetica').fontSize(10).fillColor('#53645d').text(template.serviceText, PAGE.margin, serviceY + 30, { width: 510, height: 75, ellipsis: true });
  doc.fontSize(8).fillColor('#66776d').text('2', 526, 769, { width: 32, align: 'right' });

  let printedPage = 0;
  let pending: Card[] = [];
  const drawPage = async (cards: Card[]) => {
    printedPage++;
    doc.addPage();
    doc.rect(0, 0, PAGE.width, PAGE.height).fill('#faf8f3');
    doc.font('Helvetica-Bold').fontSize(12).fillColor(template.accentColor).text('GBL JUTE', PAGE.margin, 32, { characterSpacing: 2 });
    doc.font('Helvetica').fontSize(9).fillColor('#617166').text(category ? clipped(category, 32) :
      (language === 'es' ? 'Catálogo digital' : 'E-Catalogue'), 285, 36, { align: 'right', width: 274 });
    doc.moveTo(PAGE.margin, 62).lineTo(PAGE.width - PAGE.margin, 62).lineWidth(0.6).stroke('#d1cabc');
    const prices = staff ? await staffPrices(cards) : new Map<string, PriceEntry>();
    const images = await Promise.all(cards.map(card => safeProductImage(card.variant?.image || card.product.image)));
    cards.forEach((card, index) => {
      const x = PAGE.margin + (index % 2) * (CARD_WIDTH + PAGE.gap);
      const y = 82 + Math.floor(index / 2) * (PAGE.cardHeight + PAGE.gap);
      doc.roundedRect(x, y, CARD_WIDTH, PAGE.cardHeight, 7).fillAndStroke('#ffffff', '#ddd8cc');
      doc.font('Helvetica').fontSize(7).fillColor('#708075').text(clipped(card.product.family || card.product.category || '', 42).toUpperCase(), x + 12, y + 12, { width: CARD_WIDTH - 24 });
      const image = images[index];
      if (image) {
        try { doc.image(image, x + 12, y + 33, { fit: [112, 120], align: 'center', valign: 'center' }); }
        catch { doc.rect(x + 12, y + 33, 112, 120).fill('#eee9de'); }
      } else {
        doc.rect(x + 12, y + 33, 112, 120).fill('#eee9de');
        doc.fontSize(8).fillColor('#738177').text(language === 'es' ? 'Sin imagen' : 'No image', x + 24, y + 88, { width: 88, align: 'center' });
      }
      const tx = x + 136;
      const tw = CARD_WIDTH - 148;
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#223b33').text(clipped(card.product.name, 54), tx, y + 33, { width: tw, height: 64, ellipsis: true });
      doc.font('Helvetica').fontSize(8).fillColor('#53645d');
      let line = y + 164;
      const fact = (label: string, value: unknown) => { if (value == null || value === '') return; doc.text(`${label}: ${clipped(value, 70)}`, x + 12, line, { width: CARD_WIDTH - 24, height: 16, ellipsis: true }); line += 20; };
      fact(language === 'es' ? 'Código' : 'Item code', card.product.itemCode);
      fact('SKU', card.variant?.sku);
      fact(language === 'es' ? 'Tamaño' : 'Size', card.variant?.size);
      fact('Color', card.variant?.color);
      fact(language === 'es' ? 'Variante' : 'Variant', card.variant?.title);
      if (card.product.materials) doc.font('Helvetica').fontSize(8).fillColor('#53645d').text(clipped(card.product.materials, 48), tx, y + 112, { width: tw, height: 30, ellipsis: true });
      const price = card.variant?.sku ? prices.get(card.variant.sku) : undefined;
      if (price) doc.font('Helvetica-Bold').fontSize(9).fillColor('#223b33').text(`EUR ${price.price.toFixed(2)}  ·  ${price.code}`, x + 12, y + 276, { width: CARD_WIDTH - 24 });
      doc.font('Helvetica').fontSize(8).fillColor('#53645d').text(card.variant?.sku ? qrUrl.replace(/\/catalogue(?:\?.*)?$/, `/catalogue/variants/${encodeURIComponent(card.variant.sku)}`) : qrUrl,
        x + 12, y + 297, { width: CARD_WIDTH - 24, height: 10, ellipsis: true });
    });
    doc.moveTo(PAGE.margin, 757).lineTo(PAGE.width - PAGE.margin, 757).stroke('#d1cabc');
    doc.font('Helvetica').fontSize(8).fillColor('#66776d').text(language === 'es' ? 'Datos de productos publicados · sin cotización vinculante' :
      'Published product details · not a binding quotation', PAGE.margin, 769, { width: 430 });
    doc.text(String(printedPage + 2), 526, 769, { width: 32, align: 'right' });
  };

  for (let batch = 1; batch <= 10000; batch++) {
    const result = await readCatalogue({ category, sort: 'name', page: batch, limit: 60 }, language, sku, false);
    if (!result.data.length) break;
    for (const product of result.data) {
      if (product.variants.length) pending.push(...product.variants.map(variant => ({ product, variant })));
      else pending.push({ product });
      while (pending.length >= 4) await drawPage(pending.splice(0, 4));
    }
    if (batch * 60 >= result.total) break;
  }
  if (pending.length) await drawPage(pending);
  doc.addPage();
  doc.rect(0, 0, PAGE.width, PAGE.height).fill(template.accentColor);
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#faf8f3').text('GBL JUTE', PAGE.margin, 70, { characterSpacing: 3 });
  doc.moveTo(PAGE.margin, 106).lineTo(PAGE.width - PAGE.margin, 106).lineWidth(1).stroke('#faf8f3');
  doc.font('Helvetica-Bold').fontSize(31).fillColor('#faf8f3').text(template.backTitle, PAGE.margin, 312, { width: 500, height: 100 });
  doc.font('Helvetica').fontSize(13).fillColor('#faf8f3').text(template.backText, PAGE.margin, 425, { width: 480, height: 125, ellipsis: true });
  doc.fontSize(11).text(template.backContactLine, PAGE.margin, 680, { width: 480 });
  doc.font('Helvetica-Bold').fontSize(11).text(template.backLinkLabel, PAGE.margin, 720, { width: 480 });
  doc.end();
}
