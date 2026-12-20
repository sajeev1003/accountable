import { useId, useMemo } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { RecordDialog } from '@/components/RecordDialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { changesTo } from '@/crm/logic/changes'
import { organizationSchema } from '@/crm/logic/schemas'
import { useCrm, useSave } from '@/crm/queries'
import type { Organization } from '@/crm/types'

/** Adds an organization, or edits the one it's given. */
export function OrganizationForm({ organization, onClose }: { organization?: Organization; onClose: () => void }) {
  const { organizations } = useCrm()
  const save = useSave('organizations')
  const industriesId = useId()

  const schema = useMemo(
    () => organizationSchema(organizations.filter((other) => other.id !== organization?.id)),
    [organizations, organization],
  )
  const industries = useMemo(
    () => [...new Set(organizations.flatMap(({ industry }) => industry ?? []))].sort((a, b) => a.localeCompare(b)),
    [organizations],
  )
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const { register, formState } = form
  const { errors } = formState

  return (
    <RecordDialog
      title={organization ? 'Edit organization' : 'New organization'}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        const saved = await save.mutateAsync({
          id: organization?.id,
          values: organization ? changesTo(organization, values) : values,
        })
        toast.success(`${saved.name} ${organization ? 'saved' : 'added'}.`)
      }}
    >
      <Field label="Name" error={errors.name?.message} className="col-span-2">
        {(control) => <Input {...control} {...register('name')} autoComplete="off" />}
      </Field>
      <Field label="Website" optional error={errors.website?.message}>
        {(control) => <Input {...control} {...register('website')} autoComplete="off" />}
      </Field>
      <Field label="Industry" optional error={errors.industry?.message}>
        {(control) => (
          <>
            <Input {...control} {...register('industry')} list={industriesId} autoComplete="off" />
            <datalist id={industriesId}>
              {industries.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Notes" optional error={errors.notes?.message} className="col-span-2">
        {(control) => <Textarea {...control} {...register('notes')} rows={4} />}
      </Field>
    </RecordDialog>
  )
}
