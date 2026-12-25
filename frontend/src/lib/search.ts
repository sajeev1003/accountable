/**
 * Text with case set aside, the way Python's casefold sets it aside, so that the browser and the backend agree on
 * which names are the same. Lower case turns "ẞ" into "ß", upper case turns that into "SS", and lower case again gives
 * "ss". The dotless "ı" is left alone, as casefold leaves it, because upper case would make it an "I". None of this
 * depends on the computer's language, which in Turkish would lower "I" to "ı". An accent typed as a separate mark is
 * joined to its letter first.
 */
export function folded(text: string): string {
  return text
    .normalize('NFKC')
    .split('ı')
    .map((part) => part.toLowerCase().toUpperCase().toLowerCase())
    .join('ı')
}

/** Whether any of a row's texts contains what was searched for, ignoring case. */
export function matches(search: string, texts: (string | null | undefined)[]): boolean {
  const wanted = folded(search.trim())
  return wanted === '' || texts.some((text) => text != null && folded(text).includes(wanted))
}
