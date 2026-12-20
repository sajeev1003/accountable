import { useMemo } from 'react'
import { followUps } from '@/crm/logic/followUps'
import { monthlyResults } from '@/crm/logic/metrics'
import { DashboardHeader } from '@/crm/pages/dashboard/DashboardHeader'
import { FlowBand } from '@/crm/pages/dashboard/FlowBand'
import { FollowUps } from '@/crm/pages/dashboard/FollowUps'
import { OpenPipeline } from '@/crm/pages/dashboard/OpenPipeline'
import { RecentActivity } from '@/crm/pages/dashboard/RecentActivity'
import { RevenueWon } from '@/crm/pages/dashboard/RevenueWon'
import { WonAndLost } from '@/crm/pages/dashboard/WonAndLost'
import { useCrm } from '@/crm/queries'
import { useToday } from '@/lib/dates'

/** How sales are going, and what to do next. */
export function DashboardPage() {
  const crm = useCrm()
  const today = useToday()
  const due = useMemo(() => followUps(crm, today), [crm, today])
  const months = useMemo(() => monthlyResults(crm.deals, today), [crm.deals, today])
  return (
    <>
      <DashboardHeader followUps={due} months={months} />
      <FlowBand />
      <div className="mt-4 mb-5 grid grid-cols-[1.3fr_1fr] gap-5">
        <RevenueWon months={months} />
        <FollowUps followUps={due} />
      </div>
      <div className="grid grid-cols-[1fr_0.9fr_1.1fr] gap-5">
        <WonAndLost months={months} />
        <OpenPipeline />
        <RecentActivity />
      </div>
    </>
  )
}
