import { describe, expect, it } from 'vitest'
import { concatBytes, fromBase64Url, randomBytes, sha256, toBase64Url } from './bytes'
import { derToRaw, verifyAssertion, type AssertionInput } from './passkey'

const ORIGIN = 'https://manashr7488.github.io'
const RP_ID = 'manashr7488.github.io'

/** Encodes raw r‖s the way a real authenticator does (ASN.1 DER). */
function rawToDer(raw: Uint8Array): Uint8Array<ArrayBuffer> {
  const int = (bytes: Uint8Array) => {
    let i = 0
    while (i < bytes.length - 1 && bytes[i] === 0) i++
    let v = bytes.slice(i)
    if (v[0] & 0x80) v = concatBytes(new Uint8Array([0]), v)
    return concatBytes(new Uint8Array([0x02, v.length]), v)
  }
  const half = raw.length / 2
  const body = concatBytes(int(raw.slice(0, half)), int(raw.slice(half)))
  return concatBytes(new Uint8Array([0x30, body.length]), body)
}

/** Plays the part of the phone's authenticator for one unlock. */
async function fakeAssertion(opts: { flags?: number; origin?: string; challenge?: Uint8Array; type?: string } = {}) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const publicKey = new Uint8Array(await crypto.subtle.exportKey('spki', keys.publicKey))
  const expectedChallenge = randomBytes(32)

  const clientDataJSON = new TextEncoder().encode(
    JSON.stringify({
      type: opts.type ?? 'webauthn.get',
      challenge: toBase64Url(opts.challenge ?? expectedChallenge),
      origin: opts.origin ?? ORIGIN,
    }),
  )
  const authenticatorData = concatBytes(
    await sha256(new TextEncoder().encode(RP_ID)),
    new Uint8Array([opts.flags ?? 0x05]),
    new Uint8Array([0, 0, 0, 1]),
  )
  const signedData = concatBytes(authenticatorData, await sha256(clientDataJSON))
  const raw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, keys.privateKey, signedData))

  const input: AssertionInput = {
    publicKey,
    alg: -7,
    authenticatorData,
    clientDataJSON,
    signature: rawToDer(raw),
    expectedChallenge,
    expectedOrigin: ORIGIN,
    rpId: RP_ID,
  }
  return input
}

describe('verifyAssertion', () => {
  it('accepts a correctly signed, user-verified unlock', async () => {
    expect(await verifyAssertion(await fakeAssertion())).toBe(true)
  })

  it('rejects a tap without fingerprint/face verification', async () => {
    expect(await verifyAssertion(await fakeAssertion({ flags: 0x01 }))).toBe(false)
  })

  it('rejects a replayed or wrong challenge', async () => {
    expect(await verifyAssertion(await fakeAssertion({ challenge: randomBytes(32) }))).toBe(false)
  })

  it('rejects another website', async () => {
    expect(await verifyAssertion(await fakeAssertion({ origin: 'https://evil.example' }))).toBe(false)
  })

  it('rejects a registration response used as an unlock', async () => {
    expect(await verifyAssertion(await fakeAssertion({ type: 'webauthn.create' }))).toBe(false)
  })

  it('rejects a tampered signature', async () => {
    const input = await fakeAssertion()
    input.signature[input.signature.length - 1] ^= 0xff
    expect(await verifyAssertion(input)).toBe(false)
  })

  it("rejects someone else's key", async () => {
    const input = await fakeAssertion()
    const other = await fakeAssertion()
    expect(await verifyAssertion({ ...input, publicKey: other.publicKey })).toBe(false)
  })
})

describe('derToRaw', () => {
  it('round-trips signatures, including ones with leading zero bytes', () => {
    const raw = concatBytes(new Uint8Array([0, 0x7f]), randomBytes(30), new Uint8Array([0x80]), randomBytes(31))
    expect(derToRaw(rawToDer(raw), 32)).toEqual(raw)
  })
  it('rejects junk', () => {
    expect(derToRaw(new Uint8Array([1, 2, 3]), 32)).toBeNull()
  })
})

describe('base64url', () => {
  it('round-trips', () => {
    const bytes = randomBytes(33)
    expect(fromBase64Url(toBase64Url(bytes))).toEqual(bytes)
  })
})
