import { Badge, type Tint } from '@/components/ui/badge'
import { stageTints } from '@/crm/components/stageColors'
import { stageName } from '@/crm/logic/stages'
import type { Stage, Status } from '@/crm/types'

const statuses: Record<Status, { name: string; tint: Tint }> = {
  lead: { name: 'Lead', tint: 'tertiary' },
  qualified: { name: 'Qualified', tint: 'secondary' },
  customer: { name: 'Customer', tint: 'primary' },
}

export function statusName(status: Status): string {
  return statuses[status].name
}

export const STATUS_CHOICES = (Object.keys(statuses) as Status[]).map((value) => ({ value, label: statusName(value) }))

export function StageBadge({ stage }: { stage: Stage }) {
  return <Badge tint={stageTints[stage]}>{stageName(stage)}</Badge>
}

export function StatusBadge({ status }: { status: Status }) {
  return <Badge tint={statuses[status].tint}>{statusName(status)}</Badge>
}

export function LateBadge() {
  return <Badge tint="alert">Late</Badge>
}
