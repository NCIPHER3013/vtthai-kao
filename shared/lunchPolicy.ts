export const LUNCH_TIMEZONE = 'Australia/Melbourne'
export const LUNCH_START = 11 * 60
export const LUNCH_END = 15 * 60

const lunchClock = new Intl.DateTimeFormat('en-AU', {
  timeZone: LUNCH_TIMEZONE, hourCycle: 'h23', hour: 'numeric', minute: 'numeric',
})

export function isLunchProduct(product: { is_lunch_special?: boolean | null; category?: string | null }) {
  return product.is_lunch_special === true || /^lunch\b/i.test(product.category?.trim() ?? '')
}

export function isLunchTime(at: number) {
  if (!Number.isFinite(at)) return false
  const parts = lunchClock.formatToParts(new Date(at))
  const hour = parts.find((part) => part.type === 'hour')?.value
  const minute = parts.find((part) => part.type === 'minute')?.value
  const minutes = Number(hour) * 60 + Number(minute)
  return minutes >= LUNCH_START && minutes < LUNCH_END
}
