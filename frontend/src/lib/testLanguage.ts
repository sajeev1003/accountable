/** For tests of text that must be handled the same whatever language the computer is set to. */
import { onTestFinished, vi } from 'vitest'

/**
 * Sets the computer's language to Turkish until the test ends. Turkish has two letter i's, so there "I" in lower case
 * is "ı", and "i" in upper case is "İ". Anything that changes case in the computer's language goes wrong.
 */
export function onATurkishComputer() {
  const { toLocaleLowerCase, toLocaleUpperCase } = String.prototype
  const lower = vi
    .spyOn(String.prototype, 'toLocaleLowerCase')
    .mockImplementation(function (this: string, locales?: Intl.LocalesArgument) {
      return toLocaleLowerCase.call(this, locales ?? 'tr')
    })
  const upper = vi
    .spyOn(String.prototype, 'toLocaleUpperCase')
    .mockImplementation(function (this: string, locales?: Intl.LocalesArgument) {
      return toLocaleUpperCase.call(this, locales ?? 'tr')
    })
  onTestFinished(() => {
    lower.mockRestore()
    upper.mockRestore()
  })
}
