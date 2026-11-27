import { concatBytes, equalBytes, fromBase64Url, randomBytes, sha256, toBase64Url } from './bytes'

/**
 * Fingerprint / face unlock through a passkey (WebAuthn).
 *
 * There's no server, so the check runs on the phone: we create a passkey once,
 * then each unlock asks the phone to sign a fresh random challenge after a
 * biometric check, and we verify that signature with the stored public key.
 * This keeps out someone holding your unlocked phone. It doesn't encrypt the data.
 */

export interface PasskeyRecord {
  credentialId: string
  /** DER SubjectPublicKeyInfo, base64url */
  publicKey: string
  /** COSE algorithm: -7 = ES256, -257 = RS256 */
  alg: number
  createdAt: number
}

const ES256 = -7
const RS256 = -257

export async function isPasskeySupported(): Promise<boolean> {
  if (!window.isSecureContext || typeof PublicKeyCredential === 'undefined') return false
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
  } catch {
    return false
  }
}

export async function registerPasskey(displayName: string): Promise<PasskeyRecord> {
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: randomBytes(32),
      rp: { name: 'Daily Tracker' },
      user: { id: randomBytes(16), name: displayName, displayName },
      pubKeyCredParams: [
        { type: 'public-key', alg: ES256 },
        { type: 'public-key', alg: RS256 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        userVerification: 'required',
        residentKey: 'discouraged',
      },
      attestation: 'none',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!credential) throw new Error('Fingerprint setup was cancelled.')

  const response = credential.response as AuthenticatorAttestationResponse
  const publicKey = response.getPublicKey()
  const alg = response.getPublicKeyAlgorithm()
  if (!publicKey || (alg !== ES256 && alg !== RS256)) {
    throw new Error("This phone's fingerprint unlock isn't supported.")
  }
  return {
    credentialId: toBase64Url(credential.rawId),
    publicKey: toBase64Url(publicKey),
    alg,
    createdAt: Date.now(),
  }
}

/** Asks for fingerprint/face and returns true only if the signed response checks out. */
export async function verifyPasskey(record: PasskeyRecord): Promise<boolean> {
  const challenge = randomBytes(32)
  const credential = (await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [{ type: 'public-key', id: fromBase64Url(record.credentialId) }],
      userVerification: 'required',
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!credential) return false
  if (toBase64Url(credential.rawId) !== record.credentialId) return false

  const response = credential.response as AuthenticatorAssertionResponse
  return verifyAssertion({
    publicKey: fromBase64Url(record.publicKey),
    alg: record.alg,
    authenticatorData: new Uint8Array(response.authenticatorData),
    clientDataJSON: new Uint8Array(response.clientDataJSON),
    signature: new Uint8Array(response.signature),
    expectedChallenge: challenge,
    expectedOrigin: location.origin,
    rpId: location.hostname,
  })
}

/** Lets the phone's password manager hide a passkey we no longer use (where supported). */
export async function forgetPasskey(record: PasskeyRecord) {
  try {
    await PublicKeyCredential.signalUnknownCredential?.({
      rpId: location.hostname,
      credentialId: record.credentialId,
    })
  } catch {
    // Not supported on this browser; the passkey just stays unused.
  }
}

// ---------- Verification (pure, unit tested) ----------

const FLAG_USER_PRESENT = 0x01
const FLAG_USER_VERIFIED = 0x04

export interface AssertionInput {
  publicKey: Uint8Array<ArrayBuffer>
  alg: number
  authenticatorData: Uint8Array<ArrayBuffer>
  clientDataJSON: Uint8Array<ArrayBuffer>
  signature: Uint8Array<ArrayBuffer>
  expectedChallenge: Uint8Array
  expectedOrigin: string
  rpId: string
}

export async function verifyAssertion(input: AssertionInput): Promise<boolean> {
  let clientData: { type?: string; challenge?: string; origin?: string }
  try {
    clientData = JSON.parse(new TextDecoder().decode(input.clientDataJSON))
  } catch {
    return false
  }
  if (clientData.type !== 'webauthn.get') return false
  if (clientData.challenge !== toBase64Url(input.expectedChallenge)) return false
  if (clientData.origin !== input.expectedOrigin) return false

  const authData = input.authenticatorData
  if (authData.length < 37) return false
  const rpIdHash = await sha256(new TextEncoder().encode(input.rpId))
  if (!equalBytes(authData.slice(0, 32), rpIdHash)) return false
  const flags = authData[32]
  // Fingerprint/face/PIN must actually have been checked, not just a tap.
  if (!(flags & FLAG_USER_PRESENT) || !(flags & FLAG_USER_VERIFIED)) return false

  const signedData = concatBytes(authData, await sha256(input.clientDataJSON))
  try {
    if (input.alg === ES256) {
      const key = await crypto.subtle.importKey('spki', input.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, [
        'verify',
      ])
      const raw = derToRaw(input.signature, 32)
      if (!raw) return false
      return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw, signedData)
    }
    if (input.alg === RS256) {
      const key = await crypto.subtle.importKey(
        'spki',
        input.publicKey,
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify'],
      )
      return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, input.signature, signedData)
    }
  } catch {
    return false
  }
  return false
}

/**
 * Authenticators return ECDSA signatures in DER (ASN.1) form;
 * WebCrypto wants the raw r‖s form. Returns null for malformed input.
 */
export function derToRaw(der: Uint8Array, size: number): Uint8Array<ArrayBuffer> | null {
  let i = 0
  if (der[i++] !== 0x30) return null
  let seqLen = der[i++]
  if (seqLen & 0x80) {
    const n = seqLen & 0x7f
    seqLen = 0
    for (let k = 0; k < n; k++) seqLen = (seqLen << 8) | der[i++]
  }
  if (i + seqLen !== der.length) return null

  const readInt = (): Uint8Array | null => {
    if (der[i++] !== 0x02) return null
    const len = der[i++]
    if (len === undefined || i + len > der.length) return null
    let value = der.slice(i, i + len)
    i += len
    while (value.length > size && value[0] === 0) value = value.slice(1)
    if (value.length > size) return null
    const padded = new Uint8Array(size)
    padded.set(value, size - value.length)
    return padded
  }

  const r = readInt()
  const s = readInt()
  if (!r || !s || i !== der.length) return null
  return concatBytes(r, s)
}
