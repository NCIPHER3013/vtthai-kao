/** Acceptance is separate from prep, collection and payment. UI label only. */
export function onlineOrderBadge(
  order: { order_source?: string | null; status?: string | null; accepted_at?: string | null },
): 'Awaiting acceptance' | 'Accepted' | null {
  if (order.status?.toLowerCase() !== 'pending' ||
      !['online', 'website', 'webstore'].includes(order.order_source ?? '')) return null;

  return order.accepted_at ? 'Accepted' : 'Awaiting acceptance';
}
