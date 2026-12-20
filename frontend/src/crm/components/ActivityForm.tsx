import type { ReactNode } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, type UseFormReturn } from 'react-hook-form'
import { toast } from 'sonner'
import type { z } from 'zod'
import { DateField } from '@/components/DateField'
import { Field } from '@/components/Field'
import { RecordDialog } from '@/components/RecordDialog'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Textarea } from '@/components/ui/textarea'
import { activityName } from '@/crm/components/ActivityIcon'
import { changesTo } from '@/crm/logic/changes'
import { activitySchema } from '@/crm/logic/schemas'
import { useSave } from '@/crm/queries'
import type { Activity, LoggedType } from '@/crm/types'
import { fromDayAndTime, toDayAndTime } from '@/lib/dates'

export type ActivityFormState = UseFormReturn<
  z.input<typeof activitySchema>,
  unknown,
  z.output<typeof activitySchema>
>

const LOGGED_TYPES: LoggedType[] = ['note', 'call', 'email']

/** The fields for logging an activity and for editing one. `children` go at the end of the last line. */
export function ActivityFields({ form, children }: { form: ActivityFormState; children?: ReactNode }) {
  const { register, control, formState } = form
  const { errors } = formState
  return (
    <>
      <Controller
        control={control}
        name="type"
        render={({ field }) => (
          <Segmented
            label="Type"
            value={field.value}
            onChange={field.onChange}
            options={LOGGED_TYPES.map((type) => ({ value: type, label: activityName(type) }))}
            className="col-span-2 justify-self-start"
          />
        )}
      />
      <Field label="Description" error={errors.description?.message} className="col-span-2">
        {(props) => <Textarea {...props} {...register('description')} rows={2} className="min-h-16" />}
      </Field>
      <div className="col-span-2 flex flex-wrap items-start gap-4">
        <Field label="When it happened" error={errors.day?.message ?? errors.time?.message}>
          {(props) => (
            <div className="flex gap-2">
              <Controller
                control={control}
                name="day"
                render={({ field }) => (
                  <DateField {...props} ref={field.ref} value={field.value} onChange={field.onChange} className="w-[148px]" />
                )}
              />
              <Input
                type="time"
                aria-label="Time it happened"
                aria-invalid={errors.time !== undefined}
                {...register('time')}
                className="w-[128px]"
              />
            </div>
          )}
        </Field>
        <Field label="Follow-up date" optional error={errors.follow_up_date?.message} className="w-[196px]">
          {(props) => (
            <Controller
              control={control}
              name="follow_up_date"
              render={({ field }) => (
                <DateField
                  {...props}
                  ref={field.ref}
                  value={field.value}
                  onChange={field.onChange}
                  clearLabel="Clear the follow-up date"
                />
              )}
            />
          )}
        </Field>
        {children}
      </div>
    </>
  )
}

/** Edits a logged activity. */
export function ActivityForm({ activity, onClose }: { activity: Activity; onClose: () => void }) {
  const save = useSave('activities')
  const happened = toDayAndTime(activity.occurred_at)
  const form: ActivityFormState = useForm({
    resolver: zodResolver(activitySchema),
    defaultValues: {
      type: activity.type as LoggedType,
      description: activity.description,
      ...happened,
      follow_up_date: activity.follow_up_date ?? '',
    },
  })
  return (
    <RecordDialog
      title={`Edit ${activityName(activity.type).toLowerCase()}`}
      form={form}
      onClose={onClose}
      onSave={async ({ day, time, ...values }) => {
        const moved = day !== happened.day || time !== happened.time
        await save.mutateAsync({
          id: activity.id,
          // The fields only go down to the minute, so an unchanged time isn't sent, and keeps its seconds.
          values: { ...changesTo(activity, values), ...(moved && { occurred_at: fromDayAndTime(day, time) }) },
        })
        toast.success(`${activityName(values.type)} saved.`)
      }}
    >
      <ActivityFields form={form} />
    </RecordDialog>
  )
}
