import { useEffect } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { showProblem } from '@/components/RecordDialog'
import { Button } from '@/components/ui/button'
import { ActivityFields, type ActivityFormState } from '@/crm/components/ActivityForm'
import { activityName } from '@/crm/components/ActivityIcon'
import { activitySchema } from '@/crm/logic/schemas'
import { useSave } from '@/crm/queries'
import { fromDayAndTime, toDayAndTime, useNow } from '@/lib/dates'

/** Logs a note, call or email on a contact or a deal. */
export function LogActivity({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const save = useSave('activities')
  const now = useNow()
  const form: ActivityFormState = useForm({
    resolver: zodResolver(activitySchema),
    defaultValues: { type: 'note', description: '', ...toDayAndTime(now.toISOString()), follow_up_date: '' },
  })
  const { handleSubmit, resetField, reset, formState } = form
  const { errors, isSubmitting, dirtyFields } = formState
  const timeSetByHand = Boolean(dirtyFields.day || dirtyFields.time)

  // Until it's set by hand, the time keeps up with the clock.
  useEffect(() => {
    if (timeSetByHand) return
    const { day, time } = toDayAndTime(now.toISOString())
    resetField('day', { defaultValue: day })
    resetField('time', { defaultValue: time })
  }, [now, timeSetByHand, resetField])

  const submit = handleSubmit(async ({ day, time, ...values }) => {
    try {
      await save.mutateAsync({
        // With no time, the backend uses its own clock. The fields only go down to the minute, which would put a new
        // note below a stage change made a few seconds earlier.
        values: { ...on, ...values, ...(timeSetByHand && { occurred_at: fromDayAndTime(day, time) }) },
      })
    } catch (error) {
      showProblem(form, error)
      return
    }
    toast.success(`${activityName(values.type)} logged.`)
    reset({ type: values.type, description: '', ...toDayAndTime(new Date().toISOString()), follow_up_date: '' })
  })

  return (
    <form noValidate onSubmit={submit} aria-label="Log activity" className="grid grid-cols-2 gap-4">
      <ActivityFields form={form}>
        <Button type="submit" inactive={isSubmitting} className="mt-[26px] ml-auto">
          {isSubmitting ? 'Saving…' : 'Log activity'}
        </Button>
      </ActivityFields>
      {errors.root?.message && (
        <p role="alert" className="col-span-2 rounded-control bg-alert-tint px-3 py-2 text-on-alert-tint">
          {errors.root.message}
        </p>
      )}
    </form>
  )
}
