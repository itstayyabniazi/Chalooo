// Date and time labels, in the phone's local time zone.

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** "2026-09-25" → local midnight. */
function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Local calendar day of a moment, as YYYY-MM-DD. */
export function toDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function daysBetween(day: string, now: Date): number {
  const ms = parseDay(toDay(now)).getTime() - parseDay(day).getTime()
  return Math.round(ms / 86_400_000)
}

/** "Fri 25 Sep", with the year added when it isn't this year. */
export function shortDate(day: string, now: Date = new Date()): string {
  const d = parseDay(day)
  const base = `${WEEKDAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`
}

/** Group heading in lists: "Today", "Yesterday", "Fri 25 Sep". */
export function dayLabel(day: string, now: Date = new Date()): string {
  const diff = daysBetween(day, now)
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Yesterday'
  return shortDate(day, now)
}

/** "9:40 pm". */
export function timeLabel(iso: string): string {
  const d = new Date(iso)
  const h = d.getHours()
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? 'am' : 'pm'}`
}

/** "today, 3:20 pm", "yesterday, 9:00 am", "Fri 25 Sep, 9:40 pm". */
export function momentLabel(iso: string, now: Date = new Date()): string {
  const day = dayLabel(toDay(new Date(iso)), now)
  const lead = day === 'Today' || day === 'Yesterday' ? day.toLowerCase() : day
  return `${lead}, ${timeLabel(iso)}`
}

/** For the trips list: "last entry today", "last entry 2 days ago", or "July" for older trips. */
export function lastActivityLabel(day: string, now: Date = new Date()): string {
  const diff = daysBetween(day, now)
  if (diff <= 0) return 'last entry today'
  if (diff === 1) return 'last entry yesterday'
  if (diff < 14) return `last entry ${diff} days ago`
  const d = parseDay(day)
  const month = MONTHS_LONG[d.getMonth()]
  return d.getFullYear() === now.getFullYear() ? month : `${month} ${d.getFullYear()}`
}
