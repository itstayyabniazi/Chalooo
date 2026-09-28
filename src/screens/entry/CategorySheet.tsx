import { Chip } from '../../components/Chip'
import { Sheet } from '../../components/Sheet'
import { categories, type Category } from '../../lib/categories'

interface CategorySheetProps {
  open: boolean
  value: Category
  onPick: (category: Category) => void
  onClose: () => void
}

export function CategorySheet({ open, value, onPick, onClose }: CategorySheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Category">
      <div className="flex flex-wrap gap-2 pb-2">
        {(Object.keys(categories) as Category[]).map((key) => {
          const { label, icon: Icon } = categories[key]
          return (
            <Chip
              key={key}
              selected={key === value}
              onClick={() => onPick(key)}
              leading={
                <span className="grid size-7 place-items-center" aria-hidden="true">
                  <Icon size={18} />
                </span>
              }
            >
              {label}
            </Chip>
          )
        })}
      </div>
    </Sheet>
  )
}
