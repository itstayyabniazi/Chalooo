// Reads design/tokens.json and writes src/styles/tokens.css.
// Runs automatically before `npm run dev` and `npm run build`.
// Edit tokens.json, never the generated CSS file.

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tokens = JSON.parse(readFileSync(resolve(root, 'design/tokens.json'), 'utf8'))
const outFile = resolve(root, 'src/styles/tokens.css')

// "bg-canvas" -> "canvas", so Tailwind classes read bg-canvas, not bg-bg-canvas.
const colorName = (name) => name.replace(/^bg-/, '')

const light = []
const dark = []
const theme = []

// Colors: raw values live in CSS variables per theme; Tailwind points at them.
for (const t of tokens.color.tokens) {
  const name = colorName(t.name)
  light.push(`  --c-${name}: ${t.value.light};`)
  dark.push(`  --c-${name}: ${t.value.dark};`)
  theme.push(`  --color-${name}: var(--c-${name});`)
}

// Shadows also differ per theme.
for (const t of tokens.shadow.tokens) {
  const name = t.name.replace(/^shadow-/, '')
  light.push(`  --s-${name}: ${t.value.light};`)
  dark.push(`  --s-${name}: ${t.value.dark};`)
  theme.push(`  --shadow-${name}: var(--s-${name});`)
}

// Font family. "Geist Variable" is the name the self-hosted font package registers.
theme.push(`  --font-sans: "Geist Variable", ${tokens.type.families.sans};`)

// Type styles: size, line height, weight and letter spacing in one class, e.g. text-amount-hero.
for (const group of tokens.type.groups) {
  for (const s of group.styles) {
    theme.push(`  --text-${s.name}: ${s.fontSize};`)
    theme.push(`  --text-${s.name}--line-height: ${s.lineHeight};`)
    theme.push(`  --text-${s.name}--font-weight: ${s.fontWeight};`)
    if (s.letterSpacing) theme.push(`  --text-${s.name}--letter-spacing: ${s.letterSpacing};`)
  }
}

// Spacing: every token is a multiple of 4px, so p-4 = 16px, gap-3 = 12px, and so on.
const spacingValues = tokens.spacing.tokens.map((t) => parseInt(t.value, 10))
if (spacingValues.some((v) => v % 4 !== 0)) {
  throw new Error('Spacing tokens must be multiples of 4px')
}
theme.push(`  --spacing: 4px;`)

// Radius: rounded-sm, rounded-md, rounded-lg, rounded-xl, rounded-full.
for (const t of tokens.radius.tokens) {
  theme.push(`  --radius-${t.name.replace(/^radius-/, '')}: ${t.value};`)
}

const css = `/* Generated from design/tokens.json by scripts/build-tokens.mjs. Do not edit by hand. */

:root {
${light.join('\n')}
}

/* Dark theme values, ready for after Phase 1. Inactive until data-theme="dark" is set. */
:root[data-theme="dark"] {
${dark.join('\n')}
}

@theme {
  /* Only design-system colors and text sizes are available, no Tailwind defaults. */
  --color-*: initial;
  --text-*: initial;
  --color-white: #ffffff;
  --color-transparent: transparent;
${theme.join('\n')}
}
`

mkdirSync(dirname(outFile), { recursive: true })
writeFileSync(outFile, css)
console.log(`tokens.css written (${tokens.color.tokens.length} colors)`)
