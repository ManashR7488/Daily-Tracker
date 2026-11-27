import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import { useAnimate } from 'motion/react'
import { useMemo, useState } from 'react'
import { Keypad } from '../components/Keypad'
import { Sheet, SheetTextButton } from '../components/Sheet'
import { Avatar, cx } from '../components/ui'
import type { Member } from '../db/db'
import { deleteSettlement, saveSettlement } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { todayKey } from '../domain/dates'
import { applyKey, evaluateAmount, formatMoney, hasOperator, paiseToInput, type KeypadKey } from '../domain/money'
import { toneBg, type Tone } from '../lib/feed'
import { success, tap, warn } from '../lib/haptics'
import { firstName } from '../lib/people'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'

export function SettleSheet({ memberId, depth }: { memberId?: string; depth: number }) {
  const { me, members, memberById, balances } = useTracker()
  const close = useNav((s) => s.close)

  // Roommates, plus removed people who still have a balance with you.
  const people = useMemo<Member[]>(() => {
    const current = members.filter((m) => !m.isMe)
    const removed = [...balances.keys()]
      .filter((id) => !current.some((m) => m.id === id))
      .map((id) => memberById.get(id))
      .filter((m): m is Member => !!m)
    return [...current, ...removed]
  }, [members, balances, memberById])

  const firstWithBalance = people.find((p) => balances.has(p.id))?.id
  const [personId, setPersonId] = useState(memberId ?? firstWithBalance ?? people[0]?.id)
  const balance = balances.get(personId ?? '') ?? 0
  const [flipped, setFlipped] = useState(false)
  // Default direction follows who owes whom; "Switch" covers advances and mistakes.
  const theyPay = balance >= 0 ? !flipped : flipped
  const owedInThisDirection = theyPay ? Math.max(balance, 0) : Math.max(-balance, 0)
  const [expr, setExpr] = useState(owedInThisDirection > 0 ? paiseToInput(owedInThisDirection) : '')
  const [amountRef, animate] = useAnimate()

  const person = personId ? memberById.get(personId) : undefined
  const name = firstName(person)
  const amount = evaluateAmount(expr)

  const reset = (nextPerson: string | undefined, nextFlipped: boolean) => {
    const b = balances.get(nextPerson ?? '') ?? 0
    const pay = b >= 0 ? !nextFlipped : nextFlipped
    const owed = pay ? Math.max(b, 0) : Math.max(-b, 0)
    setExpr(owed > 0 ? paiseToInput(owed) : '')
  }

  const after = useMemo((): { text: string; tone: Tone } => {
    if (amount === null || amount <= 0) return { text: 'Type how much was paid', tone: 'neutral' }
    const next = theyPay ? balance - amount : balance + amount
    if (next === 0) return { text: `This settles everything with ${name}`, tone: 'positive' }
    if (next > 0) return { text: `${name} will still owe you ${formatMoney(next)}`, tone: 'neutral' }
    return { text: `You'll owe ${name} ${formatMoney(-next)} after this`, tone: 'neutral' }
  }, [amount, theyPay, balance, name])

  if (!person) {
    return (
      <Sheet depth={depth} title="Settle up" left={<SheetTextButton onClick={close}>Close</SheetTextButton>}>
        <p className="px-6 pt-4 pb-10 text-center text-[16px] text-muted">
          Add a roommate in Settings first.
        </p>
      </Sheet>
    )
  }

  const from = theyPay ? person : me
  const to = theyPay ? me : person

  const save = async () => {
    if (amount === null || amount <= 0) {
      warn()
      void animate(amountRef.current, { x: [0, -12, 12, -7, 7, 0] }, { duration: 0.35 })
      return
    }
    const id = await saveSettlement({ from: from.id, to: to.id, amount, date: todayKey() })
    success()
    close()
    showToast('Payment recorded', { label: 'Undo', run: () => void deleteSettlement(id) })
  }

  return (
    <Sheet
      depth={depth}
      full
      title="Settle up"
      left={<SheetTextButton onClick={close}>Cancel</SheetTextButton>}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="scroll-area no-scrollbar min-h-0 flex-1">
          {people.length > 1 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pt-1 pb-3">
              {people.map((p) => {
                const selected = p.id === personId
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      tap()
                      setPersonId(p.id)
                      setFlipped(false)
                      reset(p.id, false)
                    }}
                    className={cx(
                      'pressable flex h-9 shrink-0 items-center gap-1.5 rounded-full pr-3.5 pl-1 text-[15px] font-medium',
                      selected ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink',
                    )}
                  >
                    <Avatar member={p} size="xs" />
                    {firstName(p)}
                  </button>
                )
              })}
            </div>
          )}

          {/* Who pays whom */}
          <div className="flex items-center justify-center gap-4 pt-3">
            <div className="flex w-20 flex-col items-center gap-1">
              <Avatar member={from} size="xl" />
              <span className="max-w-full truncate text-[14px] font-medium">{firstName(from)}</span>
            </div>
            <ArrowRight className="mb-6 size-7 text-faint" />
            <div className="flex w-20 flex-col items-center gap-1">
              <Avatar member={to} size="xl" />
              <span className="max-w-full truncate text-[14px] font-medium">{firstName(to)}</span>
            </div>
          </div>
          <div className="mt-2 flex items-center justify-center gap-2">
            <p className="text-[17px] font-semibold">
              {theyPay ? `${name} pays you` : `You pay ${name}`}
            </p>
            <button
              type="button"
              onClick={() => {
                tap()
                setFlipped(!flipped)
                reset(personId, !flipped)
              }}
              className="pressable flex h-8 items-center gap-1 rounded-full bg-surface-2 px-3 text-[13px] font-medium text-accent"
            >
              <ArrowLeftRight className="size-3.5" /> Switch
            </button>
          </div>

          <div ref={amountRef} className="px-5 pt-4 text-center">
            <p className={cx('tabular text-[52px] font-bold tracking-tight', (amount ?? 0) > 0 ? 'text-ink' : 'text-faint')}>
              {formatMoney(Math.max(amount ?? 0, 0))}
            </p>
            <p className="tabular h-5 text-[14px] text-muted">
              {hasOperator(expr) ? expr.replace(/([+−])/g, ' $1 ') : ''}
            </p>
          </div>

          {owedInThisDirection > 0 && amount !== owedInThisDirection && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setExpr(paiseToInput(owedInThisDirection))}
                className="pressable h-8 rounded-full bg-accent-bg px-3 text-[13px] font-medium text-accent"
              >
                Full amount {formatMoney(owedInThisDirection)}
              </button>
            </div>
          )}
        </div>

        <div className="shrink-0 px-3 pt-2 pb-3">
          <p className={cx('mb-2.5 rounded-xl px-3 py-2 text-center text-[14px] font-medium', toneBg[after.tone])}>
            {after.text}
          </p>
          <Keypad onKey={(k: KeypadKey) => setExpr((e) => applyKey(e, k))} onDone={save} doneLabel="Record" />
        </div>
      </div>
    </Sheet>
  )
}
