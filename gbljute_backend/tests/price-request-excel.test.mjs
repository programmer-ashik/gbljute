import assert from 'node:assert/strict';
import { test } from 'node:test';
import ExcelJS from 'exceljs';
import {
  buildPriceRequestWorkbook,
  factoryColumns,
  priceRequestFileName,
  stripBrand,
} from '../dist/utils/price-request-excel.js';
import { ALL_PERMISSIONS } from '../dist/constants/permissions.js';

const request = {
  id: '6b0000000000000000000001',
  number: 'FPR-2026-001',
  title: 'GBLjute seagrass baskets',
  portName: 'Chattogram',
  tiers: [500, 1000, 5000],
  deadline: new Date(Date.UTC(2027, 0, 10)),
  replyTo: 'Rafi, WhatsApp +880 1700 000000',
  packing: 'Each piece in polybag, 5-ply export carton',
  notes: '',
  createdAt: new Date(Date.UTC(2026, 11, 20)),
  lines: [
    { id: 'line-1', refCode: 'SEST-001', name: 'GBLjute Natural Belly Basket – Large', material: 'Sea Grass', sizeText: 'Ø 30 × H 25 cm', colour: 'Natural', setText: '', printFinish: '', packing: '', note: 'Lid included' },
    { id: 'line-2', refCode: 'JUTO-004-OR', name: 'GBL Jute Tote Bag', material: 'Jute, 170 g/m²', sizeText: 'W 40 × H 35 × G 12 cm', colour: 'Orange', setText: '', printFinish: 'Screen print, 1 colour', packing: 'Bulk', note: '' },
  ],
};

const roundTrip = async () => {
  const workbook = await buildPriceRequestWorkbook(request, { id: 'sup-1', name: 'Rahman Jute Mills' });
  const read = new ExcelJS.Workbook();
  await read.xlsx.load(await workbook.xlsx.writeBuffer());
  return read;
};

const allText = (workbook) => {
  const parts = [];
  workbook.eachSheet((sheet) => sheet.eachRow((row) => row.eachCell((cell) => parts.push(String(cell.text ?? '')))));
  return parts.join('\n');
};

test('stripBrand removes our brand and website from factory text', () => {
  assert.equal(stripBrand('GBLjute Natural Braided Mandala Round Rug'), 'Natural Braided Mandala Round Rug');
  assert.equal(stripBrand('GBL Jute tote by GBL'), 'tote by');
  assert.equal(stripBrand('See www.gbltrade.es for more'), 'See for more');
  assert.equal(stripBrand('Natural jute'), 'Natural jute');
  assert.equal(stripBrand(undefined), '');
});

test('the workbook is neutral: no brand, website or selling prices', async () => {
  const text = allText(await roundTrip());
  assert.doesNotMatch(text, /gbl/i);
  assert.doesNotMatch(text, /gbltrade/i);
  assert.doesNotMatch(text, /€|EUR/);
  assert.match(text, /Natural Belly Basket – Large/);
  assert.match(text, /USD, FOB Chattogram/);
});

test('grey specification cells are locked, yellow factory cells are open, line ids are hidden', async () => {
  const workbook = await roundTrip();
  const sheet = workbook.getWorksheet('Price request');
  const columns = factoryColumns(request.tiers);
  const specCount = 11;
  assert.equal(sheet.getRow(5).getCell(specCount + 1).text, 'Price @ 500 pcs (USD)');
  assert.equal(sheet.getRow(5).getCell(specCount + 3).text, 'Price @ 5,000 pcs (USD)');
  const first = sheet.getRow(6);
  assert.equal(first.getCell(2).text, 'SEST-001');
  assert.equal(first.getCell(10).text, 'Each piece in polybag, 5-ply export carton', 'default packing fills empty lines');
  assert.equal(sheet.getRow(7).getCell(10).text, 'Bulk');
  assert.notEqual(first.getCell(4).protection?.locked, false);
  for (let offset = 1; offset <= columns.length; offset += 1) {
    assert.equal(first.getCell(specCount + offset).protection?.locked, false, `factory column ${offset} is open`);
  }
  assert.equal(first.getCell(specCount + 1).dataValidation?.type, 'decimal');
  const idCol = specCount + columns.length + 1;
  assert.equal(sheet.getColumn(idCol).hidden, true);
  assert.equal(first.getCell(idCol).text, 'line-1');
  const meta = workbook.getWorksheet('meta');
  assert.equal(meta.state, 'veryHidden');
  assert.equal(meta.getCell('A2').text, request.id);
  assert.equal(meta.getCell('A3').text, 'sup-1');
});

test('file name keeps the request number and a safe factory name', () => {
  assert.equal(priceRequestFileName('FPR-2026-001', 'Rahman Jute Mills Ltd.'), 'FPR-2026-001_Rahman-Jute-Mills-Ltd.xlsx');
  assert.equal(priceRequestFileName('FPR-2026-002', '***'), 'FPR-2026-002.xlsx');
});

test('suppliers is a permission area with view and edit', () => {
  assert.ok(ALL_PERMISSIONS.includes('suppliers:view'));
  assert.ok(ALL_PERMISSIONS.includes('suppliers:edit'));
});
