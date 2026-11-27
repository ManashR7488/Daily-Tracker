import { CalendarDays, Check } from 'lucide-react'
import { useAnimate } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Keypad } from '../components/Keypad'
import { Sheet, SheetTextButton } from '../components/Sheet'
import { Avatar, cx } from '../components/ui'
import type { Member } from '../db/db'
import { deleteExpense, saveExpense } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { dayLabel, todayKey } from '../domain/dates'
import { applyKey, evaluateAmount, formatMoney, hasOperator, paiseToInput, type KeypadKey } from '../domain/money'
import { splitEqually } from '../domain/split'
import { CATEGORIES, getCategory, toneTile, type CategoryId } from '../lib/categories'
import { impactSentence, toneBg } from '../lib/feed'
import { success, tap, warn } from '../lib/haptics'
import { firstName } from '../lib/people'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'

export function AddExpenseSheet({ expenseId, depth }: { expenseId?: string; depth: number }) {
  const { me, members, memberById, expenses } = useTracker()
  const close = useNav((s) => s.close)
  const existing = expenseId ? expenses.find((e) => e.id === expenseId) : undefined

  // People to choose from: current roommates, plus anyone removed who is on this expense.
  const people = useMemo<Member[]>(() => {
    const extra = existing
      ? [existing.paidBy, ...existing.splits.map((s) => s.memberId)]
          .filter((id) => !members.some((m) => m.id === id))
          .map((id) => memberById.get(id))
          .filter((m): m is Member => !!m)
      : []
    return [...members, ...new Set(extra)]
  }, [members, memberById, existing])

  const [expr, setExpr] = useState(existing ? paiseToInput(existing.amount) : '')
  const [category, setCategory] = useState<CategoryId>(existing?.category ?? expenses[0]?.category ?? 'vegetables')
  const [title, setTitle] = useState(
    existing && existing.title !== getCategory(existing.category).label ? existing.title : '',
  )
  const [date, setDate] = useState(existing?.date ?? todayKey())
  const [paidBy, setPaidBy] = useState(existing?.paidBy ?? me.id)
  const [included, setIncluded] = useState<Set<string>>(
    () => new Set(existing ? existing.splits.map((s) => s.memberId) : members.map((m) => m.id)),
  )

  const amount = evaluateAmount(expr)
  const participantIds = people.filter((p) => included.has(p.id)).map((p) => p.id)
  const [amountRef, animate] = useAnimate()
  const dateInput = useRef<HTMLInputElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)

  // Bring the selected category into view when editing.
  useEffect(() => {
    chipsRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [])

  const preview = useMemo(() => {
    if (amount === null || amount <= 0) return { text: 'Type the amount on the keypad', tone: 'neutral' as const }
    if (participantIds.length === 0) return { text: 'Pick at least one person to split with', tone: 'negative' as const }
    const splits = splitEqually(amount, participantIds, paidBy)
    const shares = new Set(splits.map((s) => s.share))
    const each =
      participantIds.length === 1
        ? ''
        : shares.size === 1
          ? `${formatMoney(splits[0].share)} each · `
          : `About ${formatMoney(Math.floor(amount / participantIds.length))} each · `
    const sentence = impactSentence({ paidBy, amount, splits }, me, memberById)
    return { text: each + sentence.text, tone: sentence.tone }
  }, [amount, participantIds, paidBy, me, memberById])

  const shake = () => {
    warn()
    void animate(amountRef.current, { x: [0, -12, 12, -7, 7, 0] }, { duration: 0.35 })
  }

  const toggle = (id: string) => {
    tap()
    setIncluded((set) => {
      const next = new Set(set)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const save = async () => {
    if (amount === null || amount <= 0 || participantIds.length === 0) return shake()
    const savedId = await saveExpense(
      {
        title: title.trim() || getCategory(category).label,
        category,
        amount,
        date,
        paidBy,
        participantIds,
      },
      existing?.id,
    )
    success()
    close()
    if (existing) showToast('Expense updated')
    else showToast('Expense added', { label: 'Undo', run: () => void deleteExpense(savedId) })
  }

  const onKey = (key: KeypadKey) => setExpr((e) => applyKey(e, key))
  const total = amount ?? 0
  const big = formatMoney(Math.max(total, 0))

  return (
    <Sheet
      depth={depth}
      full
      title={existing ? 'Edit expense' : 'Add expense'}
      left={<SheetTextButton onClick={close}>Cancel</SheetTextButton>}
      right={
        <label
          onPointerDown={(e) => e.stopPropagation()}
          className="pressable relative mr-1 flex h-9 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-[14px] font-medium"
        >
          <CalendarDays className="size-4 text-muted" />
          {dayLabel(date)}
          <input
            ref={dateInput}
            type="date"
            aria-label="Date"
            value={date}
            max={todayKey()}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            onClick={() => {
              try {
                dateInput.current?.showPicker?.()
              } catch {
                // Picker already open, or not supported: the native input still works.
              }
            }}
            className="absolute inset-0 opacity-0"
          />
        </label>
      }
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="scroll-area no-scrollbar min-h-0 flex-1">
          {/* Amount */}
          <div ref={amountRef} className="px-5 pt-3 pb-2 text-center">
            <p
              className={cx(
                'tabular font-bold tracking-tight transition-[font-size]',
                big.length > 10 ? 'text-[38px]' : 'text-[52px]',
                total > 0 ? 'text-ink' : 'text-faint',
              )}
            >
              {big}
            </p>
            <p className="tabular h-5 text-[14px] text-muted">
              {hasOperator(expr) ? expr.replace(/([+−])/g, ' $1 ') : expr ? '' : 'Tip: use + to add up several bills'}
            </p>
          </div>

          {/* Category */}
          <div ref={chipsRef} className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2">
            {CATEGORIES.map((c) => {
              const selected = c.id === category
              const Icon = c.icon
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    tap()
                    setCategory(c.id)
                  }}
                  className={cx(
                    'pressable flex h-10 shrink-0 items-center gap-1.5 rounded-full pr-4 pl-1.5 text-[15px] font-medium',
                    selected ? 'bg-primary text-on-primary' : 'bg-surface-2 text-ink',
                  )}
                >
                  <span className={cx('flex size-7 items-center justify-center rounded-full', toneTile[c.tone])}>
                    <Icon className="size-4" />
                  </span>
                  {c.label}
                </button>
              )
            })}
          </div>

          {/* What was it */}
          <div className="px-4 pt-1 pb-1">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`What was it? (${getCategory(category).label})`}
              enterKeyHint="done"
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="h-11 w-full rounded-xl bg-surface-2 px-4 text-[16px] outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40"
            />
          </div>

          {/* Paid by */}
          <div className="flex items-center gap-3 px-4 pt-3">
            <span className="w-[72px] shrink-0 text-[14px] text-muted">Paid by</span>
            <div className="no-scrollbar -my-1 flex flex-1 gap-2 overflow-x-auto py-1">
              {people.map((p) => {
                const selected = p.id === paidBy
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      tap()
                      setPaidBy(p.id)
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
          </div>

          {/* Split between */}
          <div className="flex items-start gap-3 px-4 pt-3">
            <span className="w-[72px] shrink-0 pt-2 text-[14px] leading-tight text-muted">Split between</span>
            <div className="no-scrollbar flex flex-1 gap-3 overflow-x-auto">
              {people.map((p) => {
                const on = included.has(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    aria-label={`Include ${firstName(p)}`}
                    onClick={() => toggle(p.id)}
                    className="pressable flex w-12 shrink-0 flex-col items-center gap-1"
                  >
                    <span className="relative">
                      <Avatar
                        member={p}
                        size="lg"
                        className={cx('transition-all', on ? '' : 'opacity-35 grayscale')}
                      />
                      <span
                        className={cx(
                          'absolute -right-0.5 -bottom-0.5 flex size-5 items-center justify-center rounded-full ring-2 ring-surface transition-all',
                          on ? 'scale-100 bg-primary text-on-primary' : 'scale-0',
                        )}
                      >
                        <Check className="size-3" strokeWidth={3.5} />
                      </span>
                    </span>
                    <span className={cx('max-w-full truncate text-[12px]', on ? 'text-ink' : 'text-faint line-through')}>
                      {firstName(p)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
          <p className="px-4 pt-1 pl-[100px] text-[12px] text-faint">Tap a person to leave them out</p>
        </div>

        {/* Live result + keypad, pinned to the bottom */}
        <div className="shrink-0 px-3 pt-2 pb-3">
          <p className={cx('mb-2.5 rounded-xl px-3 py-2 text-center text-[14px] font-medium', toneBg[preview.tone])}>
            {preview.text}
          </p>
          <Keypad onKey={onKey} onDone={save} doneLabel={existing ? 'Save' : 'Add'} />
        </div>
      </div>
    </Sheet>
  )
}
