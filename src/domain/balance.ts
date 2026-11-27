import type { Paise } from './money'
import { shareOf, type Split } from './split'

export interface ExpenseLike {
  paidBy: string
  amount: Paise
  splits: Split[]
}

export interface SettlementLike {
  from: string
  to: string
  amount: Paise
}

/**
 * How this expense changes `memberId`'s position.
 * Positive: others owe them for it. Negative: they owe for it. Zero: not involved.
 */
export function expenseImpact(expense: ExpenseLike, memberId: string): Paise {
  const myShare = shareOf(expense.splits, memberId)
  return expense.paidBy === memberId ? expense.amount - myShare : 0 - myShare
}

/**
 * What every other person owes `meId`, one pair at a time.
 * Positive: they owe me. Negative: I owe them. Settled people are left out.
 */
export function pairwiseBalances(
  meId: string,
  expenses: ExpenseLike[],
  settlements: SettlementLike[],
): Map<string, Paise> {
  const balances = new Map<string, Paise>()
  const add = (otherId: string, amount: Paise) =>
    balances.set(otherId, (balances.get(otherId) ?? 0) + amount)

  for (const expense of expenses) {
    if (expense.paidBy === meId) {
      for (const split of expense.splits) {
        if (split.memberId !== meId) add(split.memberId, split.share)
      }
    } else {
      const myShare = shareOf(expense.splits, meId)
      if (myShare > 0) add(expense.paidBy, -myShare)
    }
  }

  for (const s of settlements) {
    if (s.to === meId) add(s.from, -s.amount)
    else if (s.from === meId) add(s.to, s.amount)
  }

  for (const [id, amount] of balances) if (amount === 0) balances.delete(id)
  return balances
}

/** Each member's overall position. Positive: the group owes them. Sums to zero. */
export function netBalances(
  expenses: ExpenseLike[],
  settlements: SettlementLike[],
): Map<string, Paise> {
  const net = new Map<string, Paise>()
  const add = (id: string, amount: Paise) => net.set(id, (net.get(id) ?? 0) + amount)

  for (const e of expenses) {
    add(e.paidBy, e.amount)
    for (const s of e.splits) add(s.memberId, -s.share)
  }
  for (const s of settlements) {
    add(s.from, s.amount)
    add(s.to, -s.amount)
  }
  return net
}

export interface Transfer {
  from: string
  to: string
  amount: Paise
}

/** The fewest payments that settle everyone, matching the biggest debtor with the biggest creditor. */
export function simplifyDebts(net: Map<string, Paise>): Transfer[] {
  const debtors = [...net].filter(([, v]) => v < 0).map(([id, v]) => ({ id, left: -v }))
  const creditors = [...net].filter(([, v]) => v > 0).map(([id, v]) => ({ id, left: v }))
  const byLeft = (a: { left: number }, b: { left: number }) => b.left - a.left
  const transfers: Transfer[] = []

  while (debtors.length && creditors.length) {
    debtors.sort(byLeft)
    creditors.sort(byLeft)
    const d = debtors[0]
    const c = creditors[0]
    const amount = Math.min(d.left, c.left)
    transfers.push({ from: d.id, to: c.id, amount })
    d.left -= amount
    c.left -= amount
    if (d.left === 0) debtors.shift()
    if (c.left === 0) creditors.shift()
  }
  return transfers
}
