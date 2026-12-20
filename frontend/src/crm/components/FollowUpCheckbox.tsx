import { toast } from 'sonner'
import { Checkbox } from '@/components/ui/checkbox'
import { useSave } from '@/crm/queries'
import type { Activity } from '@/crm/types'

/** Marks a follow-up done or not done. It goes back to how it was if that can't be saved. */
export function FollowUpCheckbox({
  activity,
  ...props
}: {
  activity: Activity
  id?: string
  'aria-label'?: string
  className?: string
}) {
  const save = useSave('activities')
  const checked = save.isPending ? (save.variables.values as { done: boolean }).done : activity.done
  return (
    <Checkbox
      {...props}
      checked={checked}
      onCheckedChange={(done) => {
        if (save.isPending) return
        save.mutate(
          { id: activity.id, values: { done: done === true } },
          { onError: (error) => toast.error(`Not saved. ${error.message}`) },
        )
      }}
    />
  )
}
