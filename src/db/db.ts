import Dexie, { type EntityTable } from 'dexie'
import type { Paise } from '../domain/money'
import type { Split } from '../domain/split'
import type { CategoryId } from '../lib/categories'

/**
 * Every record has a random id plus timestamps, and is soft-deleted (deletedAt)
 * instead of erased. That keeps undo simple and lets cloud sync slot in later.
 */
interface Syncable {
  id: string
  createdAt: number
  updatedAt: number
  deletedAt?: number
}

export interface Member extends Syncable {
  name: string
  color: number
  isMe: boolean
  /** Profile picture as a small square JPEG data URL (320×320), stored only on this phone. */
  photo?: string
}

export interface Expense extends Syncable {
  title: string
  category: CategoryId
  amount: Paise
  /** Local "YYYY-MM-DD" */
  date: string
  paidBy: string
  splits: Split[]
  note?: string
}

export interface Settlement extends Syncable {
  from: string
  to: string
  amount: Paise
  date: string
  note?: string
}

export interface Profile {
  meId: string
  groupName: string
  onboardedAt: number
}

export interface SettingRow {
  key: string
  value: unknown
}

export const db = new Dexie('daily-tracker-v2') as Dexie & {
  members: EntityTable<Member, 'id'>
  expenses: EntityTable<Expense, 'id'>
  settlements: EntityTable<Settlement, 'id'>
  settings: EntityTable<SettingRow, 'key'>
}

db.version(1).stores({
  members: 'id, updatedAt',
  expenses: 'id, date, paidBy, category, updatedAt',
  settlements: 'id, date, updatedAt',
  settings: 'key',
})
