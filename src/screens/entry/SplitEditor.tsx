import { Minus, Plus } from '@phosphor-icons/react'
import { AmountInput } from '../../components/AmountInput'
import { Avatar } from '../../components/Avatar'
import { Chip } from '../../components/Chip'
import { FieldGroup } from '../../components/Field'
import { SegmentedControl } from '../../components/SegmentedControl'
import type { SplitDraft, SplitMode } from '../../lib/entryForm'

interface Person {
  id: string
  name: string
  isYou: boolean
}

interface SplitEditorProps {
  people: Person[]
  draft: SplitDraft
  onChange: (draft: SplitDraft) => void
}

const modes: { value: SplitMode; label: string }[] = [
  { value: 'equal', label: 'Equally' },
  { value: 'exact', label: 'Exact amounts' },
  { value: 'shares', label: 'Shares' },
]

/** "Split between": equally (chips), exact amounts, or shares (weights). */
export function SplitEditor({ people, draft, onChange }: SplitEditorProps) {
  const included =
    draft.mode === 'equal'
      ? people.filter((p) => draft.selected.includes(p.id)).length
      : draft.mode === 'shares'
        ? people.filter((p) => (draft.weights[p.id] ?? 0) > 0).length
        : people.filter((p) => (draft.exact[p.id] ?? '').replace(/[0.,]/g, '') !== '').length

  const toggle = (id: string) =>
    onChange({
      ...draft,
      selected: draft.selected.includes(id) ? draft.selected.filter((x) => x !== id) : [...draft.selected, id],
    })

  const setWeight = (id: string, weight: number) =>
    onChange({ ...draft, weights: { ...draft.weights, [id]: Math.max(0, Math.min(20, weight)) } })

  return (
    <FieldGroup label="Split between" aside={`${included} of ${people.length}`}>
      <SegmentedControl
        label="Split mode"
        value={draft.mode}
        onChange={(mode) => onChange({ ...draft, mode })}
        options={modes}
        className="mb-1"
      />

      {draft.mode === 'equal' && (
        <div className="flex flex-wrap gap-2">
          {people.map((p) => (
            <Chip
              key={p.id}
              selected={draft.selected.includes(p.id)}
              onClick={() => toggle(p.id)}
              leading={<Avatar name={p.name} size="sm" />}
            >
              {p.isYou ? 'You' : p.name}
            </Chip>
          ))}
        </div>
      )}

      {draft.mode === 'exact' && (
        <div className="flex flex-col gap-2">
          {people.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-md bg-sunken py-1 pr-1 pl-3">
              <Avatar name={p.name} size="sm" />
              <label htmlFor={`exact-${p.id}`} className="flex-1 text-body">
                {p.isYou ? 'You' : p.name}
              </label>
              <span className="text-label text-ink-subtle" aria-hidden="true">
                Rs
              </span>
              <AmountInput
                id={`exact-${p.id}`}
                size="small"
                value={draft.exact[p.id] ?? ''}
                onChange={(v) => onChange({ ...draft, exact: { ...draft.exact, [p.id]: v } })}
              />
            </div>
          ))}
        </div>
      )}

      {draft.mode === 'shares' && (
        <div className="flex flex-col gap-2">
          {people.map((p) => {
            const weight = draft.weights[p.id] ?? 0
            const label = p.isYou ? 'You' : p.name
            return (
              <div key={p.id} className="flex items-center gap-3 rounded-md bg-sunken py-1 pr-1 pl-3">
                <Avatar name={p.name} size="sm" />
                <span className="flex-1 text-body">{label}</span>
                <button
                  type="button"
                  aria-label={`Fewer shares for ${label}`}
                  disabled={weight === 0}
                  onClick={() => setWeight(p.id, weight - 1)}
                  className="pressable hit-area grid size-10 cursor-pointer place-items-center rounded-full bg-surface text-ink disabled:cursor-not-allowed disabled:text-ink-subtle"
                >
                  <Minus size={16} />
                </button>
                <span className="w-6 text-center text-amount tabular-nums" aria-live="polite" aria-label={`${label}: ${weight} shares`}>
                  {weight}
                </span>
                <button
                  type="button"
                  aria-label={`More shares for ${label}`}
                  onClick={() => setWeight(p.id, weight + 1)}
                  className="pressable hit-area grid size-10 cursor-pointer place-items-center rounded-full bg-surface text-ink"
                >
                  <Plus size={16} />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </FieldGroup>
  )
}
