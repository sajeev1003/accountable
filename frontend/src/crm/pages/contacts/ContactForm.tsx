import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { RecordDialog } from '@/components/RecordDialog'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { STATUS_CHOICES } from '@/crm/components/badges'
import { OrganizationPicker } from '@/crm/components/OrganizationPicker'
import { changesTo } from '@/crm/logic/changes'
import { contactSchema } from '@/crm/logic/schemas'
import { useSave } from '@/crm/queries'
import type { Contact } from '@/crm/types'

/** Adds a contact, or edits the one it's given. */
export function ContactForm({ contact, onClose }: { contact?: Contact; onClose: () => void }) {
  const save = useSave('contacts')
  const form = useForm({
    resolver: zodResolver(contactSchema(contact)),
    defaultValues: {
      name: contact?.name ?? '',
      organization_id: contact?.organization_id ?? null,
      job_title: contact?.job_title ?? '',
      email: contact?.email ?? '',
      phone: contact?.phone ?? '',
      status: contact?.status ?? 'lead',
    },
  })
  const { register, control, formState } = form
  const { errors } = formState

  return (
    <RecordDialog
      title={contact ? 'Edit contact' : 'New contact'}
      form={form}
      onClose={onClose}
      onSave={async (values) => {
        const saved = await save.mutateAsync({ id: contact?.id, values: contact ? changesTo(contact, values) : values })
        toast.success(`${saved.name} ${contact ? 'saved' : 'added'}.`)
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
                onChange={field.onChange}
                placeholder={contact?.organization_id === null ? 'None' : 'Choose an organization'}
              />
            )}
          />
        )}
      </Field>
      <Field label="Job title" optional error={errors.job_title?.message}>
        {(props) => <Input {...props} {...register('job_title')} autoComplete="off" />}
      </Field>
      <Field label="Email" optional error={errors.email?.message}>
        {(props) => <Input {...props} {...register('email')} type="email" autoComplete="off" />}
      </Field>
      <Field label="Phone" optional error={errors.phone?.message}>
        {(props) => <Input {...props} {...register('phone')} type="tel" autoComplete="off" />}
      </Field>
      <Field label="Status" error={errors.status?.message}>
        {(props) => (
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger {...props} ref={field.ref}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_CHOICES.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
    </RecordDialog>
  )
}
