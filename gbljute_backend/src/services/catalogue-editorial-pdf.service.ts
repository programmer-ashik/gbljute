import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { access, constants } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Response } from 'express';
import { ApiError } from '../utils/api-error.js';
import type { SupportedLocale } from '../constants/locales.js';
import { readEditorialPages } from './catalogue-editorial.service.js';
import { buildEditorialHtml, editorialPlaceholderHtml } from './catalogue-editorial-html.service.js';
import { loadPdfImage } from './catalogue-pdf-image.service.js';
import { cataloguePublicBase, catalogueQrPng } from './family-catalogue-qr.service.js';
import { readCatalogueTemplateImage } from './catalogue-template-image.service.js';
import { readCatalogueManualPdf } from './catalogue-manual-pdf.service.js';
import { streamFamilyCataloguePdf } from './family-catalogue-pdf.service.js';

/** Chrome/Chromium CLI is used instead of Puppeteer. CHROME_EXECUTABLE_PATH overrides local discovery. */
const run = promisify(execFile);
const loadEditorialImage = async (raw: string): Promise<string | undefined> => {
  const imageId = /^\/api\/v1\/catalogue\/template-images\/([a-f0-9]{24})$/i.exec(raw)?.[1];
  if (!imageId) return loadPdfImage(raw);

  const image = await readCatalogueTemplateImage(imageId);
  return image
    ? `data:image/webp;base64,${image.data.toString('base64')}`
    : undefined;
};

export async function resolveChromeExecutable(): Promise<string | undefined> {
  const configured = process.env.CHROME_EXECUTABLE_PATH?.trim();
  const names = process.platform === 'win32' ? ['chrome.exe'] : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'];
  const candidates = [
    configured,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    ...(process.env.PATH ?? '').split(process.platform === 'win32' ? ';' : ':').flatMap(dir => names.map(name => join(dir, name))),
    ...(process.platform === 'win32' ? [
      join(process.env.PROGRAMFILES ?? 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      join(process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    ] : []),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try { await access(candidate, constants.X_OK); return candidate; } catch { /* Try the next installed browser. */ }
  }
  return undefined;
}
export async function inlineImages(html: string, placeholder = '<div class="placeholder">GBL JUTE · NATURAL FIBER</div>'): Promise<string> {
  // Replace the complete generated image element. Replacing only its opening prefix
  // leaves visible `alt="...">` text in Chrome's printed PDF.
  const matches = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]*)"[^>]*>/g)];
  const cache = new Map<string, Promise<string | undefined>>();
  for (const match of matches) {
    const raw = match[1].replaceAll('&amp;', '&');
    if (raw.startsWith('data:image/png;base64,')) continue;
    if (!cache.has(raw)) cache.set(raw, loadEditorialImage(raw));
    const dataUrl = await cache.get(raw);
    // An extra photo (data-optional) that cannot be loaded is left out; a main photo gets the placeholder.
    const replacement = dataUrl
      ? match[0].replace(`src="${match[1]}"`, `src="${dataUrl}"`)
      : /\sdata-optional[\s>]/.test(match[0]) ? '' : placeholder;
    html = html.replace(match[0], replacement);
  }
  return html.replace(/<figure>\s*<\/figure>/g, '').replace(/<div class="p-thumbs">\s*<\/div>/g, '');
}
export async function renderEditorialPdf(language: SupportedLocale, category?: string): Promise<Buffer> {
  const executable = await resolveChromeExecutable();
  if (!executable) throw new ApiError(503, 'PDF renderer unavailable: CHROME_EXECUTABLE_PATH is not configured');
  const data = await readEditorialPages(language, category);
  const siteUrl = cataloguePublicBase();
  const skus = [...new Set(data.products.flatMap(product => product.variants.map(variant => variant.sku)).filter(Boolean))];
  const qrBySku = Object.fromEntries(await Promise.all(skus.map(async sku => {
    const url = new URL(`/catalogue/variants/${encodeURIComponent(sku)}`, siteUrl).toString();
    return [sku, `data:image/png;base64,${(await catalogueQrPng(url)).toString('base64')}`];
  })));
  // Grouped products link to the product page, so they get a product QR code.
  const qrByProduct = data.config.reader.groupVariants ? Object.fromEntries(await Promise.all(data.products.filter(product => product.variants.length > 1).map(async product => {
    const url = new URL(`/products/${encodeURIComponent(product.id)}`, siteUrl).toString();
    return [product.id, `data:image/png;base64,${(await catalogueQrPng(url)).toString('base64')}`];
  }))) : {};
  const directory = await mkdtemp(join(tmpdir(), 'gbl-catalogue-'));
  try {
    const htmlFile = join(directory, 'catalogue.html');
    const pdfFile = join(directory, 'catalogue.pdf');
    await writeFile(htmlFile, await inlineImages(buildEditorialHtml(data, { siteUrl, qrBySku, qrByProduct, language }), editorialPlaceholderHtml(data.config.cover.footerBrand, language)), 'utf8');
    await run(executable, ['--headless', '--disable-gpu', '--no-pdf-header-footer', ...(process.env.CHROME_NO_SANDBOX === 'true' ? ['--no-sandbox'] : []), `--print-to-pdf=${pdfFile}`, `file://${htmlFile}`], { timeout: 90000, maxBuffer: 1024 * 1024 });
    return await readFile(pdfFile);
  } finally { await rm(directory, { recursive: true, force: true }); }
}
export async function streamEditorialPdf(res: Response, language: SupportedLocale, category?: string) {
  const manualPdf = await readCatalogueManualPdf(category);
  if (manualPdf) {
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${manualPdf.filename.replaceAll('"', '')}"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(manualPdf.data);
    return;
  }
  if (await resolveChromeExecutable()) {
    try {
      const bytes = await renderEditorialPdf(language, category);
      res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${category ? 'category-catalogue' : 'full-catalogue'}.pdf"`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
      res.send(bytes);
      return;
    } catch {
      // Keep the public catalogue available if the optional Chrome renderer fails.
    }
  }
  await streamFamilyCataloguePdf(res, language, category, undefined, false, true);
}
