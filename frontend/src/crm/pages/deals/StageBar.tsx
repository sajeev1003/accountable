import { toast } from 'sonner'
import { stageFills } from '@/crm/components/stageColors'
import { movedMessage } from '@/crm/logic/messages'
import { STAGES } from '@/crm/logic/stages'
import { useSave } from '@/crm/queries'
import type { Deal, Stage } from '@/crm/types'
import { cn } from '@/lib/utils'

/** The six stages, with the deal's own filled in. Clicking another one moves the deal there. */
export function StageBar({ deal }: { deal: Deal }) {
  const save = useSave('deals')

  function moveTo(stage: Stage) {
    if (stage === deal.stage || save.isPending) return
    save.mutate(
      { id: deal.id, values: { stage } },
      {
        onSuccess: (saved) => toast.success(movedMessage(saved)),
        onError: (error) => toast.error(`Not saved. ${error.message}`),
      },
    )
  }

  return (
    <div role="group" aria-label="Stage" className="grid grid-cols-6 gap-1.5">
      {STAGES.map(({ key, name }) => {
        const current = key === deal.stage
        return (
          <button
            key={key}
            type="button"
            aria-pressed={current}
            onClick={() => moveTo(key)}
            className={cn(
              'h-9 rounded-control text-[13px] font-semibold transition-colors',
              current ? stageFills[key] : 'bg-track hover:bg-muted',
            )}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}
