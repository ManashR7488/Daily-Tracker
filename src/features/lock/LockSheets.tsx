import { Check, FingerprintPattern } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Sheet, SheetTextButton } from '../../components/Sheet'
import { Button, cx } from '../../components/ui'
import { useTracker } from '../../db/TrackerProvider'
import { success, tap } from '../../lib/haptics'
import { isPasskeySupported } from '../../lib/passkey'
import {
  AUTO_LOCK_OPTIONS,
  addFingerprint,
  changePin,
  disableLock,
  enableLock,
  fingerprintErrorMessage,
  setAutoLock,
  useLock,
  verifyFingerprint,
  verifyPin,
} from '../../stores/lock'
import { useNav } from '../../stores/nav'
import { showToast } from '../../stores/toast'
import { PinPad } from './PinPad'

export function useFingerprintSupport(): boolean | undefined {
  const [supported, setSupported] = useState<boolean>()
  useEffect(() => {
    void isPasskeySupported().then(setSupported)
  }, [])
  return supported
}

type Step = 'current' | 'new' | 'confirm' | 'fingerprint'

/** Create a PIN (and offer fingerprint), or change an existing PIN. */
export function LockSetupSheet({ mode, depth }: { mode: 'create' | 'change'; depth: number }) {
  const close = useNav((s) => s.close)
  const passkey = useLock((s) => s.config?.passkey)
  const blockedUntil = useLock((s) => s.blockedUntil)
  const fingerprintSupported = useFingerprintSupport()
  const [step, setStep] = useState<Step>(mode === 'change' ? 'current' : 'new')
  const [first, setFirst] = useState('')
  const [mismatch, setMismatch] = useState(false)

  const finishCreate = () => {
    success()
    if (fingerprintSupported) setStep('fingerprint')
    else {
      close()
      showToast('App lock is on')
    }
  }

  return (
    <Sheet
      depth={depth}
      full
      title={mode === 'create' ? 'App lock' : 'Change PIN'}
      left={<SheetTextButton onClick={close}>{step === 'fingerprint' ? 'Skip' : 'Cancel'}</SheetTextButton>}
    >
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-8">
        {step === 'current' && (
          <PinPad
            key="current"
            title="Enter your current PIN"
            blockedUntil={blockedUntil}
            onFingerprint={
              passkey
                ? async () => {
                    if (await verifyFingerprint()) setStep('new')
                  }
                : undefined
            }
            onComplete={async (pin) => {
              const result = await verifyPin(pin)
              if (result === 'ok') setStep('new')
              return result
            }}
          />
        )}

        {step === 'new' && (
          <PinPad
            key="new"
            title={mode === 'create' ? 'Create a PIN' : 'Enter a new PIN'}
            subtitle="4 digits you'll use to open the app"
            error={mismatch ? "PINs didn't match. Try again." : undefined}
            onComplete={(pin) => {
              setFirst(pin)
              setMismatch(false)
              setStep('confirm')
            }}
          />
        )}

        {step === 'confirm' && (
          <PinPad
            key="confirm"
            title="Enter it again"
            subtitle="Just to be sure"
            wrongMessage="That didn't match"
            onComplete={async (pin) => {
              if (pin !== first) {
                setTimeout(() => {
                  setMismatch(true)
                  setStep('new')
                }, 420)
                return 'wrong'
              }
              if (mode === 'create') {
                await enableLock(pin)
                finishCreate()
              } else {
                await changePin(pin)
                success()
                close()
                showToast('PIN changed')
              }
              return 'ok'
            }}
          />
        )}

        {step === 'fingerprint' && <FingerprintOffer />}
      </div>
    </Sheet>
  )
}

function FingerprintOffer() {
  const close = useNav((s) => s.close)
  const { me } = useTracker()
  const [error, setError] = useState<string>()
  const [working, setWorking] = useState(false)

  const turnOn = async () => {
    setError(undefined)
    setWorking(true)
    try {
      await addFingerprint(me.name)
      success()
      close()
      showToast('App lock is on, with fingerprint')
    } catch (e) {
      setError(fingerprintErrorMessage(e))
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="flex w-full flex-col items-center text-center">
      <span className="flex size-20 items-center justify-center rounded-[26px] bg-accent-bg text-accent">
        <FingerprintPattern className="size-11" strokeWidth={1.6} />
      </span>
      <p className="mt-5 text-[24px] leading-tight font-bold tracking-tight">Unlock with your fingerprint?</p>
      <p className="mt-2 text-[15px] text-muted">
        Use your phone's fingerprint or face unlock instead of typing your PIN. Your PIN still works as a backup.
      </p>
      {error && <p className="mt-4 rounded-xl bg-negative-bg px-4 py-2 text-[14px] text-negative">{error}</p>}
      <div className="mt-8 flex w-full flex-col gap-2">
        <Button onClick={turnOn} disabled={working}>
          <FingerprintPattern className="size-5" /> Use fingerprint
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            close()
            showToast('App lock is on')
          }}
        >
          Not now
        </Button>
      </div>
    </div>
  )
}

/** Confirms it's you before turning the lock off. */
export function LockOffSheet({ depth }: { depth: number }) {
  const close = useNav((s) => s.close)
  const passkey = useLock((s) => s.config?.passkey)
  const blockedUntil = useLock((s) => s.blockedUntil)

  const turnOff = async () => {
    await disableLock()
    success()
    close()
    showToast('App lock is off')
  }

  return (
    <Sheet depth={depth} full title="Turn off app lock" left={<SheetTextButton onClick={close}>Cancel</SheetTextButton>}>
      <div className="flex flex-1 flex-col items-center justify-center px-6 pb-8">
        <PinPad
          title="Enter your PIN"
          subtitle="to turn off app lock"
          blockedUntil={blockedUntil}
          onFingerprint={
            passkey
              ? async () => {
                  if (await verifyFingerprint()) await turnOff()
                }
              : undefined
          }
          onComplete={async (pin) => {
            const result = await verifyPin(pin)
            if (result === 'ok') await turnOff()
            return result
          }}
        />
      </div>
    </Sheet>
  )
}

export function LockAfterSheet({ depth }: { depth: number }) {
  const close = useNav((s) => s.close)
  const current = useLock((s) => s.config?.autoLockMs ?? 60_000)
  return (
    <Sheet depth={depth} title="Lock after" left={<SheetTextButton onClick={close}>Done</SheetTextButton>}>
      <div className="px-4 pb-6">
        <p className="px-1 pb-3 text-center text-[14px] text-muted">
          How long the app can stay in the background before it asks again.
        </p>
        <div className="overflow-hidden rounded-2xl bg-surface-2/60">
          {AUTO_LOCK_OPTIONS.map((o) => (
            <button
              key={o.ms}
              type="button"
              onClick={async () => {
                tap()
                await setAutoLock(o.ms)
                close()
              }}
              className={cx(
                'flex h-13 w-full items-center px-4 text-left text-[16px] transition-colors active:bg-surface-2',
                '[&:not(:last-child)]:border-b [&:not(:last-child)]:border-line',
              )}
            >
              <span className="flex-1">{o.label}</span>
              {o.ms === current && <Check className="size-5 text-accent" strokeWidth={2.6} />}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  )
}
