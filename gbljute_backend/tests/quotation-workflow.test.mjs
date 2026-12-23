import test from 'node:test';
import assert from 'node:assert/strict';

const wf = await import('../dist/utils/quotation-workflow.js');

test('legacy statuses map to the Phase 6 pipeline', () => {
  assert.equal(wf.normalizeStatus('pending'), 'new');
  assert.equal(wf.normalizeStatus('reviewed'), 'in-review');
  assert.equal(wf.normalizeStatus('sent'), 'quoted');
  assert.equal(wf.normalizeStatus('approved'), 'accepted');
  assert.equal(wf.normalizeStatus('rejected'), 'declined');
  assert.equal(wf.normalizeStatus('negotiating'), 'negotiating');
  assert.equal(wf.normalizeStatus('nonsense'), null);
});

test('staff moves follow the pipeline', () => {
  assert.ok(wf.staffCanMove('new', 'in-review'));
  assert.ok(!wf.staffCanMove('new', 'quoted'), 'quoted only comes from sending an offer');
  assert.ok(!wf.staffCanMove('new', 'accepted'));
  assert.ok(wf.staffCanMove('quoted', 'accepted'), 'acceptance agreed by email');
  assert.ok(wf.staffCanMove('accepted', 'order'));
  assert.ok(wf.staffCanMove('accepted', 'negotiating'), 'reopen');
  assert.deepEqual([...wf.allowedStaffMoves('order')], []);
});

test('design approval: customized and branded lines need an approved latest proof', () => {
  const items = [
    { lineId: 'a' },
    { lineId: 'b', customizedModules: ['print'] },
    { lineId: 'c', variant: { customization: 'branded' } },
    { lineId: 'd', customizedModules: ['proposal'] },
  ];
  assert.deepEqual(wf.linesNeedingProof(items), ['b', 'c']);
  const proofs = [
    { lineId: 'b', version: 1, status: 'approved' },
    { lineId: 'b', version: 2, status: 'pending' },
    { lineId: 'c', version: 1, status: 'approved' },
  ];
  assert.deepEqual(wf.linesAwaitingApproval(items, proofs), ['b'], 'a newer pending proof replaces an older approval');
  proofs[1].status = 'approved';
  assert.deepEqual(wf.linesAwaitingApproval(items, proofs), []);
});

test('only our latest open, valid offer can be accepted', () => {
  const future = new Date(Date.now() + 86400000);
  const past = new Date(Date.now() - 1000);
  const versions = [
    { number: 1, by: 'staff', status: 'countered', validUntil: future },
    { number: 2, by: 'buyer', status: 'open' },
  ];
  assert.equal(wf.acceptProblem(versions, 1), 'NOT_LATEST');
  assert.equal(wf.acceptProblem(versions, 2), 'NOT_A_QUOTE');
  versions.push({ number: 3, by: 'staff', status: 'open', validUntil: future });
  assert.equal(wf.acceptProblem(versions, 3), null);
  versions[2].validUntil = past;
  assert.equal(wf.acceptProblem(versions, 3), 'EXPIRED');
  assert.ok(wf.quoteHasExpired(versions));
  versions[2].status = 'superseded';
  assert.equal(wf.acceptProblem(versions, 3), 'NOT_OPEN');
});

test('sample steps: who may act, and from which state', () => {
  assert.equal(wf.sampleStep('quote', 'requested', 'staff'), 'quoted');
  assert.equal(wf.sampleStep('quote', 'requested', 'buyer'), null);
  assert.equal(wf.sampleStep('confirm', 'quoted', 'buyer'), 'confirmed');
  assert.equal(wf.sampleStep('send', 'quoted', 'staff'), null, 'not before the buyer confirms');
  assert.equal(wf.sampleStep('send', 'confirmed', 'staff'), 'sent');
  assert.equal(wf.sampleStep('feedback', 'sent', 'buyer'), 'received');
  assert.equal(wf.sampleStep('cancel', 'confirmed', 'buyer'), 'cancelled');
  assert.equal(wf.sampleStep('cancel', 'sent', 'staff'), null);
});

test('prices show for quoted stages, and are locked once accepted', () => {
  for (const status of ['quoted', 'negotiating', 'accepted', 'sample', 'order', 'sent', 'approved']) assert.ok(wf.PRICED_STATUSES.has(status), status);
  for (const status of ['new', 'in-review', 'draft']) assert.ok(!wf.PRICED_STATUSES.has(status), status);
  assert.ok(wf.LOCKED_STATUSES.has('accepted') && !wf.LOCKED_STATUSES.has('negotiating'));
});
