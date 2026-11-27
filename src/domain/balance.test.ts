import { describe, expect, it } from 'vitest'
import {
  expenseImpact,
  netBalances,
  pairwiseBalances,
  simplifyDebts,
  type ExpenseLike,
  type SettlementLike,
} from './balance'
import { splitEqually } from './split'

const expense = (paidBy: string, amount: number, among: string[]): ExpenseLike => ({
  paidBy,
  amount,
  splits: splitEqually(amount, among, paidBy),
})

describe('splitEqually', () => {
  it('splits evenly when it divides', () => {
    expect(splitEqually(30000, ['me', 'rahul'], 'me')).toEqual([
      { memberId: 'me', share: 15000 },
      { memberId: 'rahul', share: 15000 },
    ])
  })
  it('gives leftover paise to the payer', () => {
    const splits = splitEqually(10000, ['me', 'rahul', 'amit'], 'rahul')
    expect(splits.map((s) => s.share)).toEqual([3333, 3334, 3333])
  })
  it('spreads leftovers when the payer is not sharing', () => {
    const splits = splitEqually(10001, ['rahul', 'amit', 'neha'], 'me')
    expect(splits.map((s) => s.share)).toEqual([3334, 3334, 3333])
  })
  it('always adds up to the amount', () => {
    for (const amount of [1, 7, 99, 10000, 33333]) {
      for (const n of [1, 2, 3, 4, 7]) {
        const ids = Array.from({ length: n }, (_, i) => `m${i}`)
        const total = splitEqually(amount, ids, 'm0').reduce((sum, s) => sum + s.share, 0)
        expect(total).toBe(amount)
      }
    }
  })
  it('refuses an empty split or zero amount', () => {
    expect(() => splitEqually(100, [], 'me')).toThrow()
    expect(() => splitEqually(0, ['me'], 'me')).toThrow()
  })
})

describe('pairwiseBalances', () => {
  // The worked example from the planning chat: 3 roommates, 3 purchases.
  const expenses = [
    expense('me', 30000, ['me', 'rahul', 'amit']),
    expense('rahul', 15000, ['me', 'rahul', 'amit']),
    expense('amit', 90000, ['me', 'rahul', 'amit']),
  ]

  it('tracks what each person owes me', () => {
    const b = pairwiseBalances('me', expenses, [])
    expect(b.get('rahul')).toBe(10000 - 5000)
    expect(b.get('amit')).toBe(10000 - 30000)
  })

  it('two roommates: I pay ₹300 for vegetables, Rahul owes ₹150', () => {
    const b = pairwiseBalances('me', [expense('me', 30000, ['me', 'rahul'])], [])
    expect(b.get('rahul')).toBe(15000)
  })

  it('leaves out people who are not part of an expense', () => {
    const b = pairwiseBalances('me', [expense('me', 20000, ['me', 'rahul'])], [])
    expect(b.has('amit')).toBe(false)
  })

  it('settlements reduce the balance and drop settled people', () => {
    const exp = [expense('me', 30000, ['me', 'rahul'])]
    const partial: SettlementLike[] = [{ from: 'rahul', to: 'me', amount: 5000 }]
    expect(pairwiseBalances('me', exp, partial).get('rahul')).toBe(10000)
    const full: SettlementLike[] = [{ from: 'rahul', to: 'me', amount: 15000 }]
    expect(pairwiseBalances('me', exp, full).has('rahul')).toBe(false)
  })

  it('paying someone I owe brings me back to zero', () => {
    const exp = [expense('rahul', 15000, ['me', 'rahul'])]
    expect(pairwiseBalances('me', exp, []).get('rahul')).toBe(-7500)
    const paid: SettlementLike[] = [{ from: 'me', to: 'rahul', amount: 7500 }]
    expect(pairwiseBalances('me', exp, paid).size).toBe(0)
  })
})

describe('netBalances', () => {
  it('always sums to zero', () => {
    const net = netBalances(
      [expense('me', 10000, ['me', 'rahul', 'amit']), expense('amit', 777, ['rahul', 'amit'])],
      [{ from: 'rahul', to: 'me', amount: 1000 }],
    )
    const sum = [...net.values()].reduce((a, b) => a + b, 0)
    expect(sum).toBe(0)
  })
})

describe('expenseImpact', () => {
  it('is what others owe me when I paid', () => {
    expect(expenseImpact(expense('me', 30000, ['me', 'rahul']), 'me')).toBe(15000)
  })
  it('is my share as a negative when someone else paid', () => {
    expect(expenseImpact(expense('rahul', 15000, ['me', 'rahul']), 'me')).toBe(-7500)
  })
  it('is zero when I am left out', () => {
    expect(expenseImpact(expense('rahul', 15000, ['rahul', 'amit']), 'me')).toBe(0)
  })
})

describe('simplifyDebts', () => {
  it('settles the planning example in two payments', () => {
    const net = new Map([
      ['me', -15000],
      ['rahul', -30000],
      ['amit', 45000],
    ])
    expect(simplifyDebts(net)).toEqual([
      { from: 'rahul', to: 'amit', amount: 30000 },
      { from: 'me', to: 'amit', amount: 15000 },
    ])
  })
  it('returns nothing when everyone is settled', () => {
    expect(simplifyDebts(new Map([['me', 0]]))).toEqual([])
  })
})
