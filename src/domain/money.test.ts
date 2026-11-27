import { describe, expect, it } from 'vitest'
import { applyKey, evaluateAmount, formatMoney, paiseToInput, parseRupees, type KeypadKey } from './money'

const type = (keys: KeypadKey[], start = '') => keys.reduce(applyKey, start)

describe('formatMoney', () => {
  it('formats whole rupees with Indian grouping', () => {
    expect(formatMoney(30000)).toBe('₹300')
    expect(formatMoney(12345600)).toBe('₹1,23,456')
  })
  it('shows paise only when there are any', () => {
    expect(formatMoney(1250)).toBe('₹12.50')
    expect(formatMoney(3333)).toBe('₹33.33')
  })
  it('adds a minus sign for negatives', () => {
    expect(formatMoney(-7500)).toBe('−₹75')
  })
})

describe('parseRupees', () => {
  it('parses plain numbers into paise', () => {
    expect(parseRupees('120')).toBe(12000)
    expect(parseRupees('12.5')).toBe(1250)
    expect(parseRupees('12.05')).toBe(1205)
    expect(parseRupees('.5')).toBe(50)
    expect(parseRupees('12.')).toBe(1200)
  })
  it('rejects junk', () => {
    expect(parseRupees('')).toBeNull()
    expect(parseRupees('.')).toBeNull()
    expect(parseRupees('1.234')).toBeNull()
    expect(parseRupees('abc')).toBeNull()
  })
})

describe('evaluateAmount', () => {
  it('adds and subtracts terms', () => {
    expect(evaluateAmount('120+180')).toBe(30000)
    expect(evaluateAmount('120+180−20')).toBe(28000)
    expect(evaluateAmount('0.1+0.2')).toBe(30)
  })
  it('ignores a trailing operator while typing', () => {
    expect(evaluateAmount('120+')).toBe(12000)
  })
  it('returns null for empty or broken input', () => {
    expect(evaluateAmount('')).toBeNull()
    expect(evaluateAmount('1++2')).toBeNull()
  })
})

describe('applyKey', () => {
  it('builds an expression', () => {
    expect(type(['1', '2', '0', '+', '1', '8', '0'])).toBe('120+180')
  })
  it('does not start with an operator', () => {
    expect(type(['+'])).toBe('')
  })
  it('replaces a repeated operator', () => {
    expect(type(['5', '+', '−'])).toBe('5−')
  })
  it('allows one decimal point per term and two decimals max', () => {
    expect(type(['1', '.', '.', '5', '5', '5'])).toBe('1.55')
    expect(type(['1', '.', '5', '+', '2', '.', '5'])).toBe('1.5+2.5')
  })
  it('adds a leading zero before a decimal point', () => {
    expect(type(['.', '5'])).toBe('0.5')
  })
  it('replaces a leading zero', () => {
    expect(type(['0', '7'])).toBe('7')
  })
  it('deletes and clears', () => {
    expect(applyKey('120', 'back')).toBe('12')
    expect(applyKey('120+5', 'clear')).toBe('')
  })
  it('caps very long numbers', () => {
    expect(type(['9', '9', '9', '9', '9', '9', '9', '9'])).toBe('9999999')
  })
})

describe('paiseToInput', () => {
  it('round-trips with parseRupees', () => {
    for (const paise of [0, 5, 50, 1250, 1205, 45000]) {
      expect(parseRupees(paiseToInput(paise))).toBe(paise)
    }
  })
})
