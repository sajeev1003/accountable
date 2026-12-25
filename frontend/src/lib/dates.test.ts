import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import {
  addDays,
  dayOf,
  daysBetween,
  formatAgo,
  formatDay,
  formatMoment,
  formatMonth,
  formatShortDay,
  fromDayAndTime,
  last12Months,
  monthOf,
  readDay,
  toDay,
  toDayAndTime,
} from './dates'

const usualZone = process.env.TZ

// West of UTC, UTC itself, and east of it by a half hour.
describe.each([
  { zone: 'America/Los_Angeles', offset: 8 * 60 },
  { zone: 'UTC', offset: 0 },
  { zone: 'Asia/Kolkata', offset: -(5 * 60 + 30) },
])('in $zone', ({ zone, offset }) => {
  beforeAll(() => {
    process.env.TZ = zone
  })
  afterAll(() => {
    if (usualZone === undefined) delete process.env.TZ
    else process.env.TZ = usualZone
  })

  test('the time zone is really set', () => {
    expect(new Date(2026, 11, 1).getTimezoneOffset()).toBe(offset)
  })

  test('a day is read as that day, not the one before', () => {
    const date = readDay('2026-12-01')
    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 11, 1, 0])
    expect(toDay(date)).toBe('2026-12-01')
    expect(formatDay('2026-12-01')).toBe('Dec 1, 2026')
    expect(formatDay('2026-03-12')).toBe('Mar 12, 2026')
    expect(formatShortDay('2026-01-31')).toBe('Jan 31')
  })

  test('a day belongs to its own month', () => {
    expect(monthOf('2026-12-01')).toBe('2026-12')
    expect(formatMonth('2026-12')).toBe('Dec')
    expect(formatMonth('2026-01', 'full')).toBe('January 2026')
  })

  test('the last 12 months run across a year end, from any day of the month', () => {
    const months = [
      '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09',
      '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03',
    ] // prettier-ignore
    expect(last12Months('2026-03-01')).toEqual(months)
    expect(last12Months('2026-03-31')).toEqual(months)
    expect(last12Months('2026-12-31')[0]).toBe('2026-01')
  })

  test('days are counted between dates, across a year end and a clock change', () => {
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3)
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2)
    expect(addDays('2026-12-20', 30)).toBe('2027-01-19')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
  })

  test('a day and a time become a moment, and come back the same', () => {
    const moment = fromDayAndTime('2026-12-01', '09:30')
    expect(new Date(moment).getTime()).toBe(Date.UTC(2026, 11, 1, 9, 30) + offset * 60_000)
    expect(toDayAndTime(moment)).toEqual({ day: '2026-12-01', time: '09:30' })
    expect(formatMoment(moment)).toBe('Dec 1, 2026, 9:30 AM')
    expect(dayOf(fromDayAndTime('2026-12-31', '23:59'))).toBe('2026-12-31')
  })

  test('how long ago follows the local calendar', () => {
    const now = new Date(2026, 11, 18, 15, 0)
    const at = (day: string, time: string) => formatAgo(fromDayAndTime(day, time), now)
    expect(at('2026-12-18', '15:00')).toBe('Just now')
    expect(at('2026-12-18', '14:59')).toBe('1 minute ago')
    expect(at('2026-12-18', '14:15')).toBe('45 minutes ago')
    expect(at('2026-12-18', '14:00')).toBe('1 hour ago')
    expect(at('2026-12-18', '00:30')).toBe('14 hours ago')
    expect(at('2026-12-17', '23:30')).toBe('Yesterday')
    expect(at('2026-12-17', '08:00')).toBe('Yesterday')
    expect(at('2026-12-16', '20:00')).toBe('2 days ago')
    expect(at('2026-11-18', '20:00')).toBe('30 days ago')
    expect(at('2026-11-10', '09:00')).toBe('1 month ago')
    expect(at('2026-06-10', '09:00')).toBe('6 months ago')
    expect(at('2025-06-10', '09:00')).toBe('1 year ago')
    expect(at('1026-06-10', '09:00')).toBe('1,000 years ago')
    expect(at('2026-12-20', '09:00')).toBe('Dec 20, 2026')
  })

  test('just after midnight, an hour ago is not called yesterday', () => {
    const now = new Date(2026, 11, 18, 0, 30)
    expect(formatAgo(fromDayAndTime('2026-12-17', '23:00'), now)).toBe('1 hour ago')
  })
})
