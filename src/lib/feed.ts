import type { Expense, Member, Settlement } from '../db/db'
import { expenseImpact } from '../domain/balance'
import { formatMoney, type Paise } from '../domain/money'
import { shareOf, type Split } from '../domain/split'
import { firstName } from './people'

export type FeedItem =
  | { kind: 'expense'; id: string; date: string; createdAt: number; expense: Expense }
  | { kind: 'settlement'; id: string; date: string; createdAt: number; settlement: Settlement }

export function buildFeed(expenses: Expense[], settlements: Settlement[]): FeedItem[] {
  const items: FeedItem[] = [
    ...expenses.map((e) => ({ kind: 'expense' as const, id: e.id, date: e.date, createdAt: e.createdAt, expense: e })),
    ...settlements.map((s) => ({
      kind: 'settlement' as const,
      id: s.id,
      date: s.date,
      createdAt: s.createdAt,
      settlement: s,
    })),
  ]
  return items.sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1))
}

export function groupByDay(items: FeedItem[]): { date: string; items: FeedItem[] }[] {
  const groups: { date: string; items: FeedItem[] }[] = []
  for (const item of items) {
    const last = groups.at(-1)
    if (last && last.date === item.date) last.items.push(item)
    else groups.push({ date: item.date, items: [item] })
  }
  return groups
}

export type Tone = 'positive' | 'negative' | 'neutral'

export interface ImpactText {
  label: string
  amount?: Paise
  tone: Tone
}

/** What an expense means for you, for the right side of a list row. */
export function rowImpact(expense: { paidBy: string; amount: Paise; splits: Split[] }, meId: string): ImpactText {
  const impact = expenseImpact(expense, meId)
  if (impact > 0) return { label: 'you get', amount: impact, tone: 'positive' }
  if (impact < 0) return { label: 'you owe', amount: -impact, tone: 'negative' }
  if (expense.paidBy === meId) return { label: 'only you', tone: 'neutral' }
  return { label: 'not involved', tone: 'neutral' }
}

/**
 * One plain-language sentence explaining a split, e.g. "Rahul owes you ₹150".
 * Used for the live preview while adding and on the detail sheet.
 */
export function impactSentence(
  expense: { paidBy: string; amount: Paise; splits: Split[] },
  me: Member,
  memberById: Map<string, Member>,
): { text: string; tone: Tone } {
  const payer = memberById.get(expense.paidBy)
  const others = expense.splits.filter((s) => s.memberId !== me.id && s.share > 0)

  if (expense.paidBy === me.id) {
    if (others.length === 0) return { text: 'Just for you. Nobody owes anything.', tone: 'neutral' }
    if (others.length === 1) {
      const name = firstName(memberById.get(others[0].memberId))
      return { text: `${name} owes you ${formatMoney(others[0].share)}`, tone: 'positive' }
    }
    const total = others.reduce((sum, s) => sum + s.share, 0)
    return { text: `You get back ${formatMoney(total)}`, tone: 'positive' }
  }

  const myShare = shareOf(expense.splits, me.id)
  if (myShare > 0) return { text: `You owe ${firstName(payer)} ${formatMoney(myShare)}`, tone: 'negative' }
  return { text: "You're not part of this one", tone: 'neutral' }
}

export const toneText: Record<Tone, string> = {
  positive: 'text-positive',
  negative: 'text-negative',
  neutral: 'text-muted',
}

export const toneBg: Record<Tone, string> = {
  positive: 'bg-positive-bg text-positive',
  negative: 'bg-negative-bg text-negative',
  neutral: 'bg-surface-2 text-muted',
}
