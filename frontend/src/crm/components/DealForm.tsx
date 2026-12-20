import { useMemo, useRef } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { DateField } from '@/components/DateField'
import { Field } from '@/components/Field'
import { RecordDialog } from '@/components/RecordDialog'
import { RecordPicker } from '@/components/RecordPicker'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OrganizationPicker } from '@/crm/components/OrganizationPicker'
import { changesTo } from '@/crm/logic/changes'
import { savedDealMessage } from '@/crm/logic/messages'
import { byName, nameOf } from '@/crm/logic/records'
import { dealSchema } from '@/crm/logic/schemas'
import { isOpen, STAGES, stageName, usualProbability } from '@/crm/logic/stages'
import { useCrm, useSave } from '@/crm/queries'
import type { Deal, Stage } from '@/crm/types'
import { addDays, useToday } from '@/lib/dates'
import { number } from '@/lib/format'

const DAYS_TO_CLOSE = 30

/** Adds a deal, at the given stage if there is one, or edits the deal it's given. */
export function DealForm({
  deal,
  stage: firstStage = 'new',
  onClose,
}: {
  deal?: Deal
  stage?: Stage
  onClose: () => void
}) {
  const { contacts, contactById, organizationById } = useCrm()
  const save = useSave('deals')
  const today = useToday()
  const usualCloseDate = (stage: Stage) => (isOpen(stage) ? addDays(today, DAYS_TO_CLOSE) : today)
  const dateSetByHand = useRef(false)

  const form = useForm({
    resolver: zodResolver(dealSchema(deal)),
    defaultValues: {
      name: deal?.name ?? '',
      organization_id: deal?.organization_id ?? null,
      contact_id: deal?.contact_id ?? null,
      stage: deal?.stage ?? firstStage,
      probability: String(deal?.probability ?? usualProbability(firstStage)),
      value: deal ? number(deal.value) : '',
      close_date: deal?.close_date ?? usualCloseDate(firstStage),
    },
  })
  const { register, control, setValue, getValues, formState } = form
  const { errors, isSubmitted } = formState
  const organizationId = useWatch({ control, name: 'organization_id' })
  const stage = useWatch({ control, name: 'stage' })
  /** A saved deal that's being won or lost here. Its close date will be today, whatever the field says. */
  const closing = deal !== undefined && stage !== deal.stage && !isOpen(stage)

  const colleagues = useMemo(
    () =>
      contacts
        .filter((contact) => contact.organization_id !== null && contact.organization_id === organizationId)
        .map(({ id, name, job_title }) => ({ id, name, detail: job_title }))
        .sort(byName),
    [contacts, organizationId],
  )

  function changeOrganization(id: number) {
    setValue('organization_id', id, { shouldValidate: isSubmitted })
    const contactId = getValues('contact_id')
    const worksThere = contactId !== null && contactById.get(contactId)?.organization_id === id
    if (worksThere) return
    // Back at the deal's own organization, its own main contact is fine, even if they work elsewhere now.
    setValue('contact_id', id === deal?.organization_id ? deal.contact_id : null, { shouldValidate: isSubmitted })
  }

  function changeStage(next: Stage) {
    setValue('stage', next)
    const probability = next === deal?.stage ? deal.probability : usualProbability(next)
    setValue('probability', String(probability), { shouldValidate: isSubmitted })
    if (!deal && !dateSetByHand.current) setValue('close_date', usualCloseDate(next))
  }

  return (
    <RecordDialog
      title={deal ? 'Edit deal' : 'New deal'}
      form={form}
      onClose={onClose}
      onSave={async (typed) => {
        let values: Partial<typeof typed> = typed
        if (deal) {
          values = changesTo(deal, typed)
          // Without it, the backend would give the new stage its usual probability.
          if (typed.stage !== deal.stage) values.probability = typed.probability
          if (closing) delete values.close_date
        }
        const saved = await save.mutateAsync({ id: deal?.id, values })
        toast.success(savedDealMessage(saved, deal?.stage))
      }}
    >
      <Field label="Name" error={errors.name?.message} className="col-span-2">
        {(props) => <Input {...props} {...register('name')} autoComplete="off" />}
      </Field>
      <Field label="Organization" error={errors.organization_id?.message}>
        {(props) => (
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <OrganizationPicker
                {...props}
                ref={field.ref}
                value={field.value}
                onChange={changeOrganization}
                placeholder={deal?.organization_id === null ? 'None' : 'Choose an organization'}
              />
            )}
          />
        )}
      </Field>
      <Field
        label="Main contact"
        error={errors.contact_id?.message}
        hint={organizationId === null ? 'Choose an organization first.' : undefined}
      >
        {(props) => (
          <Controller
            control={control}
            name="contact_id"
            render={({ field }) => (
              <RecordPicker
                {...props}
                ref={field.ref}
                value={field.value}
                selectedName={nameOf(contactById, field.value)}
                onChange={field.onChange}
                options={colleagues}
                disabled={organizationId === null}
                placeholder={deal?.contact_id === null ? 'None' : 'Choose a main contact'}
                searchLabel="Search contacts"
                emptyMessage={`There are no contacts at ${nameOf(organizationById, organizationId)} yet. Add one on the Contacts page first.`}
              />
            )}
          />
        )}
      </Field>
      <Field label="Stage" error={errors.stage?.message}>
        {(props) => (
          <Controller
            control={control}
            name="stage"
            render={({ field }) => (
              <Select value={field.value} onValueChange={changeStage}>
                <SelectTrigger {...props} ref={field.ref}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAGES.map(({ key, name }) => (
                    <SelectItem key={key} value={key}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
      <Field
        label="Probability (%)"
        error={errors.probability?.message}
        hint={isOpen(stage) ? undefined : `${stageName(stage)} deals are always ${usualProbability(stage)}%.`}
      >
        {(props) => (
          <Input
            {...props}
            {...register('probability')}
            disabled={!isOpen(stage)}
            inputMode="numeric"
            autoComplete="off"
          />
        )}
      </Field>
      <Field label="Value (US dollars)" error={errors.value?.message}>
        {(props) => (
          <div className="relative">
            <span className="pointer-events-none absolute top-2.5 left-3 text-ink-muted">$</span>
            <Input
              {...props}
              {...register('value', {
                onBlur: () => {
                  const digits = getValues('value').replace(/[$,\s]/g, '')
                  if (/^\d+$/.test(digits)) setValue('value', number(Number(digits)))
                },
              })}
              inputMode="numeric"
              autoComplete="off"
              className="pl-6"
            />
          </div>
        )}
      </Field>
      <Field
        label="Close date"
        error={errors.close_date?.message}
        hint={closing ? `It becomes today when a deal is ${stage}.` : undefined}
      >
        {(props) => (
          <Controller
            control={control}
            name="close_date"
            render={({ field }) => (
              <DateField
                {...props}
                ref={field.ref}
                value={closing ? today : field.value}
                disabled={closing}
                onChange={(day) => {
                  dateSetByHand.current = true
                  field.onChange(day)
                }}
              />
            )}
          />
        )}
      </Field>
    </RecordDialog>
  )
}
