import assert from 'node:assert/strict';
import { test } from 'node:test';
import { onlineOrderBadge } from '../../src/lib/onlineOrderBadge.ts';

const order = { order_source: 'online', status: 'pending', accepted_at: null };
const accepted_at = '2026-12-12T08:00:00Z';

test('distinguishes an accepted order from an order still waiting for staff', () => {
  assert.equal(onlineOrderBadge(order), 'Awaiting acceptance');
  assert.equal(onlineOrderBadge({ ...order, accepted_at }), 'Accepted');
});

test('ready ETA alone is not acceptance, including a future pickup', () => {
  const scheduled = { ...order, ready_at: '2026-12-12T10:00:00Z' };
  assert.equal(onlineOrderBadge(scheduled), 'Awaiting acceptance');
  assert.equal(onlineOrderBadge({ ...scheduled, accepted_at }), 'Accepted');
});

test('preserves preparation, ready and terminal states, and ignores counter orders', () => {
  for (const status of ['preparing', 'ready', 'completed', 'paid', 'cancelled', 'refunded', 'voided']) {
    assert.equal(onlineOrderBadge({ ...order, status, accepted_at }), null);
  }
  assert.equal(onlineOrderBadge({ ...order, status: null }), null);
  assert.equal(onlineOrderBadge({ ...order, order_source: 'pos', accepted_at }), null);
});
