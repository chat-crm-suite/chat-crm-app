import { describe, expect, it } from 'vitest'
import {
  browserTimeZone,
  formatInZone,
  fromZonedInputValue,
  safeTimeZone,
  toZonedInputValue,
  zonedDateKey,
  zonedTimeToUtc,
} from './datetime'

describe('datetime', () => {
  it('falls back to UTC for unknown zones', () => {
    expect(safeTimeZone('Nope/Zone')).toBe('UTC')
  })

  it('formats an instant in the company timezone', () => {
    // 2026-10-07 02:00 UTC = 2026-10-06 21:00 Lima
    const instant = Date.parse('2026-10-07T02:00:00Z')
    expect(formatInZone(instant, 'America/Lima', {
      dateStyle: 'short',
      timeStyle: 'short',
    })).not.toBe(formatInZone(instant, 'UTC', {
      dateStyle: 'short',
      timeStyle: 'short',
    }))
  })

  it('zonedDateKey uses the company calendar day', () => {
    const instant = Date.parse('2026-10-07T02:00:00Z')
    expect(zonedDateKey(instant, 'UTC')).toBe('2026-10-07')
    expect(zonedDateKey(instant, 'America/Lima')).toBe('2026-10-06')
  })

  it('round-trips datetime-local through the company timezone', () => {
    const instant = Date.parse('2026-10-07T14:30:00Z')
    const value = toZonedInputValue(instant, 'America/Lima')
    expect(fromZonedInputValue(value, 'America/Lima')?.getTime()).toBe(
      zonedTimeToUtc(2026, 10, 7, 9, 30, 'America/Lima')
    )
  })

  it('browserTimeZone returns a string', () => {
    expect(typeof browserTimeZone()).toBe('string')
  })
})
