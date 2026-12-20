/** Whether any of a row's texts contains what was searched for, ignoring case. */
export function matches(search: string, texts: (string | null | undefined)[]): boolean {
  const wanted = search.trim().toLocaleLowerCase()
  return wanted === '' || texts.some((text) => text?.toLocaleLowerCase().includes(wanted))
}
