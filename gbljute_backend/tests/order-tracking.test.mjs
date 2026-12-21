import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customerOrderView, orderTimeline } from '../dist/utils/order-tracking.js';

const at = (iso) => new Date(iso);
const order = {
  _id: 'o1',
  orderNumber: 'ORD-1',
  createdAt: at('2026-12-01T10:00:00Z'),
  internalNotes: [{ text: 'EU VAT ID (reverse charge): NL123', author: 'system', createdAt: at('2026-12-01T10:00:00Z') }],
  stockRestored: false,
  activityLog: [
    { type: 'created', message: 'Order created with EU VAT ID NL123', createdAt: at('2026-12-01T10:00:00Z') },
    { type: 'note', message: 'Internal note added', actor: 'Rafi', createdAt: at('2026-12-01T11:00:00Z') },
    { type: 'status', message: 'Status changed from pending to paid', actor: 'Rafi', createdAt: at('2026-12-02T09:00:00Z') },
    { type: 'tracking', message: 'Tracking updated: DHL 123', actor: 'Rafi', createdAt: at('2026-12-04T09:00:00Z') },
    { type: 'status', message: 'Status changed from paid to shipped', actor: 'Rafi', createdAt: at('2026-12-04T09:05:00Z') },
    { type: 'email', message: 'shipped notification sent to buyer@example.com', actor: 'Rafi', createdAt: at('2026-12-04T09:06:00Z') },
  ],
};

test('timeline keeps only buyer-facing steps, in date order', () => {
  const timeline = orderTimeline(order);
  assert.deepEqual(timeline.map((entry) => entry.status ?? entry.type), ['created', 'paid', 'tracking', 'shipped']);
});

test('buyer view drops internal notes, activity log and staff names', () => {
  const view = customerOrderView(order);
  assert.equal(view.internalNotes, undefined);
  assert.equal(view.activityLog, undefined);
  assert.equal(view.stockRestored, undefined);
  const text = JSON.stringify(view);
  assert.ok(!text.includes('Rafi'), 'no staff name');
  assert.ok(!text.includes('NL123'), 'no internal note text');
  assert.ok(!text.includes('buyer@example.com'), 'no email log');
  assert.equal(view.orderNumber, 'ORD-1');
  assert.equal(view.timeline.length, 4);
});

test('an order without a created entry still starts with its creation date', () => {
  const timeline = orderTimeline({ createdAt: at('2026-12-01T10:00:00Z'), activityLog: [] });
  assert.deepEqual(timeline, [{ type: 'created', at: at('2026-12-01T10:00:00Z') }]);
});
