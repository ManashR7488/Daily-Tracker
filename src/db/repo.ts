import type { Paise } from '../domain/money'
import { splitEqually } from '../domain/split'
import type { CategoryId } from '../lib/categories'
import { newId } from '../lib/id'
import { db, type Expense, type Member, type Profile, type Settlement } from './db'

const now = () => Date.now()

export async function getProfile(): Promise<Profile | null> {
  const row = await db.settings.get('profile')
  return (row?.value as Profile | undefined) ?? null
}

export async function setupGroup(input: { myName: string; roommates: string[]; groupName?: string }) {
  const t = now()
  const me: Member = {
    id: newId(),
    name: input.myName.trim(),
    color: 0,
    isMe: true,
    createdAt: t,
    updatedAt: t,
  }
  const others: Member[] = input.roommates.map((name, i) => ({
    id: newId(),
    name: name.trim(),
    color: i + 1,
    isMe: false,
    createdAt: t + i + 1,
    updatedAt: t + i + 1,
  }))
  const profile: Profile = {
    meId: me.id,
    groupName: input.groupName?.trim() || 'Our flat',
    onboardedAt: t,
  }
  await db.transaction('rw', db.members, db.settings, async () => {
    await db.members.bulkAdd([me, ...others])
    await db.settings.put({ key: 'profile', value: profile })
  })
}

export async function updateGroupName(groupName: string) {
  const profile = await getProfile()
  if (!profile) return
  await db.settings.put({ key: 'profile', value: { ...profile, groupName: groupName.trim() || 'Our flat' } })
}

export async function addMember(name: string, color?: number, photo?: string): Promise<Member> {
  const t = now()
  const member: Member = {
    id: newId(),
    name: name.trim(),
    color: color ?? (await db.members.count()),
    isMe: false,
    createdAt: t,
    updatedAt: t,
    ...(photo ? { photo } : {}),
  }
  await db.members.add(member)
  return member
}

export async function restoreMember(id: string) {
  await db.members.update(id, { deletedAt: undefined, updatedAt: now() })
}

/** Pass `photo: undefined` to remove a photo. */
export async function updateMember(id: string, patch: Partial<Pick<Member, 'name' | 'color' | 'photo'>>) {
  await db.members.update(id, { ...patch, ...(patch.name ? { name: patch.name.trim() } : {}), updatedAt: now() })
}

/** Soft delete: old expenses still show their name. */
export async function removeMember(id: string) {
  await db.members.update(id, { deletedAt: now(), updatedAt: now() })
}

export interface ExpenseInput {
  title: string
  category: CategoryId
  amount: Paise
  date: string
  paidBy: string
  participantIds: string[]
  note?: string
}

export async function saveExpense(input: ExpenseInput, existingId?: string): Promise<string> {
  const t = now()
  const fields = {
    title: input.title.trim(),
    category: input.category,
    amount: input.amount,
    date: input.date,
    paidBy: input.paidBy,
    splits: splitEqually(input.amount, input.participantIds, input.paidBy),
    note: input.note?.trim() || undefined,
    updatedAt: t,
  }
  if (existingId) {
    await db.expenses.update(existingId, fields)
    return existingId
  }
  const expense: Expense = { id: newId(), createdAt: t, ...fields }
  await db.expenses.add(expense)
  return expense.id
}

export async function deleteExpense(id: string) {
  await db.expenses.update(id, { deletedAt: now(), updatedAt: now() })
}

export async function restoreExpense(id: string) {
  await db.expenses.update(id, { deletedAt: undefined, updatedAt: now() })
}

export interface SettlementInput {
  from: string
  to: string
  amount: Paise
  date: string
  note?: string
}

export async function saveSettlement(input: SettlementInput): Promise<string> {
  const t = now()
  const settlement: Settlement = {
    id: newId(),
    from: input.from,
    to: input.to,
    amount: input.amount,
    date: input.date,
    note: input.note?.trim() || undefined,
    createdAt: t,
    updatedAt: t,
  }
  await db.settlements.add(settlement)
  return settlement.id
}

export async function deleteSettlement(id: string) {
  await db.settlements.update(id, { deletedAt: now(), updatedAt: now() })
}

export async function restoreSettlement(id: string) {
  await db.settlements.update(id, { deletedAt: undefined, updatedAt: now() })
}

// ---------- Backup ----------

export interface BackupFile {
  app: 'daily-tracker'
  format: 1
  exportedAt: string
  profile: Profile | null
  members: Member[]
  expenses: Expense[]
  settlements: Settlement[]
}

export async function exportBackup(): Promise<BackupFile> {
  const [profile, members, expenses, settlements] = await Promise.all([
    getProfile(),
    db.members.toArray(),
    db.expenses.toArray(),
    db.settlements.toArray(),
  ])
  return {
    app: 'daily-tracker',
    format: 1,
    exportedAt: new Date().toISOString(),
    profile,
    members,
    expenses,
    settlements,
  }
}

function isBackup(data: unknown): data is BackupFile {
  if (typeof data !== 'object' || data === null) return false
  const d = data as Partial<BackupFile>
  return (
    d.app === 'daily-tracker' &&
    d.format === 1 &&
    typeof d.profile === 'object' &&
    d.profile !== null &&
    Array.isArray(d.members) &&
    Array.isArray(d.expenses) &&
    Array.isArray(d.settlements)
  )
}

/** Replaces everything on this phone with the backup. App lock settings stay as they are. */
export async function importBackup(data: unknown) {
  if (!isBackup(data)) throw new Error("That file isn't a Daily Tracker backup.")
  await db.transaction('rw', [db.members, db.expenses, db.settlements, db.settings], async () => {
    await Promise.all([db.members.clear(), db.expenses.clear(), db.settlements.clear(), db.settings.delete('profile')])
    await db.members.bulkAdd(data.members)
    await db.expenses.bulkAdd(data.expenses)
    await db.settlements.bulkAdd(data.settlements)
    await db.settings.put({ key: 'profile', value: data.profile })
  })
}

export async function eraseEverything() {
  await db.transaction('rw', [db.members, db.expenses, db.settlements, db.settings], async () => {
    await Promise.all([db.members.clear(), db.expenses.clear(), db.settlements.clear(), db.settings.clear()])
  })
}
