// Builds docs/banner.png for the README: three app screenshots on the pool gradient.
// Run after scripts/screenshots.mjs.

import { Resvg } from '@resvg/resvg-js'
import { readFileSync, writeFileSync } from 'node:fs'

const shot = (name) => readFileSync(new URL(`../docs/screenshots/${name}.png`, import.meta.url)).toString('base64')

const W = 1600
const H = 900
const phoneW = 300
const phoneH = Math.round((phoneW * 1688) / 780)
const phones = [
  { name: '03-add-expense', x: 330, y: 170, rotate: -6 },
  { name: '05-pay-now', x: 970, y: 170, rotate: 6 },
  { name: '02-dashboard', x: 650, y: 110, rotate: 0 },
]

const phone = ({ name, x, y, rotate }, i) => `
  <g transform="rotate(${rotate} ${x + phoneW / 2} ${y + phoneH / 2})">
    <rect x="${x - 10}" y="${y - 10}" width="${phoneW + 20}" height="${phoneH + 20}" rx="46" fill="#17181f" filter="url(#shadow)"/>
    <clipPath id="clip${i}"><rect x="${x}" y="${y}" width="${phoneW}" height="${phoneH}" rx="36"/></clipPath>
    <image href="data:image/png;base64,${shot(name)}" x="${x}" y="${y}" width="${phoneW}" height="${phoneH}" clip-path="url(#clip${i})" preserveAspectRatio="xMidYMin slice"/>
  </g>`

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3a2fc4"/>
      <stop offset="1" stop-color="#9c3f7a"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.1" r="0.8">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="0.7" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="0" dy="24" stdDeviation="24" flood-color="#0d0e13" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect width="${W}" height="${H}" rx="40" fill="url(#bg)"/>
  <rect width="${W}" height="${H}" rx="40" fill="url(#glow)"/>
  ${phones.map(phone).join('\n')}
</svg>`

const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng()
writeFileSync(new URL('../docs/banner.png', import.meta.url), png)
console.log('docs/banner.png', png.length, 'bytes')
