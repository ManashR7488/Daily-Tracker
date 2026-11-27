import type { Paise } from './money'

export interface Split {
  memberId: string
  share: Paise
}

/**
 * Splits an amount equally between participants.
 * Leftover paise (₹100 / 3) go to the payer when they are part of the split,
 * otherwise to the first participants, one paisa each.
 */
export function splitEqually(amount: Paise, participantIds: string[], payerId: string): Split[] {
  if (participantIds.length === 0) throw new Error('Pick at least one person to split with')
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Amount must be more than zero')

  const n = participantIds.length
  const base = Math.floor(amount / n)
  let remainder = amount - base * n
  const splits = participantIds.map((memberId) => ({ memberId, share: base }))

  const payerIndex = participantIds.indexOf(payerId)
  if (payerIndex >= 0) {
    splits[payerIndex].share += remainder
  } else {
    for (let i = 0; remainder > 0; i++, remainder--) splits[i].share += 1
  }
  return splits
}

export function shareOf(splits: Split[], memberId: string): Paise {
  return splits.find((s) => s.memberId === memberId)?.share ?? 0
}
