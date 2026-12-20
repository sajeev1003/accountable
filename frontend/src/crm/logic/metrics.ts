import type { Deal } from '@/crm/types'
import { last12Months, monthOf } from '@/lib/dates'
import { isOpen } from './stages'

export type Total = { value: number; count: number }

/** The value of some deals, and how many there are. */
export function total(deals: Deal[]): Total {
  return { value: deals.reduce((sum, deal) => sum + deal.value, 0), count: deals.length }
}

/** Each deal's value times its probability, added up exactly. `money` rounds it once, when it's shown. */
export function expectedRevenue(deals: Deal[]): number {
  return deals.reduce((sum, deal) => sum + deal.value * deal.probability, 0) / 100
}

export function openDeals(deals: Deal[]): Deal[] {
  return deals.filter((deal) => isOpen(deal.stage))
}

export function wonDeals(deals: Deal[]): Deal[] {
  return deals.filter((deal) => deal.stage === 'won')
}

export type MonthResult = { month: string; won: Total; lost: Total }

/**
 * The deals won and lost in each of the last 12 months, oldest month first. A deal counts in the month of its close
 * date, which is the day it was won or lost.
 */
export function monthlyResults(deals: Deal[], today: string): MonthResult[] {
  return last12Months(today).map((month) => {
    const closed = deals.filter((deal) => monthOf(deal.close_date) === month)
    return { month, won: total(wonDeals(closed)), lost: total(closed.filter((deal) => deal.stage === 'lost')) }
  })
}

/** The share of the last 12 months' closed deals that were won, or undefined if none were closed. */
export function winRate(results: MonthResult[]): number | undefined {
  const won = results.reduce((sum, month) => sum + month.won.count, 0)
  const lost = results.reduce((sum, month) => sum + month.lost.count, 0)
  return won + lost === 0 ? undefined : won / (won + lost)
}
