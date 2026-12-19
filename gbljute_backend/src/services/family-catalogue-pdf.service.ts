import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { readCatalogueTemplate } from './catalogue-template.service.js';
import { Category } from '../models/category.model.js';
import { families } from '../constants/product-families.js';
import { Product } from '../models/product.model.js';
import { cataloguePriceCode } from '../utils/catalogue-price-code.js';
import { cataloguePublicBase, catalogueQrPng, catalogueQrUrl } from './family-catalogue-qr.service.js';
import { readCatalogue } from './family-catalogue.service.js';
import type { SupportedLocale } from '../constants/locales.js';

type CatalogResult = Awaited<ReturnType<typeof readCatalogue>>;
type CatalogProduct = CatalogResult['data'][number];
type CatalogVariant = CatalogProduct['variants'][number];
type Card = { product: CatalogProduct; variant?: CatalogVariant };
type PriceEntry = { price: number; code: string };
const PAGE = { width: 595.28, height: 841.89, margin: 36, gap: 20, cardHeight: 165 };
const CARD_WIDTH = (PAGE.width - PAGE.margin * 2 - PAGE.gap) / 2;

async function safeProductImage(raw?: string): Promise<Buffer | undefined> {
  if (!raw) return;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') return;
    if (url.pathname.includes('/image/upload/')) {
      url.pathname = url.pathname.replace('/image/upload/', '/image/upload/f_jpg,q_85,w_900/');
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'error' });
    if (!response.ok || !/^image\/(jpeg|png)$/.test(response.headers.get('content-type')?.split(';')[0] ?? '')) return;
    const bytes = Buffer.from(await response.arrayBuffer());
    return bytes.length <= 2_000_000 ? bytes : undefined;
  } catch { return; }
}

const publicLink = (path: string) => new URL(path, cataloguePublicBase()).toString();
const categoryLink = (slug: string) => publicLink(`/catalogue?category=${encodeURIComponent(slug)}`);
const productLink = (sku: string) => publicLink(`/catalogue/variants/${encodeURIComponent(sku)}`);

function pageFurniture(doc: PDFKit.PDFDocument, label: string, number: number, accent: string) {
  doc.font('Helvetica-Bold').fontSize(10).fillColor(accent).text('GBL JUTE', PAGE.margin, 32, { characterSpacing: 2 });
  doc.font('Helvetica').fontSize(8).fillColor('#617166').text(clipped(label, 44), 280, 35, { width: 279, align: 'right' });
  doc.moveTo(PAGE.margin, 62).lineTo(PAGE.width - PAGE.margin, 62).lineWidth(0.6).stroke('#d1cabc');
  doc.moveTo(PAGE.margin, 757).lineTo(PAGE.width - PAGE.margin, 757).stroke('#d1cabc');
  doc.font('Helvetica').fontSize(8).fillColor('#66776d').text('GBL JUTE · NATURAL FIBER · SPAIN', PAGE.margin, 769, { width: 430 });
  doc.text(String(number), 526, 769, { width: 32, align: 'right' });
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

export async function streamFamilyCataloguePdf(res: Response, language: SupportedLocale, category?: string, sku?: string, staff = false, inline = false) {
  if (sku) await readCatalogue({ sort: 'name', page: 1, limit: 1 }, language, sku, false);
  const qrUrl = await catalogueQrUrl(sku ? 'product' : category ? 'category' : 'catalogue', language, category, sku);
  const template = await readCatalogueTemplate();
  const selectedSlugs = category ? [category] : template.selectedCategories;
  const categoryRows = await Category.find({ slug: { $in: selectedSlugs }, isActive: true, deletedAt: { $in: [null, undefined] } })
    .select('name slug description image images translations').lean();
  const categoryMap = new Map(categoryRows.map(row => [row.slug, row]));
  const categoryLabel = (slug: string) => categoryMap.get(slug)?.translations?.[language]?.name ||
    categoryMap.get(slug)?.name || (language === 'es' ? families.find(f => f.slug === slug)?.es : families.find(f => f.slug === slug)?.name) || slug;
  const doc = new PDFDocument({ size: 'A4', margin: PAGE.margin, bufferPages: false, autoFirstPage: false,
    info: { Title: sku ? `GBL Jute · ${sku}` : 'GBL Jute E-Catalogue', Author: 'GBL Jute' } });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${sku ? 'spec-sheet' : category ? 'category-catalogue' : 'full-catalogue'}.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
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
  pageFurniture(doc, language === 'es' ? 'Colecciones' : 'Collections', 2, template.accentColor);
  doc.font('Helvetica-Bold').fontSize(27).fillColor(template.accentColor).text(language === 'es' ? 'Colecciones y servicios' : 'Collections & services', PAGE.margin, 104);
  doc.font('Helvetica').fontSize(11).fillColor('#53645d').text(template.introduction, PAGE.margin, 157, { width: 505, height: 70 });
  let infoY = 235;
  for (const slug of selectedSlugs.slice(0, 5)) {
    const row = categoryMap.get(slug);
    const description = row?.translations?.[language]?.description || row?.description || '';
    doc.roundedRect(PAGE.margin, infoY, PAGE.width - PAGE.margin * 2, 70, 6).fillAndStroke('#ffffff', '#e4ded2');
    const image = await safeProductImage(row?.images?.[0] || row?.image);
    if (image) {
      doc.save().circle(PAGE.margin + 40, infoY + 35, 24).clip();
      try { doc.image(image, PAGE.margin + 16, infoY + 11, { cover: [48, 48] }); } catch { /* leave empty circle */ }
      doc.restore();
    } else doc.circle(PAGE.margin + 40, infoY + 35, 24).fill('#eee9de');
    doc.font('Helvetica-Bold').fontSize(13).fillColor(template.accentColor).text(categoryLabel(slug), PAGE.margin + 78, infoY + 11, { width: 420, height: 21, lineGap: 2, ellipsis: true });
    if (description) doc.font('Helvetica').fontSize(9).fillColor('#53645d').text(clipped(description, 150), PAGE.margin + 78, infoY + 35, { width: 420, height: 24, ellipsis: true });
    doc.link(PAGE.margin, infoY, PAGE.width - PAGE.margin * 2, 70, categoryLink(slug));
    infoY += 76;
  }
  const serviceY = Math.min(infoY + 8, 650);
  doc.font('Helvetica-Bold').fontSize(16).fillColor(template.accentColor).text(template.serviceTitle, PAGE.margin, serviceY, { width: 500, height: 24 });
  doc.font('Helvetica').fontSize(10).fillColor('#53645d').text(template.serviceText, PAGE.margin, serviceY + 30, { width: 510, height: 75, ellipsis: true });

  let printedPage = 0;
  let pending: Card[] = [];
  const drawPage = async (cards: Card[]) => {
    printedPage++;
    doc.addPage();
    doc.rect(0, 0, PAGE.width, PAGE.height).fill('#faf8f3');
    pageFurniture(doc, category ? categoryLabel(category) : language === 'es' ? 'Catálogo digital' : 'E-Catalogue', printedPage + 2, template.accentColor);
    const prices = staff ? await staffPrices(cards) : new Map<string, PriceEntry>();
    const images = await Promise.all(cards.map(card => safeProductImage(card.variant?.image || card.product.image)));
    const qrImages = await Promise.all(cards.map(card => card.variant?.sku ? catalogueQrPng(productLink(card.variant.sku)) : undefined));
    cards.forEach((card, index) => {
      const x = PAGE.margin + (index % 2) * (CARD_WIDTH + PAGE.gap);
      const y = 78 + Math.floor(index / 2) * (PAGE.cardHeight + 3);
      doc.moveTo(x, y + PAGE.cardHeight - 2).lineTo(x + CARD_WIDTH, y + PAGE.cardHeight - 2).lineWidth(0.6).stroke('#8e8e8e');
      const image = images[index];
      if (image) {
        try { doc.image(image, x, y + 8, { fit: [86, 105], align: 'center', valign: 'center' }); }
        catch { doc.rect(x, y + 8, 86, 105).fill('#eee9de'); }
      } else {
        doc.rect(x, y + 8, 86, 105).fill('#eee9de');
        doc.fontSize(7).fillColor('#738177').text(language === 'es' ? 'Sin imagen' : 'No image', x + 8, y + 53, { width: 70, align: 'center' });
      }
      const tx = x + 94;
      const tw = CARD_WIDTH - 94;
      doc.font('Helvetica').fontSize(10).fillColor('#151515').text(clipped(card.product.name, 34).toUpperCase(), tx, y + 9, { width: tw, height: 27, ellipsis: true });
      const label = (text: string, value: string, top: number) => {
        doc.font('Helvetica-Bold').fontSize(7).fillColor('#151515').text(text, tx, y + top, { width: 59 });
        doc.font('Helvetica').fontSize(7).text(`: ${clipped(value, 23)}`, tx + 60, y + top, { width: tw - 60, height: 15, ellipsis: true });
      };
      label(language === 'es' ? 'CATEGORÍA' : 'CATEGORY', categoryLabel(card.product.category || ''), 43);
      label('COLOR', card.variant?.color || '—', 59);
      label('SKU', card.variant?.sku || card.product.itemCode || '—', 75);
      const price = card.variant?.sku ? prices.get(card.variant.sku) : undefined;
      if (price) label(language === 'es' ? 'PRECIO' : 'PRICE', `EUR ${price.price.toFixed(2)} · ${price.code}`, 91);
      const link = card.variant?.sku ? productLink(card.variant.sku) : qrUrl;
      doc.rect(tx, y + 111, 89, 20).fill('#151515');
      doc.font('Helvetica-Bold').fontSize(7).fillColor('#ffffff').text(language === 'es' ? 'VER PRODUCTO  ›' : 'VIEW PRODUCT  ›', tx + 6, y + 117, { width: 79, link });
      doc.link(tx, y + 111, 89, 20, link);
      if (qrImages[index]) {
        doc.image(qrImages[index]!, tx + 98, y + 105, { width: 32 });
        doc.link(tx + 98, y + 105, 32, 32, link);
      }
    });
  };

  for (let batch = 1; batch <= 10000; batch++) {
    const result = await readCatalogue({ category, sort: 'name', page: batch, limit: 60 }, language, sku, false);
    if (!result.data.length) break;
    for (const product of result.data) {
      if (product.variants.length) pending.push(...product.variants.map(variant => ({ product, variant })));
      else pending.push({ product });
      while (pending.length >= 8) await drawPage(pending.splice(0, 8));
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
