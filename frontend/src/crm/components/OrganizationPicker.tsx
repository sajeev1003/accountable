import { useMemo, type Ref } from 'react'
import type { FieldControl } from '@/components/Field'
import { RecordPicker } from '@/components/RecordPicker'
import { byName, nameOf } from '@/crm/logic/records'
import { useCrm } from '@/crm/queries'

export function OrganizationPicker({
  value,
  ...props
}: FieldControl & {
  value: number | null
  onChange: (id: number) => void
  placeholder: string
  ref?: Ref<HTMLButtonElement>
}) {
  const { organizations, organizationById } = useCrm()
  const options = useMemo(
    () => organizations.map(({ id, name, industry }) => ({ id, name, detail: industry })).sort(byName),
    [organizations],
  )
  return (
    <RecordPicker
      {...props}
      value={value}
      selectedName={nameOf(organizationById, value)}
      options={options}
      searchLabel="Search organizations"
      emptyMessage="There are no organizations yet. Add one on the Organizations page first."
    />
  )
}
