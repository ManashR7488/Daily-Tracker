import { describe, expect, it } from 'vitest'
import { checkPin, hashPin, isValidPin } from './pin'

describe('PIN hashing', () => {
  it('accepts the right PIN and rejects others', async () => {
    const stored = await hashPin('4821', 1000)
    expect(await checkPin('4821', stored)).toBe(true)
    expect(await checkPin('4822', stored)).toBe(false)
    expect(await checkPin('', stored)).toBe(false)
  })

  it('never stores the PIN itself, and salts each hash', async () => {
    const a = await hashPin('1234', 1000)
    const b = await hashPin('1234', 1000)
    expect(JSON.stringify(a)).not.toContain('1234')
    expect(a.salt).not.toBe(b.salt)
    expect(a.hash).not.toBe(b.hash)
  })

  it('validates PIN format', () => {
    expect(isValidPin('0000')).toBe(true)
    expect(isValidPin('123')).toBe(false)
    expect(isValidPin('12a4')).toBe(false)
  })
})
