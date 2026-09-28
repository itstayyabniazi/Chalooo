import {
  Bed,
  ForkKnife,
  GasPump,
  Jeep,
  Orange,
  Receipt,
  ShoppingCart,
  type Icon,
} from '@phosphor-icons/react'

export type Category = 'food' | 'stay' | 'transport' | 'petrol' | 'shopping' | 'snacks' | 'other'

export const categories: Record<Category, { label: string; icon: Icon }> = {
  food: { label: 'Food', icon: ForkKnife },
  stay: { label: 'Stay', icon: Bed },
  transport: { label: 'Transport', icon: Jeep },
  petrol: { label: 'Petrol', icon: GasPump },
  shopping: { label: 'Shopping', icon: ShoppingCart },
  snacks: { label: 'Snacks', icon: Orange },
  other: { label: 'Other', icon: Receipt },
}
