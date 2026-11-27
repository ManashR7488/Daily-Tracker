import { Delete, FingerprintPattern } from 'lucide-react'
import { useAnimate } from 'motion/react'
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { cx } from '../../components/ui'
import { tap, warn } from '../../lib/haptics'
import { PIN_LENGTH } from '../../lib/pin'

export type PinOutcome = 'ok' | 'wrong' | 'blocked' | void

/**
 * Phone-style PIN entry: four dots and a round keypad.
 * Submits by itself when the fourth digit is entered.
 */
export function PinPad({
  title,
  subtitle,
  error,
  onComplete,
  onFingerprint,
  onInput,
  wrongMessage = 'Wrong PIN. Try again.',
  blockedUntil = 0,
  footer,
}: {
  title: string
  subtitle?: string
  error?: string
  onComplete: (pin: string) => Promise<PinOutcome> | PinOutcome
  onFingerprint?: () => void
  /** Called on every key press, e.g. to clear an outside error message. */
  onInput?: () => void
  wrongMessage?: string
  blockedUntil?: number
  footer?: ReactNode
}) {
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [dotsRef, animate] = useAnimate()
  const busyRef = useRef(false)

  const blockedFor = Math.max(0, Math.ceil((blockedUntil - now) / 1000))

  // Tick the countdown while entry is paused.
  useEffect(() => {
    if (blockedUntil <= Date.now()) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [blockedUntil])

  const shake = () => {
    warn()
    return animate(dotsRef.current, { x: [0, -14, 14, -9, 9, -4, 0] }, { duration: 0.4 })
  }

  const press = async (key: string) => {
    if (busyRef.current) return
    if (blockedFor > 0) {
      void shake()
      return
    }
    tap()
    setWrong(false)
    onInput?.()
    if (key === 'back') {
      setPin((p) => p.slice(0, -1))
      return
    }
    const next = (pin + key).slice(0, PIN_LENGTH)
    setPin(next)
    if (next.length < PIN_LENGTH) return

    busyRef.current = true
    setBusy(true)
    const outcome = await onComplete(next)
    if (outcome === 'wrong') setWrong(true)
    if (outcome === 'wrong' || outcome === 'blocked') await shake()
    if (outcome !== 'ok') setPin('')
    busyRef.current = false
    setBusy(false)
    setNow(Date.now())
  }

  // Number keys on a computer keyboard work too.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement) return
    if (/^\d$/.test(e.key)) void press(e.key)
    else if (e.key === 'Backspace') void press('back')
  })
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e)
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const keyClass =
    'pressable flex size-[74px] items-center justify-center rounded-full text-[30px] font-normal tabular'

  const message =
    blockedFor > 0 ? `Too many tries. Try again in ${blockedFor}s` : wrong ? wrongMessage : error

  return (
    <div className="flex flex-col items-center">
      <p className="text-center text-[20px] font-semibold">{title}</p>
      <p className={cx('mt-1 h-5 text-center text-[14px]', message ? 'text-negative' : 'text-muted')}>
        {message ?? subtitle}
      </p>

      <div ref={dotsRef} className="my-7 flex gap-5" aria-label={`${pin.length} of ${PIN_LENGTH} digits entered`}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <span
            key={i}
            className={cx(
              'size-3.5 rounded-full transition-all duration-150',
              i < pin.length ? 'scale-110 bg-ink' : 'bg-transparent ring-2 ring-faint ring-inset',
              busy && 'opacity-60',
            )}
          />
        ))}
      </div>

      <div className="grid grid-cols-3 gap-x-7 gap-y-4" role="group" aria-label="PIN keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} type="button" onClick={() => void press(d)} className={cx(keyClass, 'bg-surface-2')}>
            {d}
          </button>
        ))}
        {onFingerprint ? (
          <button
            type="button"
            aria-label="Use fingerprint"
            onClick={() => {
              tap()
              onFingerprint()
            }}
            className={cx(keyClass, 'text-accent')}
          >
            <FingerprintPattern className="size-9" strokeWidth={1.6} />
          </button>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => void press('0')} className={cx(keyClass, 'bg-surface-2')}>
          0
        </button>
        <button
          type="button"
          aria-label="Delete"
          onClick={() => void press('back')}
          className={cx(keyClass, 'text-muted', pin.length === 0 && 'invisible')}
        >
          <Delete className="size-7" strokeWidth={1.8} />
        </button>
      </div>

      {footer && <div className="mt-6">{footer}</div>}
    </div>
  )
}
