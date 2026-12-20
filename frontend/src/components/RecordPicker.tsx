import { useState, type Ref } from 'react'
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from 'lucide-react'
import { Command } from 'cmdk'
import type { FieldControl } from '@/components/Field'
import { fieldClasses } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { matches } from '@/lib/search'
import { cn } from '@/lib/utils'

export type PickerOption = { id: number; name: string; detail?: string | null }

/** Chooses one record from a list that can be searched. */
export function RecordPicker({
  value,
  selectedName,
  onChange,
  options,
  placeholder,
  searchLabel,
  emptyMessage,
  disabled,
  ref,
  ...control
}: FieldControl & {
  value: number | null
  /** The chosen record's name, which isn't always among the options. */
  selectedName: string | null
  onChange: (id: number) => void
  options: PickerOption[]
  placeholder: string
  searchLabel: string
  /** What to say when there's nothing to choose from. */
  emptyMessage: string
  disabled?: boolean
  ref?: Ref<HTMLButtonElement>
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <button
          {...control}
          ref={ref}
          type="button"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn(
            fieldClasses,
            'flex h-10 items-center justify-between gap-2 text-left',
            value === null && 'text-ink-muted',
          )}
        >
          <span className="truncate">{selectedName ?? placeholder}</span>
          <ChevronsUpDownIcon className="size-4 shrink-0" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-1.5">
        <Command
          label={searchLabel}
          defaultValue={value === null ? undefined : String(value)}
          filter={(_, search, keywords) => (matches(search, keywords ?? []) ? 1 : 0)}
        >
          <div className="mb-1 flex items-center gap-2 rounded-lg bg-page px-2.5 outline-info has-focus-visible:outline-2">
            <SearchIcon className="size-4 shrink-0 text-ink-muted" />
            <Command.Input
              placeholder={searchLabel}
              className="h-9 w-full bg-transparent outline-none placeholder:text-ink-muted"
            />
          </div>
          <Command.List className="max-h-60 overflow-y-auto">
            <Command.Empty className="px-2.5 py-4 text-ink-muted">
              {options.length === 0 ? emptyMessage : 'No matches.'}
            </Command.Empty>
            {options.map((option) => (
              <Command.Item
                key={option.id}
                value={String(option.id)}
                keywords={[option.name, option.detail ?? '']}
                onSelect={() => {
                  onChange(option.id)
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 select-none data-[selected=true]:bg-page"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{option.name}</span>
                  {option.detail && <span className="block truncate text-xs text-ink-muted">{option.detail}</span>}
                </span>
                {option.id === value && <CheckIcon className="size-4 shrink-0" />}
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
