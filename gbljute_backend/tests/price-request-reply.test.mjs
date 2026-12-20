import assert from 'node:assert/strict';
import { test } from 'node:test';
import ExcelJS from 'exceljs';
import { buildPriceRequestWorkbook } from '../dist/utils/price-request-excel.js';
import { checkReply, parseReplyWorkbook, readDate, readNumber } from '../dist/utils/price-request-reply.js';

const lines = [
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa1', refCode: 'SEST-001', name: 'Belly Basket' },
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa2', refCode: 'JUTO-004-OR', name: 'Tote Bag' },
  { id: 'aaaaaaaaaaaaaaaaaaaaaaa3', refCode: 'HOWE-003', name: 'Round Rug' },
];
const request = {
  id: '6b0000000000000000000001', number: 'FPR-2026-001', title: 'Test', portName: 'Chattogram',
  tiers: [500, 1000, 5000], createdAt: new Date(Date.UTC(2026, 11, 20)),
  lines: lines.map((l) => ({ id: l.id, refCode: l.refCode, name: l.name })),
};
const today = new Date(Date.UTC(2026, 11, 20));

/** Builds the factory file, lets `fill` edit the price sheet, returns the saved bytes. */
async function filled(fill, { stripMeta = false } = {}) {
  const book = await buildPriceRequestWorkbook(request, { id: 'sup-1', name: 'Factory A' });
  const reread = new ExcelJS.Workbook();
  await reread.xlsx.load(await book.xlsx.writeBuffer());
  fill(reread.getWorksheet('Price request'));
  if (stripMeta) reread.removeWorksheet(reread.getWorksheet('meta').id);
  return Buffer.from(await reread.xlsx.writeBuffer());
}
// Columns: 11 spec columns, then 3 prices, MOQ, lead time, sample price, sample days, pcs/carton, L, W, H, kg, capacity, valid, remarks, Line ID.
const col = { p500: 12, p1000: 13, p5000: 14, moq: 15, lead: 16, pcs: 19, l: 20, w: 21, h: 22, kg: 23, valid: 25, remarks: 26, id: 27 };

test('reads numbers the way factories type them', () => {
  assert.equal(readNumber(1.2), 1.2);
  assert.equal(readNumber('$1.20'), 1.2);
  assert.equal(readNumber('USD 2'), 2);
  assert.equal(readNumber('1,20'), 1.2);
  assert.equal(readNumber('1,250'), 1250);
  assert.equal(readNumber('45 days'), 45);
  assert.equal(readNumber(''), undefined);
  assert.equal(readNumber('-'), undefined);
  assert.ok(Number.isNaN(readNumber('ask')));
});

test('reads dates in day-first and written forms', () => {
  assert.equal(readDate('31/03/2027').toISOString().slice(0, 10), '2027-03-31');
  assert.equal(readDate('2027-03-31').toISOString().slice(0, 10), '2027-03-31');
  assert.equal(readDate('31 Mar 2027').toISOString().slice(0, 10), '2027-03-31');
  assert.equal(readDate(new Date(Date.UTC(2027, 2, 31))).toISOString().slice(0, 10), '2027-03-31');
  assert.equal(readDate('31/02/2027'), null);
  assert.equal(readDate(''), undefined);
});

test('a filled file reads back by line ID, even with rows sorted differently', async () => {
  const buffer = await filled((sheet) => {
    // The factory moved line 3 to the top by swapping the rows' contents.
    const r6 = sheet.getRow(6).values, r8 = sheet.getRow(8).values;
    sheet.getRow(6).values = r8; sheet.getRow(8).values = r6;
    const row = (ref) => [6, 7, 8].map((r) => sheet.getRow(r)).find((r) => r.getCell(2).text === ref);
    const basket = row('SEST-001');
    basket.getCell(col.p500).value = '$2.10';
    basket.getCell(col.p1000).value = 1.95;
    basket.getCell(col.p5000).value = '1,80';
    basket.getCell(col.moq).value = 300;
    basket.getCell(col.lead).value = '45 days';
    basket.getCell(col.pcs).value = 24;
    basket.getCell(col.l).value = 60; basket.getCell(col.w).value = 40; basket.getCell(col.h).value = 50;
    basket.getCell(col.kg).value = 8.5;
    basket.getCell(col.valid).value = '31/03/2027';
    basket.getCell(col.remarks).value = 'Lid in natural colour';
    const tote = row('JUTO-004-OR');
    tote.getCell(col.p500).value = 1.4;
    tote.getCell(col.p1000).value = 'ask';
    tote.getCell(col.pcs).value = 100;
  });
  const parsed = await parseReplyWorkbook(buffer);
  assert.equal(parsed.meta.requestId, request.id);
  assert.equal(parsed.meta.supplierId, 'sup-1');
  assert.deepEqual(parsed.tiers, [500, 1000, 5000]);
  const checked = checkReply(lines, request.tiers, parsed.rows, today);
  const basket = checked.lines.find((l) => l.lineId === lines[0].id);
  assert.deepEqual(basket.prices, [{ qty: 500, price: 2.1 }, { qty: 1000, price: 1.95 }, { qty: 5000, price: 1.8 }]);
  assert.equal(basket.moq, 300);
  assert.equal(basket.leadTimeDays, 45);
  assert.equal(basket.pcsPerCarton, 24);
  assert.equal(basket.cartonLengthCm, 60);
  assert.equal(basket.cartonGrossKg, 8.5);
  assert.equal(basket.validUntil.toISOString().slice(0, 10), '2027-03-31');
  assert.equal(basket.remarks, 'Lid in natural colour');
  const text = checked.warnings.join('\n');
  assert.match(text, /1 of 3 lines have no reply/);
  assert.match(text, /Line 2 \(JUTO-004-OR\): could not read "Price @ 1000 pcs"/);
  assert.match(text, /Line 2 \(JUTO-004-OR\): no price for 1,000 \/ 5,000 pcs/);
  assert.match(text, /Line 2 \(JUTO-004-OR\): carton details incomplete/);
  assert.equal(checked.missing, 1);
});

test('without the hidden ids, rows match by ref code; unknown rows are counted', async () => {
  const buffer = await filled((sheet) => {
    sheet.getRow(6).getCell(col.id).value = null;
    sheet.getRow(6).getCell(col.p500).value = 2;
    sheet.getRow(7).getCell(2).value = 'NOT-OURS';
    sheet.getRow(7).getCell(col.id).value = null;
    sheet.getRow(7).getCell(col.p500).value = 3;
  }, { stripMeta: true });
  const parsed = await parseReplyWorkbook(buffer);
  assert.equal(parsed.meta, null);
  const checked = checkReply(lines, request.tiers, parsed.rows, today);
  assert.equal(checked.lines[0].lineId, lines[0].id);
  assert.equal(checked.unknown, 1);
});

test('flags expired quotes and prices that rise with quantity', () => {
  const rows = [{ row: 6, lineId: lines[0].id, unreadable: [], prices: [{ qty: 500, price: 2 }, { qty: 1000, price: 2.5 }, { qty: 5000, price: 1.9 }], validUntil: new Date(Date.UTC(2026, 0, 1)) }];
  const text = checkReply(lines, [500, 1000, 5000], rows, today).warnings.join('\n');
  assert.match(text, /validity date has already passed/);
  assert.match(text, /price goes up for a larger quantity/);
});

test('a file that is not a price request is refused', async () => {
  await assert.rejects(parseReplyWorkbook(Buffer.from('not a zip')), /not an Excel/);
  const book = new ExcelJS.Workbook();
  book.addWorksheet('Sheet1').getCell('A1').value = 'hello';
  await assert.rejects(parseReplyWorkbook(Buffer.from(await book.xlsx.writeBuffer())), /Ref code/);
});
