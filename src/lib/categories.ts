import {
  Apple,
  Droplets,
  Flame,
  House,
  Milk,
  Receipt,
  Salad,
  ShoppingBasket,
  SprayCan,
  UtensilsCrossed,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react'

export type Tone =
  | 'green'
  | 'amber'
  | 'sky'
  | 'rose'
  | 'orange'
  | 'red'
  | 'indigo'
  | 'yellow'
  | 'cyan'
  | 'blue'
  | 'violet'
  | 'zinc'

/** Soft tile background + icon colour, readable in light and dark mode. */
export const toneTile: Record<Tone, string> = {
  green: 'bg-green-500/15 text-green-700 dark:text-green-300',
  amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  orange: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
  red: 'bg-red-500/15 text-red-700 dark:text-red-300',
  indigo: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  yellow: 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-300',
  cyan: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  blue: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  violet: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  zinc: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300',
}

/** Solid colour for bars in charts. */
export const toneBar: Record<Tone, string> = {
  green: 'bg-green-500',
  amber: 'bg-amber-500',
  sky: 'bg-sky-500',
  rose: 'bg-rose-500',
  orange: 'bg-orange-500',
  red: 'bg-red-500',
  indigo: 'bg-indigo-500',
  yellow: 'bg-yellow-500',
  cyan: 'bg-cyan-500',
  blue: 'bg-blue-500',
  violet: 'bg-violet-500',
  zinc: 'bg-zinc-400',
}

export interface Category {
  id: string
  label: string
  icon: LucideIcon
  tone: Tone
}

export const CATEGORIES = [
  { id: 'vegetables', label: 'Vegetables', icon: Salad, tone: 'green' },
  { id: 'groceries', label: 'Groceries', icon: ShoppingBasket, tone: 'amber' },
  { id: 'milk', label: 'Milk', icon: Milk, tone: 'sky' },
  { id: 'fruits', label: 'Fruits', icon: Apple, tone: 'rose' },
  { id: 'food', label: 'Eating out', icon: UtensilsCrossed, tone: 'orange' },
  { id: 'gas', label: 'Gas', icon: Flame, tone: 'red' },
  { id: 'rent', label: 'Rent', icon: House, tone: 'indigo' },
  { id: 'electricity', label: 'Electricity', icon: Zap, tone: 'yellow' },
  { id: 'internet', label: 'Internet', icon: Wifi, tone: 'cyan' },
  { id: 'water', label: 'Water', icon: Droplets, tone: 'blue' },
  { id: 'household', label: 'Household', icon: SprayCan, tone: 'violet' },
  { id: 'other', label: 'Other', icon: Receipt, tone: 'zinc' },
] as const satisfies readonly Category[]

export type CategoryId = (typeof CATEGORIES)[number]['id']

const byId = new Map<string, Category>(CATEGORIES.map((c) => [c.id, c]))

export function getCategory(id: string): Category {
  return byId.get(id) ?? byId.get('other')!
}
