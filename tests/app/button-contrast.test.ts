import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Solid blue and red buttons must keep their label readable (WCAG AA, 4.5:1) in both themes. Dark mode lightens
// blue and red so they show up on the dark map, so white labels on them read too faint there.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const css = readFileSync('src/index.css', 'utf8')
const tokens = (block: string) => Object.fromEntries([...block.matchAll(/--([a-z0-9]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
const light = tokens(css.match(/:root\s*\{([^}]*)\}/)![1])
const themes = { light, dark: { ...light, ...tokens(css.match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/)![1]) } }

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith('.tsx') ? [join(dir, f)] : []))
const solidButtons = files('src').flatMap((file) =>
  [...readFileSync(file, 'utf8').matchAll(/<(button|Link|a)\b[^<]{0,400}?className="([^"]*)"/g)]
    .map((m) => m[2].split(/\s+/))
    .filter((cls) => cls.includes('bg-blue') || cls.includes('bg-red'))
    .map((cls) => ({ file, ground: cls.includes('bg-blue') ? 'blue' : 'red', text: cls.find((c) => /^text-(white|panel|ink|bg|blue|red|gold)$/.test(c))?.slice(5) ?? 'ink' })),
)

describe('solid buttons', () => {
  it('are found (the check is not empty)', () => {
    expect(solidButtons.length).toBeGreaterThanOrEqual(7)
  })

  it('keep their label at 4.5:1 or more on blue and red, in light and dark', () => {
    const faint = Object.entries(themes).flatMap(([theme, t]) =>
      solidButtons
        .map((b) => ({ ...b, theme, ratio: contrast(b.text === 'white' ? '#ffffff' : t[b.text], t[b.ground]) }))
        .filter((b) => b.ratio < 4.5)
        .map((b) => `${b.file}: text-${b.text} on ${b.ground}, ${b.theme} ${b.ratio.toFixed(1)}:1`),
    )
    expect(faint).toEqual([])
  })
})
