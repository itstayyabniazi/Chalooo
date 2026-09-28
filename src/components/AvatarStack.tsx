import { Avatar } from './Avatar'

/** Overlapping small avatars: "TH AH WZ". */
export function AvatarStack({ people }: { people: { name: string; isYou?: boolean; isPool?: boolean }[] }) {
  return (
    <span className="flex shrink-0 items-center">
      {people.map((p, i) => (
        <Avatar
          key={`${p.name}-${i}`}
          name={p.name}
          size="sm"
          isYou={p.isYou}
          isPool={p.isPool}
          stacked
          className={i > 0 ? '-ml-1.5' : undefined}
        />
      ))}
    </span>
  )
}
