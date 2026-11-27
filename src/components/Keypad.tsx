import { Delete } from 'lucide-react'
import { useRef } from 'react'
import type { KeypadKey } from '../domain/money'
import { tap } from '../lib/haptics'
import { cx } from './ui'

const ROWS: KeypadKey[][] = [
  ['1', '2', '3', '+'],
  ['4', '5', '6', '−'],
  ['7', '8', '9', 'back'],
]

/** Calculator-style keypad. + and − let you add up bills from several shops. */
export function Keypad({
  onKey,
  onDone,
  doneLabel,
}: {
  onKey: (key: KeypadKey) => void
  onDone: () => void
  doneLabel: string
}) {
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const heldClear = useRef(false)

  const press = (key: KeypadKey) => {
    if (key === 'back' && heldClear.current) {
      heldClear.current = false
      return
    }
    tap()
    onKey(key)
  }

  const startHold = () => {
    heldClear.current = false
    holdTimer.current = setTimeout(() => {
      heldClear.current = true
      tap(20)
      onKey('clear')
    }, 450)
  }
  const endHold = () => clearTimeout(holdTimer.current)

  const keyClass =
    'pressable flex h-[52px] items-center justify-center rounded-2xl text-[24px] font-medium tabular'

  return (
    <div className="grid grid-cols-4 gap-2" role="group" aria-label="Amount keypad">
      {ROWS.flat().map((key) => {
        const isOp = key === '+' || key === '−'
        const isBack = key === 'back'
        return (
          <button
            key={key}
            type="button"
            aria-label={isBack ? 'Delete (hold to clear)' : key === '−' ? 'Minus' : key === '+' ? 'Plus' : key}
            onClick={() => press(key)}
            onPointerDown={isBack ? startHold : undefined}
            onPointerUp={isBack ? endHold : undefined}
            onPointerLeave={isBack ? endHold : undefined}
            onContextMenu={(e) => e.preventDefault()}
            className={cx(keyClass, isOp || isBack ? 'bg-surface-2 text-accent' : 'bg-surface-2 text-ink')}
          >
            {isBack ? <Delete className="size-6" strokeWidth={2} /> : key}
          </button>
        )
      })}
      <button type="button" onClick={() => press('.')} className={cx(keyClass, 'bg-surface-2 text-ink')}>
        .
      </button>
      <button type="button" onClick={() => press('0')} className={cx(keyClass, 'bg-surface-2 text-ink')}>
        0
      </button>
      <button
        type="button"
        onClick={onDone}
        className={cx(keyClass, 'col-span-2 bg-primary text-[18px] font-semibold text-on-primary')}
      >
        {doneLabel}
      </button>
    </div>
  )
}
