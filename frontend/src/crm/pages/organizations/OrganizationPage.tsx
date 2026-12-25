import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Fact, Facts } from '@/components/Facts'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { RecordActions, RecordPage, useRecordDialog } from '@/components/RecordActions'
import { StatusBadge } from '@/crm/components/badges'
import { DealList } from '@/crm/components/DealList'
import { Timeline } from '@/crm/components/Timeline'
import { WebsiteLink } from '@/crm/components/WebsiteLink'
import { openDeals, total, wonDeals } from '@/crm/logic/metrics'
import { byName } from '@/crm/logic/records'
import { organizationTimeline } from '@/crm/logic/timelines'
import { DeleteOrganization } from '@/crm/pages/organizations/DeleteOrganization'
import { OrganizationForm } from '@/crm/pages/organizations/OrganizationForm'
import { useCrm } from '@/crm/queries'
import { money, number } from '@/lib/format'

export function OrganizationPage({ notFound }: { notFound: ReactNode }) {
  const crm = useCrm()
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const organization = crm.organizationById.get(id)
  const dialog = useRecordDialog(organization)

  const contacts = useMemo(() => crm.contacts.filter((contact) => contact.organization_id === id).sort(byName), [crm, id])
  const deals = useMemo(() => crm.deals.filter((deal) => deal.organization_id === id), [crm, id])
  const timeline = useMemo(() => organizationTimeline(crm, id), [crm, id])

  const dialogs =
    dialog.shown &&
    (dialog.shown.action === 'edit' ? (
      <OrganizationForm organization={dialog.shown.record} onClose={dialog.close} />
    ) : (
      <DeleteOrganization
        organization={dialog.shown.record}
        onDeleted={() => navigate('/organizations')}
        onClose={dialog.close}
      />
    ))
  if (!organization) return <RecordPage dialogs={dialogs}>{notFound}</RecordPage>
  return (
    <RecordPage dialogs={dialogs}>
      <PageHeader title={organization.name}>
        <RecordActions onAction={dialog.open} />
      </PageHeader>

      <div className="mb-5 grid gap-4 rounded-panel bg-panel px-6 py-5">
        <Facts>
          <Fact label="Open pipeline" figure>
            {money(total(openDeals(deals)).value)}
          </Fact>
          <Fact label="Revenue won" figure>
            {money(total(wonDeals(deals)).value)}
          </Fact>
          <Fact label="Contacts" figure>
            {number(contacts.length)}
          </Fact>
          <Fact label="Industry">{organization.industry ?? <None />}</Fact>
          <Fact label="Website">
            {organization.website ? <WebsiteLink website={organization.website} /> : <None />}
          </Fact>
        </Facts>
        {organization.notes && (
          <Facts>
            <Fact label="Notes">
              <span className="max-w-[90ch] font-normal whitespace-pre-line">{organization.notes}</span>
            </Fact>
          </Facts>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-5">
        <Panel title="Timeline">
          <Timeline
            entries={timeline}
            of={{ kind: 'organization', id }}
            emptyMessage="Nothing has happened here yet. Log a note, call or email on one of its contacts or deals."
          />
        </Panel>
        <div className="grid gap-5">
          <Panel title="Contacts">
            {contacts.length === 0 && <p className="text-ink-muted">No contacts here yet.</p>}
            <ul className="grid">
              {contacts.map((contact) => (
                <li
                  key={contact.id}
                  className="flex items-center justify-between gap-3 border-t border-line py-2.5 first:border-t-0"
                >
                  <div className="min-w-0">
                    <Link to={`/contacts/${contact.id}`} className="font-semibold hover:underline">
                      {contact.name}
                    </Link>
                    <p className="truncate text-[13px] text-ink-muted">{contact.job_title ?? 'No job title'}</p>
                  </div>
                  <StatusBadge status={contact.status} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Deals">
            <DealList deals={deals} emptyMessage="No deals here yet." />
          </Panel>
        </div>
      </div>
    </RecordPage>
  )
}
