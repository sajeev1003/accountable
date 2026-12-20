import { Figure, Figures } from '@/components/Figures'
import { usePageTitle } from '@/components/PageHeader'
import { isOverdue, type FollowUp } from '@/crm/logic/followUps'
import { followUpLine, greeting } from '@/crm/logic/messages'
import { expectedRevenue, openDeals, total, winRate, type MonthResult } from '@/crm/logic/metrics'
import { useCrm } from '@/crm/queries'
import { formatWeekday, toDay, useNow } from '@/lib/dates'
import { count, money, percent } from '@/lib/format'

/** The date, the greeting, what's due, and the four main figures. */
export function DashboardHeader({ followUps, months }: { followUps: FollowUp[]; months: MonthResult[] }) {
  usePageTitle('Dashboard')
  const crm = useCrm()
  const now = useNow()
  const dueToday = followUps.filter(({ daysLate }) => daysLate === 0)
  const line = followUpLine(followUps.filter(isOverdue).length, dueToday.length)
  const open = openDeals(crm.deals)
  const thisMonth = months.at(-1)!.won
  const rate = winRate(months)
  return (
    <header className="mb-[18px] flex items-end justify-between gap-8">
      <div>
        <p className="mb-1 font-medium text-ink-muted">{formatWeekday(toDay(now))}</p>
        <h1 className="font-serif text-[42px] leading-[1.05] tracking-[-0.01em] max-[1400px]:text-4xl">
          {greeting(now.getHours())}
        </h1>
        <p className="mt-2 text-[15px] text-ink-muted">
          {line.before}
          {line.overdue && <strong className="font-semibold text-ink">{line.overdue}</strong>}
          {line.after}
        </p>
      </div>
      <Figures>
        <Figure label={`Won this month, ${count(thisMonth.count, 'deal')}`}>{money(thisMonth.value)}</Figure>
        <Figure label={`Open pipeline, ${count(open.length, 'deal')}`}>{money(total(open).value)}</Figure>
        <Figure label="Expected revenue">{money(expectedRevenue(open))}</Figure>
        <Figure label="Win rate, 12 months">{rate === undefined ? 'None' : percent(rate)}</Figure>
      </Figures>
    </header>
  )
}
