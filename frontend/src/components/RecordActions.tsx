import { useState, type ReactNode } from 'react'
import { PencilIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Action = 'edit' | 'delete'

/**
 * A record's page, or "Not found" in its place, with the page's dialogs after it. The dialogs are in the same place
 * either way, so React keeps one that's open as it is, with what was typed in it, when the page changes.
 */
export function RecordPage({ dialogs, children }: { dialogs: ReactNode; children: ReactNode }) {
  return (
    <>
      {children}
      {dialogs}
    </>
  )
}

/** The Edit and Delete buttons at the top of a record's page. */
export function RecordActions({ onAction }: { onAction: (action: Action) => void }) {
  return (
    <div className="flex shrink-0 gap-2">
      <Button variant="quiet" onClick={() => onAction('edit')}>
        <PencilIcon />
        Edit
      </Button>
      <Button onClick={() => onAction('delete')} className="bg-alert-tint text-on-alert-tint hover:bg-[#fad0da]">
        <Trash2Icon />
        Delete
      </Button>
    </div>
  )
}

/**
 * Which of a record page's dialogs is open, and the record it's for: the record as it is now, or as it was if it has
 * been deleted elsewhere since. The page then says "Not found", but the dialog stays open over it until it's closed,
 * so nothing typed in it is lost, and its message saying why it couldn't be saved can be read.
 */
export function useRecordDialog<Item>(record: Item | undefined) {
  const [opened, setOpened] = useState<{ action: Action; record: Item }>()
  return {
    shown: opened && { action: opened.action, record: record ?? opened.record },
    open: (action: Action) => record && setOpened({ action, record }),
    close: () => setOpened(undefined),
  }
}
