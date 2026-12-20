/** The values that differ from the saved record, so an edit only sends those. */
export function changesTo<Item extends object, Values extends Partial<Item>>(
  record: Item,
  values: Values,
): Partial<Values> {
  const changed = Object.entries(values).filter(([field, value]) => record[field as keyof Item] !== value)
  return Object.fromEntries(changed) as Partial<Values>
}
