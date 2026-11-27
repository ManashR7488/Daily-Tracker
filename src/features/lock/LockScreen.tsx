import { TriangleAlert } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Avatar, Button } from '../../components/ui'
import { eraseEverything } from '../../db/repo'
import { useLoadState } from '../../db/TrackerProvider'
import { success } from '../../lib/haptics'
import { reloadLock, unlockWithFingerprint, unlockWithPin, useLock } from '../../stores/lock'
import { PinPad } from './PinPad'

export function LockScreen() {
  const passkey = useLock((s) => s.config?.passkey)
  const blockedUntil = useLock((s) => s.blockedUntil)
  const load = useLoadState()
  const me = load.status === 'ready' ? load.data.me : undefined
  const [forgot, setForgot] = useState(false)
  const [armed, setArmed] = useState(false)
  const [fingerprintFailed, setFingerprintFailed] = useState(false)
  const triedAuto = useRef(false)

  const fingerprint = async () => {
    setFingerprintFailed(false)
    if (await unlockWithFingerprint()) success()
    else setFingerprintFailed(true)
  }

  // Offer the fingerprint prompt straight away, like a banking app.
  // Some browsers only allow it after a tap; then the fingerprint key is there.
  useEffect(() => {
    if (!passkey || triedAuto.current) return
    triedAuto.current = true
    const id = setTimeout(() => {
      if (document.visibilityState === 'visible' && document.hasFocus()) {
        void unlockWithFingerprint().then((ok) => ok && success())
      }
    }, 350)
    return () => clearTimeout(id)
  }, [passkey])

  return (
    <motion.div
      className="fixed inset-0 z-[100] bg-bg"
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      <div className="mx-auto flex h-full max-w-[480px] flex-col items-center justify-center px-6 pt-safe pb-safe">
        {forgot ? (
          <div className="flex w-full flex-col items-center text-center">
            <span className="flex size-16 items-center justify-center rounded-[20px] bg-negative-bg text-negative">
              <TriangleAlert className="size-8" />
            </span>
            <p className="mt-4 text-[22px] font-semibold">Forgot your PIN?</p>
            <p className="mt-2 text-[15px] text-muted">
              Without your PIN or fingerprint, the app can't be opened. You can erase everything on this phone and
              start over. If you saved a backup, you can restore it afterwards.
            </p>
            <div className="mt-8 flex w-full flex-col gap-2">
              <Button
                variant="danger"
                onClick={async () => {
                  if (!armed) return setArmed(true)
                  await eraseEverything()
                  await reloadLock()
                }}
              >
                {armed ? 'Tap again to erase everything' : 'Erase and start over'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setForgot(false)
                  setArmed(false)
                }}
              >
                Back
              </Button>
            </div>
          </div>
        ) : (
          <>
            {me ? (
              <Avatar member={me} size="xl" />
            ) : (
              <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="size-16 rounded-[20px]" />
            )}
            <p className="mt-3 mb-8 text-[15px] text-muted">
              {me ? `Welcome back, ${me.name.split(' ')[0]}` : 'Daily Tracker is locked'}
            </p>
            <PinPad
              title="Enter your PIN"
              subtitle={passkey ? 'or use your fingerprint' : undefined}
              error={fingerprintFailed ? "Fingerprint didn't work. Try again or use your PIN." : undefined}
              blockedUntil={blockedUntil}
              onInput={() => setFingerprintFailed(false)}
              onComplete={async (pin) => {
                const result = await unlockWithPin(pin)
                if (result === 'ok') success()
                return result
              }}
              onFingerprint={passkey ? fingerprint : undefined}
              footer={
                <button
                  type="button"
                  onClick={() => setForgot(true)}
                  className="pressable h-10 px-3 text-[15px] font-medium text-accent"
                >
                  Forgot PIN?
                </button>
              }
            />
          </>
        )}
      </div>
    </motion.div>
  )
}
