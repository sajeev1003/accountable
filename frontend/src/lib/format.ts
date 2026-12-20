const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const numbers = new Intl.NumberFormat('en-US')
const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

/** Such as "$48,500". This is where a figure with cents, such as expected revenue, is rounded. */
export function money(amount: number): string {
  return dollars.format(amount)
}

/** Such as "$21k" or "$2.2M". */
export function moneyShort(amount: number): string {
  const whole = Math.round(amount)
  if (whole < 1000) return `$${whole}`
  const thousands = Math.round(whole / 1000)
  if (thousands < 1000) return `$${thousands}k`
  return `$${oneDecimal.format(whole / 1_000_000)}M`
}

/** Such as "1,000". */
export function number(amount: number): string {
  return numbers.format(amount)
}

/** A share from 0 to 1, such as "72%". */
export function percent(share: number): string {
  return `${Math.round(share * 100)}%`
}

/** Such as "1 deal" or "28 deals". */
export function count(amount: number, one: string, many = `${one}s`): string {
  return `${number(amount)} ${amount === 1 ? one : many}`
}
