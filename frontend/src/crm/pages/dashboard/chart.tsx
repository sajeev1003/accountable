/** What the two charts share: their size, their axes, the box with a month's figures, and a table for screen readers. */
import type { ReactElement, ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'
import { formatMonth } from '@/lib/dates'

/** Fills the space left in its panel, and has a size from the start. */
export function ChartArea({ minHeight, children }: { minHeight: number; children: ReactElement }) {
  return (
    <div className="relative flex-1" style={{ minHeight }}>
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 400, height: minHeight }}>
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export const axisText = {
  fill: 'var(--color-ink-muted)',
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
}

/** A month under a chart. The last one is this month, so it's darker. */
export function MonthTick({
  x,
  y,
  payload,
  last,
}: {
  x?: number
  y?: number
  payload?: { value: string }
  last: string
}) {
  if (!payload) return null
  const now = payload.value === last
  return (
    <text
      {...axisText}
      x={x}
      y={y}
      dy={12}
      textAnchor="middle"
      fill={now ? 'var(--color-ink)' : axisText.fill}
      fontWeight={now ? 600 : 400}
    >
      {formatMonth(payload.value)}
    </text>
  )
}

/** The box beside the pointer, with the month's figures. */
export function ChartTip({ month, children }: { month: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 rounded-control bg-panel px-3 py-2 text-[13px] shadow-popover">
      <p className="text-ink-muted">{formatMonth(month, 'full')}</p>
      {children}
    </div>
  )
}

/** A chart's figures as a table, for people who can't see the chart. */
export function ChartTable({ caption, headings, rows }: { caption: string; headings: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headings.map((heading) => (
            <th key={heading} scope="col">
              {heading}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([first, ...others]) => (
          <tr key={first}>
            <th scope="row">{first}</th>
            {others.map((text, i) => (
              <td key={i}>{text}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
