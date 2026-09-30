// Takes phone-sized screenshots of the app with sample data, for the README.
//
// 1. Start the app without Supabase keys (sample data), for example:
//      VITE_SUPABASE_URL= VITE_SUPABASE_PUBLISHABLE_KEY= npm run dev -- --port 5174
// 2. node scripts/screenshots.mjs [base-url]
//
// Uses the Firefox installed on this computer (puppeteer-core downloads no browser).

import { mkdirSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

const base = process.argv[2] ?? 'http://localhost:5174'
const out = new URL('../docs/screenshots/', import.meta.url)
mkdirSync(out, { recursive: true })

// Clicks the first button whose text starts with the given words.
const clickButton = (page, text) =>
  page.evaluate((t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))?.click(), text)

// Pretends the phone lost signal, then adds an expense so it waits to sync.
async function goOfflineAndAdd(page) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false })
    window.dispatchEvent(new Event('offline'))
  })
  await clickButton(page, 'Add expense')
  await new Promise((r) => setTimeout(r, 700))
  await page.type('input[aria-label="Amount in rupees"]', '480')
  await page.type('#field-what-for', 'Chai at Madyan')
  await clickButton(page, 'Save expense')
  await new Promise((r) => setTimeout(r, 700))
}

const shots = [
  { name: '01-home', path: '/' },
  { name: '02-dashboard', path: '/trip/swat' },
  {
    name: '03-add-expense',
    path: '/trip/swat?add=expense',
    async prepare(page) {
      await page.type('input[aria-label="Amount in rupees"]', '3270')
      await page.type('#field-what-for', 'Dinner at Marghazar')
    },
  },
  { name: '04-settle-up', path: '/trip/swat/settle' },
  { name: '05-pay-now', path: '/trip/swat/settle?as=taha&pay=taha-%3Etayyab' },
  { name: '06-pool', path: '/trip/swat/pool?as=tayyab' },
  { name: '07-activity', path: '/trip/swat/activity' },
  { name: '08-entry-details', path: '/trip/swat/entry/swat-8' },
  { name: '09-invite', path: '/trip/swat?invite=1' },
  { name: '10-join', path: '/join/Qm3zP8vT1xYw?as=hamza' },
  { name: '11-profile', path: '/profile?as=tayyab' },
  { name: '12-new-trip', path: '/new' },
  // Last: these change the sample data.
  {
    name: '13-manage-member',
    path: '/trip/swat?invite=1&as=tayyab',
    async prepare(page) {
      await page.evaluate(() => document.querySelector('[aria-label^="Taha,"]')?.click())
      await new Promise((r) => setTimeout(r, 700))
    },
  },
  { name: '14-offline', path: '/trip/swat', prepare: goOfflineAndAdd },
  {
    name: '15-waiting-to-sync',
    path: '/trip/swat?reset=1&as=tayyab',
    async prepare(page) {
      await goOfflineAndAdd(page)
      await page.evaluate(() => {
        const tag = [...document.querySelectorAll('span')].find((el) => el.textContent.trim() === 'Waiting to sync')
        tag?.scrollIntoView({ block: 'center' })
      })
    },
  },
]

const browser = await puppeteer.launch({
  browser: 'firefox',
  executablePath: process.env.FIREFOX ?? '/usr/bin/firefox',
  headless: true,
  defaultViewport: null,
})

try {
  const page = await browser.newPage()
  // Phone size at 2× for sharp images. Set on the browsing context directly:
  // this Firefox doesn't support the screen-orientation part of page.setViewport().
  await page.mainFrame().browsingContext.setViewport({ viewport: { width: 390, height: 844 }, devicePixelRatio: 2 })
  // Start from fresh sample data.
  await page.goto(`${base}/?reset=1&as=tayyab`, { waitUntil: 'networkidle0' })

  for (const shot of shots) {
    await page.goto(base + shot.path, { waitUntil: 'networkidle0' })
    await page.evaluate(() => document.fonts.ready)
    await new Promise((r) => setTimeout(r, 700)) // let sheets finish rising
    if (shot.prepare) {
      await shot.prepare(page)
      await new Promise((r) => setTimeout(r, 300))
    }
    // Keyboard focus rings are for keyboard users; hide the caret in screenshots.
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur())
    const file = new URL(`${shot.name}.png`, out)
    await page.screenshot({ path: file.pathname })
    console.log('saved', shot.name)
  }
} finally {
  await browser.close()
}
