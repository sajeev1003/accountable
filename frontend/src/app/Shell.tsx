import { Building2Icon, CheckIcon, CircleDollarSignIcon, LayoutDashboardIcon, SquareKanbanIcon, UsersIcon } from 'lucide-react'
import { NavLink, Outlet, ScrollRestoration } from 'react-router'
import { cn } from '@/lib/utils'

const sections = [
  { to: '/', name: 'Dashboard', Icon: LayoutDashboardIcon },
  { to: '/organizations', name: 'Organizations', Icon: Building2Icon },
  { to: '/contacts', name: 'Contacts', Icon: UsersIcon },
  { to: '/deals', name: 'Deals', Icon: CircleDollarSignIcon },
  { to: '/pipeline', name: 'Pipeline', Icon: SquareKanbanIcon },
]

function Rail() {
  return (
    <aside className="sticky top-0 flex h-screen flex-col items-center bg-ink px-2 py-[18px]">
      <span
        role="img"
        aria-label="Accountable"
        className="mb-6 grid size-9 place-items-center rounded-[11px] bg-primary text-ink"
      >
        <CheckIcon className="size-5" strokeWidth={3} />
      </span>
      <nav aria-label="Sections" className="grid gap-1.5">
        {sections.map(({ to, name, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cn(
                'group grid w-[68px] justify-items-center gap-1 rounded-card pt-2 pb-1.5 text-[11px] font-medium text-muted focus-visible:outline-on-dark',
                isActive && 'font-semibold text-on-dark',
              )
            }
          >
            <span className="grid h-[30px] w-10 place-items-center rounded-control group-hover:bg-on-dark/10 group-aria-[current=page]:bg-primary group-aria-[current=page]:text-ink">
              <Icon className="size-5" strokeWidth={1.75} />
            </span>
            {name}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

/** The navigation rail, with the current screen beside it. */
export function Shell() {
  return (
    <div className="grid min-h-screen grid-cols-[84px_minmax(0,1fr)]">
      <Rail />
      <main className="min-w-0 px-8 pt-6 pb-10">
        <Outlet />
      </main>
      <ScrollRestoration />
    </div>
  )
}
