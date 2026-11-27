import { equalBytes, fromBase64Url, randomBytes, toBase64Url } from './bytes'

export const PIN_LENGTH = 4

export interface StoredPin {
  salt: string
  hash: string
  iterations: number
}

const DEFAULT_ITERATIONS = 150_000

async function derive(pin: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
  return new Uint8Array(bits)
}

/** Salted PBKDF2 hash, so the PIN itself is never stored. */
export async function hashPin(pin: string, iterations = DEFAULT_ITERATIONS): Promise<StoredPin> {
  const salt = randomBytes(16)
  const hash = await derive(pin, salt, iterations)
  return { salt: toBase64Url(salt), hash: toBase64Url(hash), iterations }
}

export async function checkPin(pin: string, stored: StoredPin): Promise<boolean> {
  const hash = await derive(pin, fromBase64Url(stored.salt), stored.iterations)
  return equalBytes(hash, fromBase64Url(stored.hash))
}

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin)
}
