// Phase 6 end to end over HTTP on an isolated MongoDB: negotiation, locking, design approval,
// samples, messages, re-order, expiry and the legacy status rename.
// Run: MONGOD_BIN=/path/to/mongod node --test tests/quotation-workflow.integration.mjs (after npm run build)
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import net from 'node:net';
import express from 'express';
import mongoose from 'mongoose';

test('Phase 6 quotation workflow', { timeout: 180000 }, async (t) => {
  assert.ok(process.env.MONGOD_BIN, 'Set MONGOD_BIN to a local mongod executable');
  const stage = await mkdtemp(join(tmpdir(), 'jute-phase6-'));
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const dbpath = join(stage, 'data');
  await mkdir(dbpath);
  const daemon = spawn(process.env.MONGOD_BIN, ['--dbpath', dbpath, '--port', String(port), '--bind_ip', '127.0.0.1', '--nounixsocket', '--logpath', join(stage, 'mongo.log')], { stdio: 'ignore' });
  const exited = once(daemon, 'exit');
  let http;
  t.after(async () => {
    if (http) await new Promise((resolve) => http.close(resolve));
    await mongoose.disconnect();
    daemon.kill('SIGTERM');
    await exited;
  });
  process.chdir(stage);
  Object.assign(process.env, {
    NODE_ENV: 'test', MONGODB_URI: `mongodb://127.0.0.1:${port}/phase6_fixture`, REDIS_URL: 'redis://127.0.0.1:1',
    SMTP_HOST: '127.0.0.1', SMTP_PORT: '1', SMTP_FROM: 'fixture@example.test', JWT_SECRET: 'phase6-test-fixture-secret',
    CORS_ORIGIN: 'http://127.0.0.1', LOG_LEVEL: 'error', CLOUDINARY_CLOUD_NAME: 'gbl-test',
  });
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  const db = mongoose.connection.db;

  const { default: quotations } = await import('../dist/routes/quotation.routes.js');
  const { generateToken } = await import('../dist/utils/jwt.js');
  const { errorHandler } = await import('../dist/middlewares/error-handler.js');
  const { quotationService } = await import('../dist/services/quotation.service.js');
  const app = express();
  app.use(express.json());
  app.use('/q', quotations);
  app.use(errorHandler);
  http = app.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const call = async (path, method, body, who) => {
    const response = await fetch(`http://127.0.0.1:${http.address().port}/q${path}`, {
      method: method ?? 'GET',
      headers: { 'content-type': 'application/json', ...(who ? { authorization: `Bearer ${who.token}` } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    return { status: response.status, data: text ? JSON.parse(text) : null };
  };
  const user = async (role, email, extra = {}) => {
    const { insertedId } = await db.collection('users').insertOne({ role, email, name: `${role} person`, isActive: true, tokenVersion: 0, ...extra });
    return { id: String(insertedId), token: generateToken(String(insertedId), role) };
  };
  const staff = await user('admin', 'staff@example.test', { name: 'Rahim Staff' });
  const buyer = await user('customer', 'buyer@example.test', { name: 'Anna Buyer', preferredLanguage: 'de', buyerStatus: 'approved' });
  const other = await user('customer', 'other@example.test');

  const product = (sku, extra = {}) => ({
    _id: new mongoose.Types.ObjectId(), name: sku, slug: sku.toLowerCase(), sku, itemCode: sku, isActive: true, basePrice: 2, unitType: 'piece',
    variants: [{ sku, size: 'ONE', price: 2, stock: 0 }], images: [], minimumOrderQty: 1,
    cartonOptions: [{ key: 'std', lengthCm: 60, widthCm: 40, heightCm: 50, pcsPerCarton: 50, grossWeightKg: 11, isDefault: true }],
    ...extra,
  });
  const plain = product('PLAIN-1');
  const custom = product('CUSTOM-1', { isCustomizable: true, customization: { enabled: true, preset: 'jute-bag', moq: 1, sides: [] } });
  await db.collection('products').insertMany([plain, custom]);

  const OWN = 'https://res.cloudinary.com/gbl-test/image/upload/v1/designs/proof.png';
  const future = new Date(Date.now() + 10 * 86400000).toISOString();

  // ---------------------------------------------------------------- request
  const created = await call('/', 'POST', {
    client: { name: 'Anna Buyer', email: 'buyer@example.test', company: 'Anna GmbH' },
    items: [
      { product: String(plain._id), quantity: 100 },
      { product: String(custom._id), quantity: 200, customSpec: { requirement: 'Gold stitching' } },
    ],
  }, buyer);
  assert.equal(created.status, 201, JSON.stringify(created.data));
  const q = created.data.data;
  const id = q._id;
  const [plainLine, customLine] = q.items.map((item) => item.lineId);
  assert.equal(q.status, 'new');
  assert.equal(q.language, 'de', 'buyer language kept for emails');
  assert.equal(q.items[1].priceSource, 'on-request');
  assert.equal(q.activity[0].type, 'submitted');

  await t.test('others cannot see or act on the quotation', async () => {
    assert.equal((await call(`/${id}`, 'GET', null, other)).status, 403);
    assert.equal((await call(`/${id}/messages`, 'GET', null, other)).status, 403);
    assert.equal((await call(`/${id}/decline`, 'POST', {}, other)).status, 403);
    assert.equal((await call(`/${id}/quote`, 'POST', {}, buyer)).status, 403, 'buyers cannot send offers');
  });

  await t.test('negotiation rounds are versioned and acceptance locks prices', async () => {
    let r = await call(`/${id}/quote`, 'POST', {}, staff);
    assert.equal(r.status, 409);
    assert.match(JSON.stringify(r.data), /LINES_WITHOUT_PRICE|Set a price/);

    r = await call(`/${id}/quote`, 'POST', { lines: [{ lineId: customLine, unitPrice: 3.5 }], validUntil: future, terms: { payment: '30% deposit', leadTime: '45 days' } }, staff);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.data.version, 1);
    let doc = r.data.data.quotation;
    assert.equal(doc.status, 'quoted');
    assert.equal(doc.versions[0].lines.find((l) => l.lineId === customLine).unitPrice, 3.5);
    assert.equal(doc.versions[0].terms.payment, '30% deposit');

    assert.match(JSON.stringify((await call(`/${id}/accept`, 'POST', { version: 9 }, buyer)).data), /QUOTE_NOT_LATEST|latest/);
    r = await call(`/${id}/counter`, 'POST', { lines: [{ lineId: customLine, targetPrice: 3 }], note: 'Can you do 3.00?' }, buyer);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    doc = r.data.data.quotation;
    assert.equal(doc.status, 'negotiating');
    assert.deepEqual(doc.versions.map((v) => [v.number, v.by, v.status]), [[1, 'staff', 'countered'], [2, 'buyer', 'open']]);
    assert.equal((await call(`/${id}/accept`, 'POST', { version: 1 }, buyer)).status, 409, 'an answered offer cannot be accepted');
    assert.equal((await call(`/${id}/counter`, 'POST', { lines: [], note: 'again' }, buyer)).status, 409, 'one counter per offer');

    r = await call(`/${id}/quote`, 'POST', { lines: [{ lineId: customLine, unitPrice: 3.2 }], validUntil: future }, staff);
    doc = r.data.data.quotation;
    assert.equal(doc.status, 'negotiating');
    assert.deepEqual(doc.versions.map((v) => v.status), ['countered', 'superseded', 'open']);
    assert.equal(doc.items.find((i) => i.lineId === customLine).unitPrice, 3.2);

    r = await call(`/${id}/accept`, 'POST', { version: 3 }, buyer);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.data.status, 'accepted');
    assert.equal(r.data.data.acceptedVersion, 3);
    assert.equal((await call(`/${id}/items/0/price`, 'PATCH', { unitPrice: 1 }, staff)).status, 409, 'prices locked');
    assert.equal((await call(`/${id}/quote`, 'POST', {}, staff)).status, 409, 'no new offer while accepted');
  });

  await t.test('production needs every customized design approved', async () => {
    let r = await call(`/${id}/status`, 'PATCH', { status: 'order' }, staff);
    assert.equal(r.status, 409);
    assert.match(JSON.stringify(r.data), /CUSTOM-1/);
    assert.equal((await call(`/${id}/proofs`, 'POST', { lineId: customLine, file: { url: 'https://evil.example/p.png' } }, staff)).status, 400);
    r = await call(`/${id}/proofs`, 'POST', { lineId: customLine, file: { url: OWN, name: 'proof v1' } }, staff);
    assert.equal(r.status, 201, JSON.stringify(r.data));
    const first = r.data.data.proofs[0]._id;
    assert.equal((await call(`/${id}/proofs/${first}/decision`, 'POST', { decision: 'changes' }, buyer)).status, 400, 'changes need a note');
    assert.equal((await call(`/${id}/proofs/${first}/decision`, 'POST', { decision: 'approve' }, staff)).status, 403, 'staff cannot approve for the buyer');
    r = await call(`/${id}/proofs/${first}/decision`, 'POST', { decision: 'changes', note: 'Logo bigger' }, buyer);
    assert.equal(r.data.data.proofs[0].status, 'changes-requested');
    r = await call(`/${id}/proofs`, 'POST', { lineId: customLine, file: { url: OWN } }, staff);
    const second = r.data.data.proofs[1]._id;
    assert.equal(r.data.data.proofs[1].version, 2);
    assert.equal((await call(`/${id}/proofs/${first}/decision`, 'POST', { decision: 'approve' }, buyer)).status, 409, 'older proof is superseded');
    r = await call(`/${id}/proofs/${second}/decision`, 'POST', { decision: 'approve' }, buyer);
    assert.equal(r.status, 200);
  });

  await t.test('samples: request, staff charge, confirm, send, feedback', async () => {
    let r = await call(`/${id}/samples`, 'POST', { lines: [{ lineId: customLine, quantity: 2 }], note: 'Two pieces please' }, buyer);
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.data.status, 'sample', 'accepted → sample');
    const sid = r.data.data.samples[0]._id;
    assert.equal((await call(`/${id}/samples`, 'POST', { lines: [{ lineId: plainLine, quantity: 1 }] }, buyer)).status, 409, 'one open request at a time');
    assert.equal((await call(`/${id}/samples`, 'POST', { lines: [{ lineId: plainLine, quantity: 1000 }] }, buyer)).status, 409);
    assert.equal((await call(`/${id}/samples/${sid}`, 'POST', { action: 'quote', charge: 1 }, buyer)).status, 409, 'buyers cannot set the charge');
    assert.equal((await call(`/${id}/samples/${sid}`, 'POST', { action: 'quote' }, staff)).status, 400, 'charge or free required');
    r = await call(`/${id}/samples/${sid}`, 'POST', { action: 'quote', charge: 25, courierCost: 40 }, staff);
    assert.equal(r.data.data.samples[0].charge, 25);
    assert.equal((await call(`/${id}/samples/${sid}`, 'POST', { action: 'send' }, staff)).status, 409, 'not sent before confirmation');
    await call(`/${id}/samples/${sid}`, 'POST', { action: 'confirm' }, buyer);
    r = await call(`/${id}/samples/${sid}`, 'POST', { action: 'send', carrier: 'DHL', trackingNumber: 'JD0001' }, staff);
    assert.equal(r.data.data.samples[0].status, 'sent');
    r = await call(`/${id}/samples/${sid}`, 'POST', { action: 'feedback', feedback: 'Looks great', approved: true }, buyer);
    assert.equal(r.data.data.samples[0].status, 'received');
    assert.equal(r.data.data.samples[0].approved, true);

    r = await call(`/${id}/status`, 'PATCH', { status: 'order' }, staff);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.data.status, 'order');
  });

  await t.test('messages: unread counters, read on open, one email per 15 minutes', async () => {
    assert.equal((await call(`/${id}/messages`, 'POST', { body: '  ' }, buyer)).status, 400);
    assert.equal((await call(`/${id}/messages`, 'POST', { body: 'x', attachments: [{ url: 'https://evil.example/a.pdf' }] }, buyer)).status, 400);
    let r = await call(`/${id}/messages`, 'POST', { body: 'When will it ship?', attachments: [{ url: OWN, name: 'label.png' }] }, buyer);
    assert.equal(r.status, 201, JSON.stringify(r.data));
    assert.equal(r.data.data.author, 'buyer');
    let doc = (await call(`/${id}`, 'GET', null, staff)).data.data;
    assert.equal(doc.unreadForStaff, 1);
    r = await call(`/${id}/messages`, 'GET', null, staff);
    assert.equal(r.data.data.length, 1);
    doc = (await call(`/${id}`, 'GET', null, staff)).data.data;
    assert.equal(doc.unreadForStaff, 0, 'opened by staff');
    await call(`/${id}/messages`, 'POST', { body: 'Next week.' }, staff);
    const firstEmail = (await call(`/${id}`, 'GET', null, staff)).data.data.lastMessageEmail.buyer;
    await call(`/${id}/messages`, 'POST', { body: 'Tracking follows.' }, staff);
    doc = (await call(`/${id}`, 'GET', null, buyer)).data.data;
    assert.equal(doc.unreadForBuyer, 2);
    const staffDoc = (await call(`/${id}`, 'GET', null, staff)).data.data;
    assert.equal(staffDoc.lastMessageEmail.buyer, firstEmail, 'second message within 15 minutes sends no email');
    r = await call(`/${id}/messages`, 'GET', null, buyer);
    assert.equal(r.data.data[1].authorName, 'Rahim', 'staff shown by first name');
    assert.ok(r.data.data.every((message) => !('authorId' in message)), 'buyers do not get staff account ids');
  });

  await t.test('buyers never see staff internal notes or staff ids', async () => {
    const r = await call('/', 'POST', { client: { name: 'Anna Buyer', email: 'buyer@example.test' }, items: [{ product: String(plain._id), quantity: 50 }] }, buyer);
    const qid = r.data.data._id;
    assert.equal((await call(`/${qid}/status`, 'PATCH', { status: 'in-review', note: 'INTERNAL: margin is thin' }, staff)).status, 200);
    await call(`/${qid}/quote`, 'POST', { validUntil: future }, staff);
    const seenByStaff = JSON.stringify((await call(`/${qid}`, 'GET', null, staff)).data);
    assert.match(seenByStaff, /INTERNAL: margin is thin/, 'staff keep their note');
    const views = [
      (await call(`/${qid}`, 'GET', null, buyer)).data,
      (await call('/my', 'GET', null, buyer)).data,
      (await call(`/${qid}/accept`, 'POST', { version: 1 }, buyer)).data,
    ];
    for (const view of views) {
      const text = JSON.stringify(view);
      assert.doesNotMatch(text, /INTERNAL/, 'internal note hidden');
      assert.doesNotMatch(text, /"(createdBy|reviewedBy|uploadedBy|userId|lastMessageEmail|unreadForStaff|buyerAccountId)"/, 'staff-only fields hidden');
    }
    assert.equal(views[2].data.status, 'accepted');
  });

  await t.test('re-order checks today\'s catalogue', async () => {
    await db.collection('products').updateOne({ _id: plain._id }, { $set: { isActive: false } });
    const r = await call(`/${id}/reorder`, 'GET', null, buyer);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const [a, b] = r.data.data.lines;
    assert.deepEqual(a.issues, ['PRODUCT_UNAVAILABLE']);
    assert.equal(a.available, false);
    assert.equal(b.available, true);
    assert.equal(b.cartonKey, 'std');
    assert.equal(b.customSpec.requirement, 'Gold stitching');
    assert.ok(!('unitPrice' in b), 'prices are not copied');
    assert.equal((await call(`/${id}/reorder`, 'GET', null, other)).status, 403);
    await db.collection('products').updateOne({ _id: plain._id }, { $set: { isActive: true } });
  });

  await t.test('an offer past its date expires and cannot be accepted', async () => {
    const r = await call('/', 'POST', { client: { name: 'Anna Buyer', email: 'buyer@example.test' }, items: [{ product: String(plain._id), quantity: 50 }] }, buyer);
    const qid = r.data.data._id;
    await call(`/${qid}/quote`, 'POST', { validUntil: future }, staff);
    await db.collection('quotations').updateOne({ _id: new mongoose.Types.ObjectId(qid) }, { $set: { 'versions.0.validUntil': new Date(Date.now() - 1000) } });
    assert.equal((await call(`/${qid}`, 'GET', null, buyer)).data.data.status, 'expired');
    assert.equal((await call(`/${qid}/accept`, 'POST', { version: 1 }, buyer)).status, 409);
    assert.equal((await call(`/${qid}/status`, 'PATCH', { status: 'in-review' }, staff)).status, 200, 'staff can reopen');
  });

  await t.test('buyer can decline; staff moves are checked', async () => {
    const r = await call('/', 'POST', { client: { name: 'Anna Buyer', email: 'buyer@example.test' }, items: [{ product: String(plain._id), quantity: 50 }] }, buyer);
    const qid = r.data.data._id;
    assert.equal((await call(`/${qid}/status`, 'PATCH', { status: 'accepted' }, staff)).status, 409, 'new → accepted is not a hand move');
    assert.equal((await call(`/${qid}/status`, 'PATCH', { status: 'reviewed' }, staff)).data.data.status, 'in-review', 'legacy name accepted');
    const d = await call(`/${qid}/decline`, 'POST', { reason: 'Found another supplier' }, buyer);
    assert.equal(d.data.data.status, 'declined');
  });

  await t.test('legacy statuses are renamed once', async () => {
    await db.collection('quotations').insertMany([
      { quotationNumber: 'OLD-1', status: 'sent', client: { name: 'x', email: 'x@example.test' }, items: [] },
      { quotationNumber: 'OLD-2', status: 'pending', client: { name: 'x', email: 'x@example.test' }, items: [] },
    ]);
    assert.equal(await quotationService.migrateLegacyStatuses(), 2);
    assert.equal(await quotationService.migrateLegacyStatuses(), 0);
    const statuses = (await db.collection('quotations').find({ quotationNumber: /^OLD-/ }).toArray()).map((d) => d.status).sort();
    assert.deepEqual(statuses, ['new', 'quoted']);
    const list = await call('/?status=pending', 'GET', null, staff);
    assert.ok(list.data.data.data.some((d) => d.quotationNumber === 'OLD-2'), 'old filter name still works');
  });
});
