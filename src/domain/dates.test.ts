import { describe, expect, it } from 'vitest'
import { dayLabel, monthKeyOf, shiftMonth, todayKey } from './dates'

describe('dates', () => {
  // 27 Nov 2026, 00:30 local time: UTC would still say 26 Nov in India.
  const now = new Date(2026, 10, 27, 0, 30)

  it('uses the local date, not UTC', () => {
    expect(todayKey(now)).toBe('2026-11-27')
  })
  it('labels today and yesterday', () => {
    expect(dayLabel('2026-11-27', now)).toBe('Today')
    expect(dayLabel('2026-11-26', now)).toBe('Yesterday')
  })
  it('shifts months across years', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(monthKeyOf('2026-11-27')).toBe('2026-11')
  })
})
