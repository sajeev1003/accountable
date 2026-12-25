import { useMemo, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Fact, Facts } from '@/components/Facts'
import { None } from '@/components/None'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { RecordActions, RecordPage, useRecordDialog } from '@/components/RecordActions'
import { StatusBadge } from '@/crm/components/badges'
import { DealList } from '@/crm/components/DealList'
import { LogActivity } from '@/crm/components/LogActivity'
import { Timeline } from '@/crm/components/Timeline'
import { nameOf } from '@/crm/logic/records'
import { contactTimeline } from '@/crm/logic/timelines'
import { ContactForm } from '@/crm/pages/contacts/ContactForm'
import { DeleteContact } from '@/crm/pages/contacts/DeleteContact'
import { useCrm } from '@/crm/queries'

const linkClasses = 'min-w-0 text-info-text hover:underline'

export function ContactPage({ notFound }: { notFound: ReactNode }) {
  const crm = useCrm()
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const contact = crm.contactById.get(id)
  const dialog = useRecordDialog(contact)

  const deals = useMemo(() => crm.deals.filter((deal) => deal.contact_id === id), [crm, id])
  const timeline = useMemo(() => contactTimeline(crm, id), [crm, id])

  const dialogs =
    dialog.shown &&
    (dialog.shown.action === 'edit' ? (
      <ContactForm contact={dialog.shown.record} onClose={dialog.close} />
    ) : (
      <DeleteContact contact={dialog.shown.record} onDeleted={() => navigate('/contacts')} onClose={dialog.close} />
    ))
  if (!contact) return <RecordPage dialogs={dialogs}>{notFound}</RecordPage>
  const organization = nameOf(crm.organizationById, contact.organization_id)
  return (
    <RecordPage dialogs={dialogs}>
      <PageHeader title={contact.name} badge={<StatusBadge status={contact.status} />}>
        <RecordActions onAction={dialog.open} />
      </PageHeader>

      <div className="mb-5 rounded-panel bg-panel px-6 py-5">
        <Facts>
          <Fact label="Job title">{contact.job_title ?? <None />}</Fact>
          <Fact label="Organization">
            {organization ? (
              <Link to={`/organizations/${contact.organization_id}`} className={linkClasses}>
                {organization}
              </Link>
            ) : (
              <None />
            )}
          </Fact>
          <Fact label="Email">
            {contact.email ? (
              <a href={`mailto:${contact.email}`} className={linkClasses}>
                {contact.email}
              </a>
            ) : (
              <None />
            )}
          </Fact>
          <Fact label="Phone">
            {contact.phone ? (
              <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className={linkClasses}>
                {contact.phone}
              </a>
            ) : (
              <None />
            )}
          </Fact>
        </Facts>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] items-start gap-5">
        <div className="grid gap-5">
          <Panel title="Log activity">
            <LogActivity key={id} on={{ contact_id: id }} />
          </Panel>
          <Panel title="Timeline">
            <Timeline
              entries={timeline}
              of={{ kind: 'contact', id }}
              emptyMessage="Nothing has happened with them yet. Log a note, call or email above."
            />
          </Panel>
        </div>
        <Panel title="Deals">
          <DealList deals={deals} emptyMessage="They aren't the main contact for any deals yet." />
        </Panel>
      </div>
    </RecordPage>
  )
}
