import { Area, AreaChart, CartesianGrid, ReferenceDot, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import type { MonthResult } from '@/crm/logic/metrics'
import { axisText, ChartArea, ChartTable, ChartTip, MonthTick } from '@/crm/pages/dashboard/chart'
import { formatMonth } from '@/lib/dates'
import { count, money, moneyShort, number } from '@/lib/format'

/** The value won in each of the last 12 months, as a line. */
export function RevenueWon({ months }: { months: MonthResult[] }) {
  const sum = months.reduce((value, month) => value + month.won.value, 0)
  const last = months.at(-1)!
  return (
    <Panel
      title="Revenue won"
      note="Last 12 months"
      corner={<p className="font-mono text-xl leading-tight font-semibold tracking-[-0.02em]">{money(sum)}</p>}
      className="flex flex-col"
    >
      {sum === 0 ? (
        <EmptyState message="Nothing won in the last 12 months. Won deals show here by the month they closed." />
      ) : (
        <>
          <ChartArea minHeight={250}>
            <AreaChart data={months} margin={{ top: 10, right: 8, bottom: 4, left: 0 }} title="Revenue won by month">
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis
                dataKey="month"
                interval={0}
                axisLine={false}
                tickLine={false}
                padding={{ left: 12, right: 12 }}
                tick={<MonthTick last={last.month} />}
              />
              <YAxis axisLine={false} tickLine={false} width={52} tick={axisText} tickFormatter={moneyShort} tickCount={4} />
              <Tooltip
                cursor={{ stroke: 'var(--color-muted)' }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const month = payload?.[0]?.payload as MonthResult | undefined
                  return active && month ? (
                    <ChartTip month={month.month}>
                      <p>
                        <span className="font-mono text-sm font-semibold">{money(month.won.value)}</span>{' '}
                        <span className="text-ink-muted">from {count(month.won.count, 'deal')}</span>
                      </p>
                    </ChartTip>
                  ) : null
                }}
              />
              <Area
                dataKey="won.value"
                type="monotone"
                stroke="var(--color-primary)"
                strokeWidth={2.5}
                fill="url(#revenue-fill)"
                activeDot={{ r: 5, fill: 'var(--color-primary)', stroke: 'var(--color-panel)', strokeWidth: 2 }}
                isAnimationActive={false}
              />
              <ReferenceDot
                x={last.month}
                y={last.won.value}
                r={5}
                fill="var(--color-primary)"
                stroke="var(--color-panel)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartArea>
          <ChartTable
            caption="Revenue won by month"
            headings={['Month', 'Won', 'Deals']}
            rows={months.map(({ month, won }) => [formatMonth(month, 'full'), money(won.value), number(won.count)])}
          />
        </>
      )}
    </Panel>
  )
}
