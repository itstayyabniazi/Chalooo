// Makes the installed-app icons in public/icons from design/logo/chalooo-logo.svg.
//   node scripts/app-icons.mjs
// - icon-192/512: the logo as designed (rounded corners).
// - maskable-512 and apple-touch-icon: square, no corners, since Android and
//   iPhone cut their own shape. The mark shrinks to stay in Android's safe zone.

import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync(new URL('../design/logo/chalooo-logo.svg', import.meta.url), 'utf8')
const out = new URL('../public/icons/', import.meta.url)
mkdirSync(out, { recursive: true })

const square = svg
  .replaceAll(' rx="116"', '')
  .replace('<g transform="translate(9 0)">', '<g transform="translate(256 256) scale(0.8) translate(-247 -256)">')

const render = (source, size, name) =>
  writeFileSync(new URL(name, out), new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng())

render(svg, 192, 'icon-192.png')
render(svg, 512, 'icon-512.png')
render(square, 512, 'maskable-512.png')
render(square, 180, 'apple-touch-icon.png')
console.log('Icons written to public/icons')
