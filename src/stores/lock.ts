import { create } from 'zustand'
import { db } from '../db/db'
import { forgetPasskey, registerPasskey, verifyPasskey, type PasskeyRecord } from '../lib/passkey'
import { checkPin, hashPin, type StoredPin } from '../lib/pin'

export interface LockConfig {
  pin: StoredPin
  passkey?: PasskeyRecord
  /** How long the app can sit in the background before it locks. 0 = immediately. */
  autoLockMs: number
}

export type LockStatus = 'checking' | 'locked' | 'unlocked'

interface LockState {
  status: LockStatus
  config: LockConfig | null
  /** Timestamp until which PIN entry is paused after too many wrong tries. */
  blockedUntil: number
}

export const useLock = create<LockState>(() => ({ status: 'checking', config: null, blockedUntil: 0 }))

export const AUTO_LOCK_OPTIONS = [
  { ms: 0, label: 'Immediately' },
  { ms: 60_000, label: 'After 1 minute' },
  { ms: 5 * 60_000, label: 'After 5 minutes' },
  { ms: 15 * 60_000, label: 'After 15 minutes' },
] as const

const CONFIG_KEY = 'lock'

async function save(config: LockConfig | null) {
  if (config) await db.settings.put({ key: CONFIG_KEY, value: config })
  else await db.settings.delete(CONFIG_KEY)
  useLock.setState({ config })
}

async function load(): Promise<LockConfig | null> {
  const row = await db.settings.get(CONFIG_KEY)
  return (row?.value as LockConfig | undefined) ?? null
}

// ---------- Wrong-PIN throttling ----------
// 5 wrong tries pause entry for 30s, then 1m, 2m… up to 15m. Survives reloads.

const THROTTLE_KEY = 'daily-tracker:pin-throttle'

function readThrottle(): { failures: number; blockedUntil: number } {
  try {
    const value = JSON.parse(localStorage.getItem(THROTTLE_KEY) ?? '{}') as Partial<{ failures: number; blockedUntil: number }>
    return { failures: value.failures ?? 0, blockedUntil: value.blockedUntil ?? 0 }
  } catch {
    return { failures: 0, blockedUntil: 0 }
  }
}

function writeThrottle(failures: number, blockedUntil: number) {
  localStorage.setItem(THROTTLE_KEY, JSON.stringify({ failures, blockedUntil }))
  useLock.setState({ blockedUntil })
}

function recordFailure() {
  const { failures } = readThrottle()
  const next = failures + 1
  const blockedUntil =
    next % 5 === 0 ? Date.now() + Math.min(30_000 * 2 ** (next / 5 - 1), 15 * 60_000) : 0
  writeThrottle(next, blockedUntil)
}

function clearFailures() {
  writeThrottle(0, 0)
}

// ---------- Pausing auto-lock during system prompts ----------
// The fingerprint sheet, file picker and share sheet can briefly hide the page.

let pauseCount = 0
let hiddenAt = 0

export async function withAutoLockPaused<T>(fn: () => Promise<T>): Promise<T> {
  pauseCount++
  try {
    return await fn()
  } finally {
    pauseCount--
    hiddenAt = Date.now()
  }
}

function onVisibilityChange() {
  const { config, status } = useLock.getState()
  if (!config || pauseCount > 0) return
  if (document.visibilityState === 'hidden') {
    hiddenAt = Date.now()
    // Lock straight away so the app switcher preview shows the lock screen.
    if (config.autoLockMs === 0 && status === 'unlocked') useLock.setState({ status: 'locked' })
  } else if (status === 'unlocked' && Date.now() - hiddenAt >= config.autoLockMs) {
    useLock.setState({ status: 'locked' })
  }
}

export async function initLock() {
  const config = await load()
  useLock.setState({
    config,
    status: config ? 'locked' : 'unlocked',
    blockedUntil: readThrottle().blockedUntil,
  })
  document.addEventListener('visibilitychange', onVisibilityChange)
}

/** Re-read after the data is erased or restored. */
export async function reloadLock() {
  const config = await load()
  useLock.setState({ config, status: 'unlocked' })
}

// ---------- Unlocking ----------

export type PinResult = 'ok' | 'wrong' | 'blocked'

/** Checks a PIN without unlocking (used to confirm before changing security settings). */
export async function verifyPin(pin: string): Promise<PinResult> {
  const { config } = useLock.getState()
  if (!config) return 'ok'
  if (readThrottle().blockedUntil > Date.now()) return 'blocked'
  if (await checkPin(pin, config.pin)) {
    clearFailures()
    return 'ok'
  }
  recordFailure()
  return readThrottle().blockedUntil > Date.now() ? 'blocked' : 'wrong'
}

export async function unlockWithPin(pin: string): Promise<PinResult> {
  const result = await verifyPin(pin)
  if (result === 'ok') useLock.setState({ status: 'unlocked' })
  return result
}

/** Must be called straight from a tap: browsers only show the fingerprint prompt after a user action. */
export async function verifyFingerprint(): Promise<boolean> {
  const passkey = useLock.getState().config?.passkey
  if (!passkey) return false
  try {
    const ok = await withAutoLockPaused(() => verifyPasskey(passkey))
    if (ok) clearFailures()
    return ok
  } catch {
    return false
  }
}

export async function unlockWithFingerprint(): Promise<boolean> {
  const ok = await verifyFingerprint()
  if (ok) useLock.setState({ status: 'unlocked' })
  return ok
}

export function lockNow() {
  if (useLock.getState().config) useLock.setState({ status: 'locked' })
}

// ---------- Settings ----------

export async function enableLock(pin: string) {
  await save({ pin: await hashPin(pin), autoLockMs: 60_000 })
  clearFailures()
}

export async function changePin(pin: string) {
  const { config } = useLock.getState()
  if (!config) return enableLock(pin)
  await save({ ...config, pin: await hashPin(pin) })
}

export async function disableLock() {
  const passkey = useLock.getState().config?.passkey
  if (passkey) await forgetPasskey(passkey)
  await save(null)
}

/** Must be called straight from a tap. Throws with a readable message on failure. */
export async function addFingerprint(displayName: string) {
  const record = await withAutoLockPaused(() => registerPasskey(displayName))
  const { config } = useLock.getState()
  if (!config) return
  if (config.passkey) await forgetPasskey(config.passkey)
  await save({ ...config, passkey: record })
}

export async function removeFingerprint() {
  const { config } = useLock.getState()
  if (!config?.passkey) return
  await forgetPasskey(config.passkey)
  await save({ pin: config.pin, autoLockMs: config.autoLockMs })
}

export async function setAutoLock(ms: number) {
  const { config } = useLock.getState()
  if (config) await save({ ...config, autoLockMs: ms })
}

export function autoLockLabel(ms: number): string {
  return AUTO_LOCK_OPTIONS.find((o) => o.ms === ms)?.label ?? 'After 1 minute'
}

/** Turns a WebAuthn error into something a person can act on. */
export function fingerprintErrorMessage(error: unknown): string {
  const name = (error as Error)?.name
  if (name === 'NotAllowedError' || name === 'AbortError') return 'Fingerprint setup was cancelled.'
  if (name === 'InvalidStateError') return 'Fingerprint unlock is already set up on this phone.'
  if (name === 'SecurityError') return 'Fingerprint unlock needs the app to be opened over HTTPS.'
  return (error as Error)?.message || "Couldn't set up fingerprint unlock."
}
