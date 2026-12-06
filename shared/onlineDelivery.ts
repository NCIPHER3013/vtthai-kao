// Temporary Vermont Thai storefront pause. Enable after direct delivery resumes.
export const DELIVERY_ENABLED: boolean = false;

export function checkOnlineDelivery(orderType: string) {
  if (orderType === 'delivery' && !DELIVERY_ENABLED) throw new Error('DELIVERY_DISABLED');
}
