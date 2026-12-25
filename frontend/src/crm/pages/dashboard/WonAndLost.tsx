import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { EmptyState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import type { MonthResult } from '@/crm/logic/metrics'
import { axisText, ChartArea, ChartTable, ChartTip, MonthTick } from '@/crm/pages/dashboard/chart'
import { formatMonth } from '@/lib/dates'
import { number } from '@/lib/format'
import { cn } from '@/lib/utils'

const series = [
  { key: 'won', name: 'Won', bar: 'var(--color-ink)', swatch: 'bg-ink' },
  { key: 'lost', name: 'Lost', bar: 'var(--color-alert)', swatch: 'bg-alert' },
] as const

function Swatch({ className }: { className: string }) {
  return <i aria-hidden="true" className={cn('inline-block size-2.5 rounded-[3px]', className)} />
}

/** How many deals were won and lost in each of the last 12 months, side by side. */
export function WonAndLost({ months }: { months: MonthResult[] }) {
  const closed = months.some(({ won, lost }) => won.count + lost.count > 0)
  const legend = (
    <ul className="flex gap-3.5 text-[13px] text-ink-muted">
      {series.map(({ key, name, swatch }) => (
        <li key={key} className="flex items-center gap-1.5">
          <Swatch className={swatch} />
          {name}
        </li>
      ))}
    </ul>
  )
  return (
    <Panel title="Deals won and lost" note="Last 12 months" corner={closed && legend} className="flex flex-col">
      {!closed ? (
        <EmptyState message="No deals closed in the last 12 months. Won and lost deals show here by the month they closed." />
      ) : (
        <>
          <ChartArea minHeight={232}>
            <BarChart
              data={months}
              margin={{ top: 10, right: 0, bottom: 4, left: 0 }}
              barGap={2}
              title="Deals won and lost by month"
            >
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis
                dataKey="month"
                interval={0}
                axisLine={false}
                tickLine={false}
                tick={<MonthTick last={months.at(-1)!.month} />}
              />
              <YAxis axisLine={false} tickLine={false} width={28} tick={axisText} tickFormatter={number} allowDecimals={false} />
              <Tooltip
                cursor={{ fill: 'var(--color-page)', stroke: 'none' }}
                isAnimationActive={false}
                content={({ active, payload }) => {
                  const month = payload?.[0]?.payload as MonthResult | undefined
                  return active && month ? (
                    <ChartTip month={month.month}>
                      {series.map(({ key, name, swatch }) => (
                        <p key={key} className="flex items-center gap-1.5">
                          <Swatch className={swatch} />
                          <span className="font-mono text-sm font-semibold">{number(month[key].count)}</span>
                          <span className="text-ink-muted">{name.toLowerCase()}</span>
                        </p>
                      ))}
                    </ChartTip>
                  ) : null
                }}
              />
              {series.map(({ key, bar }) => (
                <Bar
                  key={key}
                  dataKey={`${key}.count`}
                  fill={bar}
                  barSize={8}
                  radius={[2, 2, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ChartArea>
          <ChartTable
            caption="Deals won and lost by month"
            headings={['Month', 'Won', 'Lost']}
            rows={months.map(({ month, won, lost }) => [
              formatMonth(month, 'full'),
              number(won.count),
              number(lost.count),
            ])}
          />
        </>
      )}
    </Panel>
  )
}
