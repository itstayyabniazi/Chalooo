import { Card } from '../../components/Card'
import { Screen, ScreenHeader } from '../../components/Screen'

/** Plain-language summary of what Chalooo keeps. */
export default function Privacy() {
  const items: [string, string][] = [
    ['Your Google name and email', 'So friends can recognise you, and so you can sign in on another phone.'],
    ['Trips, entries and payments', 'Amounts, titles, who paid and who shares. Only people on the same trip can see them.'],
    ['Payment accounts', 'Your JazzCash, Easypaisa or bank details. Friends see them only when they owe you money.'],
    ['Edit history', 'Who changed an entry and what changed, so everyone can trust the numbers.'],
  ]
  return (
    <Screen>
      <ScreenHeader title="Privacy" subtitle="What we store and why" backTo="/profile" />
      <Card>
        {items.map(([title, why]) => (
          <div key={title} className="flex flex-col gap-0.5 border-t border-line px-4 py-3 first:border-t-0">
            <span className="text-body font-medium">{title}</span>
            <span className="text-label text-ink-muted">{why}</span>
          </div>
        ))}
      </Card>
      <p className="mx-1 text-caption text-ink-subtle">
        No ads and no tracking. Nothing is sold or shared outside your trips. Delete a trip and its data goes with it.
      </p>
    </Screen>
  )
}
