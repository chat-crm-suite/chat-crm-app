/**
 * Date/time helpers that keep the internal instant in UTC and render in the
 * company's timezone. The company timezone comes from `useCompanyTimezone()`;
 * pass the browser timezone as a fallback.
 */

export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  } catch {
    return 'UTC'
  }
}

export function safeTimeZone(timeZone: string | null | undefined): string {
  const candidate = timeZone || browserTimeZone()
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate })
    return candidate
  } catch {
    return 'UTC'
  }
}

/** Wall-clock parts of an instant in `timeZone` (DST-aware). */
export function zonedParts(
  instant: Date | string | number,
  timeZone: string,
): {
  year: number
  month: number
  day: number
  hour: number
  minute: number
} {
  const date = instant instanceof Date ? instant : new Date(instant)
  const tz = safeTimeZone(timeZone)
  const parts: Record<string, string> = {}
  for (const part of new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(date)) {
    parts[part.type] = part.value
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  }
}

function offsetMs(instant: number, timeZone: string): number {
  const parts = zonedParts(instant, timeZone)
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
  )
  return asUtc - (instant - (instant % 1000))
}

/** Instant of a wall-clock time in `timeZone` (DST-aware). */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute)
  const first = guess - offsetMs(guess, timeZone)
  const second = guess - offsetMs(first, timeZone)
  return Math.min(first, second)
}

export function zonedDateKey(instant: Date | number, timeZone: string): string {
  const tz = safeTimeZone(timeZone)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function formatInZone(
  value: Date | string | number,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = {},
  locale = 'es',
): string {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(locale, {
    timeZone: safeTimeZone(timeZone),
    ...options,
  }).format(date)
}

export function formatTime(
  value: Date | string | number,
  timeZone: string,
): string {
  return formatInZone(value, timeZone, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
}

export function formatDateTime(
  value: Date | string | number,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = {},
): string {
  return formatInZone(value, timeZone, {
    dateStyle: 'short',
    timeStyle: 'short',
    ...options,
  })
}

/** `YYYY-MM-DDTHH:mm` of `value` on the `timeZone` clock (for datetime-local). */
export function toZonedInputValue(
  value: Date | string | number,
  timeZone: string,
): string {
  const { year, month, day, hour, minute } = zonedParts(value, timeZone)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}`
}

/** Inverse of `toZonedInputValue`: wall-clock in `timeZone` → instant. */
export function fromZonedInputValue(
  value: string,
  timeZone: string,
): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/)
  if (!match) return null
  const [, y, m, d, h, min] = match
  return new Date(
    zonedTimeToUtc(
      Number(y),
      Number(m),
      Number(d),
      Number(h),
      Number(min),
      timeZone,
    ),
  )
}
