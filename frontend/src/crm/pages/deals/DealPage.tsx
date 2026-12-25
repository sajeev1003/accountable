import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Fact, Facts } from '@/components/Facts'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { RecordActions, RecordPage, useRecordDialog } from '@/components/RecordActions'
import { CloseDate } from '@/crm/components/CloseDate'
import { DealForm } from '@/crm/components/DealForm'
import { LogActivity } from '@/crm/components/LogActivity'
import { Timeline } from '@/crm/components/Timeline'
import { expectedRevenue } from '@/crm/logic/metrics'
import { nameOf } from '@/crm/logic/records'
import { dealTimeline } from '@/crm/logic/timelines'
import { DeleteDeal } from '@/crm/pages/deals/DeleteDeal'
import { StageBar } from '@/crm/pages/deals/StageBar'
import { useCrm } from '@/crm/queries'
import { money } from '@/lib/format'

const linkClasses = 'min-w-0 text-info-text hover:underline'

export function DealPage({ notFound }: { notFound: ReactNode }) {
  const crm = useCrm()
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const deal = crm.dealById.get(id)
  const dialog = useRecordDialog(deal)
  const timeline = useMemo(() => dealTimeline(crm, id), [crm, id])

  const dialogs =
    dialog.shown &&
    (dialog.shown.action === 'edit' ? (
      <DealForm deal={dialog.shown.record} onClose={dialog.close} />
    ) : (
      <DeleteDeal deal={dialog.shown.record} onDeleted={() => navigate('/deals')} onClose={dialog.close} />
    ))
  if (!deal) return <RecordPage dialogs={dialogs}>{notFound}</RecordPage>
  const organization = nameOf(crm.organizationById, deal.organization_id)
  const contact = nameOf(crm.contactById, deal.contact_id)
  return (
    <RecordPage dialogs={dialogs}>
      <PageHeader title={deal.name}>
        <RecordActions onAction={dialog.open} />
      </PageHeader>

      <div className="mb-5 grid gap-5 rounded-panel bg-panel px-6 py-5">
        <Facts>
          <Fact label="Value" figure>
            {money(deal.value)}
          </Fact>
          <Fact label="Probability" figure>
            {deal.probability}%
          </Fact>
          <Fact label="Expected revenue" figure>
            {money(expectedRevenue([deal]))}
          </Fact>
          <Fact label="Close date">
            <CloseDate deal={deal} />
          </Fact>
          <Fact label="Organization">
            {organization ? (
              <Link to={`/organizations/${deal.organization_id}`} className={linkClasses}>
                {organization}
              </Link>
            ) : (
              <None />
            )}
          </Fact>
          <Fact label="Main contact">
            {contact ? (
              <Link to={`/contacts/${deal.contact_id}`} className={linkClasses}>
                {contact}
              </Link>
            ) : (
              <None />
            )}
          </Fact>
        </Facts>
        <StageBar deal={deal} />
      </div>

      <div className="grid gap-5">
        <Panel title="Log activity">
          <LogActivity key={id} on={{ deal_id: id }} />
        </Panel>
        <Panel title="Timeline">
          <Timeline
            entries={timeline}
            of={{ kind: 'deal', id }}
            emptyMessage="Nothing has happened on this deal yet. Log a note, call or email."
          />
        </Panel>
      </div>
    </RecordPage>
  )
}
