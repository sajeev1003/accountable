/**
 * All date reading and writing goes through here.
 *
 * A plain date is a "day": text such as "2026-12-01", with no time zone. JavaScript's own Date would read that
 * as midnight UTC, which is still November 30 in the US. Days compare correctly as text.
 * A moment is a date and time with its UTC mark, such as "2026-12-01T15:00:00Z", shown in local time.
 */
import { useEffect, useState } from 'react'
import { addDays as addDaysToDate, addMonths, differenceInCalendarDays, differenceInMonths, format, parseISO } from 'date-fns'
import { number } from './format'

export function readDay(day: string): Date {
  return parseISO(day)
}

export function toDay(date: Date): string {
  return format(date, 'yyyy-MM-dd')
}

export function addDays(day: string, amount: number): string {
  return toDay(addDaysToDate(readDay(day), amount))
}

/** How many days `to` is after `from`. */
export function daysBetween(from: string, to: string): number {
  return differenceInCalendarDays(readDay(to), readDay(from))
}

/** Such as "Mar 12, 2026". */
export function formatDay(day: string): string {
  return format(readDay(day), 'MMM d, yyyy')
}

/** Such as "Mar 12". */
export function formatShortDay(day: string): string {
  return format(readDay(day), 'MMM d')
}

/** Such as "Friday, December 18". */
export function formatWeekday(day: string): string {
  return format(readDay(day), 'EEEE, MMMM d')
}

/** A month is text such as "2026-12". */
export function monthOf(day: string): string {
  return day.slice(0, 7)
}

/** This month and the 11 before it, oldest first. */
export function last12Months(today: string): string[] {
  const thisMonth = readDay(`${monthOf(today)}-01`)
  return Array.from({ length: 12 }, (_, i) => format(addMonths(thisMonth, i - 11), 'yyyy-MM'))
}

/** Such as "Dec", or "December 2026" in full. */
export function formatMonth(month: string, length: 'short' | 'full' = 'short'): string {
  return format(readDay(`${month}-01`), length === 'short' ? 'MMM' : 'MMMM yyyy')
}

/** The day a moment falls on, on this computer. */
export function dayOf(moment: string): string {
  return toDay(parseISO(moment))
}

/** Such as "Mar 12, 2026, 3:05 PM". */
export function formatMoment(moment: string): string {
  return format(parseISO(moment), 'MMM d, yyyy, h:mm a')
}

/** Such as "3 hours ago", "Yesterday" or "2 months ago". A moment still to come is shown as its date. */
export function formatAgo(moment: string, now: Date): string {
  const then = parseISO(moment)
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000)
  const days = differenceInCalendarDays(now, then)
  if (minutes < -1) return formatDay(toDay(then))
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return ago(minutes, 'minute')
  if (days === 0 || minutes < 6 * 60) return ago(Math.floor(minutes / 60), 'hour')
  if (days === 1) return 'Yesterday'
  if (days < 31) return ago(days, 'day')
  const months = Math.max(1, differenceInMonths(now, then))
  return months < 12 ? ago(months, 'month') : ago(Math.floor(months / 12), 'year')
}

function ago(count: number, unit: string): string {
  return `${number(count)} ${unit}${count === 1 ? '' : 's'} ago`
}

/** Splits a moment into what a date field and a time field show. */
export function toDayAndTime(moment: string): { day: string; time: string } {
  const date = parseISO(moment)
  return { day: toDay(date), time: format(date, 'HH:mm') }
}

/** The moment for a day and a time on this computer. */
export function fromDayAndTime(day: string, time: string): string {
  return parseISO(`${day}T${time}`).toISOString()
}

/** The current time, kept up to date while the screen is open. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

/** Today, which changes at midnight if the screen is left open. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDay(new Date()))
  useEffect(() => {
    const timer = setInterval(() => setToday(toDay(new Date())), 60_000)
    return () => clearInterval(timer)
  }, [])
  return today
}
