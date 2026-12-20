import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, test } from 'vitest'

const css = readFileSync(path.join(import.meta.dirname, 'index.css'), 'utf8')

type Rgb = [number, number, number]

/** Reads a colour token from index.css, laid over a background if it's partly see-through. */
function color(token: string, behind?: Rgb): Rgb {
  const value = css.match(new RegExp(`--color-${token}: ([^;]+);`))?.[1]
  if (!value) throw new Error(`index.css has no --color-${token}`)
  const hex = value.match(/^#([0-9a-f]{6})$/i)?.[1]
  if (hex) return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
  const parts = value.match(/^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/)
  if (!parts || !behind) throw new Error(`Can't read --color-${token}: ${value}`)
  const alpha = Number(parts[4])
  return [1, 2, 3].map((i) => Number(parts[i]) * alpha + behind[i - 1]! * (1 - alpha)) as Rgb
}

function luminance(rgb: Rgb): number {
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(text: string, background: string): number {
  const behind = color(background)
  const [light, dark] = [luminance(color(text, behind)), luminance(behind)].sort((a, b) => b - a)
  return (light! + 0.05) / (dark! + 0.05)
}

describe('text contrast', () => {
  const small: [text: string, background: string][] = [
    // Ink on every surface
    ...['panel', 'page', 'soft', 'track'].map((surface): [string, string] => ['ink', surface]),
    ...['panel', 'page', 'soft'].map((surface): [string, string] => ['ink-muted', surface]),
    // The navigation rail
    ['muted', 'ink'],
    ['on-dark', 'ink'],
    // Midnight text on the bright brand colours
    ['ink', 'primary'],
    ['ink', 'secondary'],
    ['ink', 'tertiary'],
    // White text on the darker fills
    ['on-dark', 'info-text'],
    ['on-dark', 'alert-text'],
    // Text shades on white, on the page and on a hovered row
    ...['primary', 'secondary', 'tertiary', 'info', 'alert'].flatMap((name): [string, string][] => [
      [`${name}-text`, 'panel'],
      [`${name}-text`, 'page'],
      [`${name}-text`, 'soft'],
      [`on-${name}-tint`, `${name}-tint`],
      ['ink', `${name}-tint`],
    ]),
    ['ink', 'ink-tint'],
  ]

  test.each(small)('%s on %s reaches 4.5:1', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5)
  })

  test.each([
    ['on-dark', 'info'],
    ['on-dark', 'alert'],
  ])('%s on %s reaches 3:1, enough for large text only', (text, background) => {
    expect(contrast(text, background)).toBeGreaterThanOrEqual(3)
    expect(contrast(text, background)).toBeLessThan(4.5)
  })

  test.each([
    ['field', 'panel'],
    ['info', 'panel'],
    ['info', 'page'],
  ])('%s on %s reaches 3:1, enough for outlines and focus rings', (mark, background) => {
    expect(contrast(mark, background)).toBeGreaterThanOrEqual(3)
  })
})
