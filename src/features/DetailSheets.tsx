import { HandCoins, Pencil, Trash } from 'lucide-react'
import { useState } from 'react'
import { Sheet, SheetTextButton } from '../components/Sheet'
import { Avatar, Button, CategoryTile, cx } from '../components/ui'
import { deleteExpense, deleteSettlement, restoreExpense, restoreSettlement } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { dayLabel } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { impactSentence, toneBg } from '../lib/feed'
import { tap } from '../lib/haptics'
import { displayName, paymentSentence } from '../lib/people'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'

const timeFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

/** Keeps showing the last version while the sheet slides away after a delete. */
function useLastDefined<T>(value: T | undefined): T | undefined {
  const [last, setLast] = useState(value)
  if (value !== undefined && value !== last) setLast(value)
  return value ?? last
}

export function ExpenseSheet({ expenseId, depth }: { expenseId: string; depth: number }) {
  const { me, memberById, expenses } = useTracker()
  const open = useNav((s) => s.open)
  const close = useNav((s) => s.close)
  const expense = useLastDefined(expenses.find((e) => e.id === expenseId))
  if (!expense) return <Sheet depth={depth}>{null}</Sheet>

  const payer = memberById.get(expense.paidBy)
  const impact = impactSentence(expense, me, memberById)

  const remove = async () => {
    tap()
    await deleteExpense(expense.id)
    showToast('Expense deleted', { label: 'Undo', run: () => void restoreExpense(expense.id) })
  }

  return (
    <Sheet depth={depth} left={<SheetTextButton onClick={close}>Close</SheetTextButton>}>
      <div className="scroll-area px-5 pb-5">
        <div className="flex flex-col items-center pt-2 text-center">
          <CategoryTile id={expense.category} size="xl" />
          <p className="mt-3 text-[20px] font-semibold">{expense.title}</p>
          <p className="text-[14px] text-muted">{dayLabel(expense.date)}</p>
          <p className="tabular mt-2 text-[44px] leading-none font-bold tracking-tight">{formatMoney(expense.amount)}</p>
          <p className={cx('mt-4 rounded-full px-4 py-2 text-[15px] font-medium', toneBg[impact.tone])}>
            {impact.text}
          </p>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl bg-surface-2/60">
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <Avatar member={payer} size="sm" />
            <span className="flex-1 text-[16px]">{displayName(payer)} paid</span>
            <span className="tabular text-[16px] font-semibold">{formatMoney(expense.amount)}</span>
          </div>
          <p className="px-4 pt-3 pb-1 text-[13px] text-muted">
            Split equally between {expense.splits.length} {expense.splits.length === 1 ? 'person' : 'people'}
          </p>
          {expense.splits.map((s) => {
            const m = memberById.get(s.memberId)
            return (
              <div key={s.memberId} className="flex items-center gap-3 px-4 py-2">
                <Avatar member={m} size="xs" />
                <span className="flex-1 text-[15px]">{displayName(m)}</span>
                <span className="tabular text-[15px] text-muted">{formatMoney(s.share)}</span>
              </div>
            )
          })}
          <div className="h-2" />
        </div>

        {expense.note && <p className="mt-4 text-[15px] text-muted">{expense.note}</p>}

        <div className="mt-6 grid grid-cols-2 gap-3">
          <Button variant="secondary" size="md" onClick={() => open({ type: 'addExpense', expenseId: expense.id })}>
            <Pencil className="size-4" /> Edit
          </Button>
          <Button
            variant="danger"
            size="md"
            onClick={() => {
              close()
              void remove()
            }}
          >
            <Trash className="size-4" /> Delete
          </Button>
        </div>
        <p className="mt-4 text-center text-[12px] text-faint">
          Added {timeFormat.format(expense.createdAt)}
          {expense.updatedAt - expense.createdAt > 1000 && ` · Edited ${timeFormat.format(expense.updatedAt)}`}
        </p>
      </div>
    </Sheet>
  )
}

export function SettlementSheet({ settlementId, depth }: { settlementId: string; depth: number }) {
  const { memberById, settlements } = useTracker()
  const close = useNav((s) => s.close)
  const settlement = useLastDefined(settlements.find((s) => s.id === settlementId))
  if (!settlement) return <Sheet depth={depth}>{null}</Sheet>

  const from = memberById.get(settlement.from)
  const to = memberById.get(settlement.to)

  return (
    <Sheet depth={depth} left={<SheetTextButton onClick={close}>Close</SheetTextButton>}>
      <div className="px-5 pb-5">
        <div className="flex flex-col items-center pt-2 text-center">
          <span className="flex size-16 items-center justify-center rounded-[20px] bg-accent-bg text-accent">
            <HandCoins className="size-8" />
          </span>
          <p className="mt-3 text-[20px] font-semibold">{paymentSentence(from, to)}</p>
          <p className="text-[14px] text-muted">{dayLabel(settlement.date)}</p>
          <p className="tabular mt-2 text-[44px] leading-none font-bold tracking-tight">
            {formatMoney(settlement.amount)}
          </p>
          <div className="mt-5 flex items-center gap-3">
            <Avatar member={from} size="lg" />
            <span className="text-[20px] text-faint">→</span>
            <Avatar member={to} size="lg" />
          </div>
        </div>
        {settlement.note && <p className="mt-4 text-center text-[15px] text-muted">{settlement.note}</p>}
        <Button
          variant="danger"
          size="md"
          className="mt-6 w-full"
          onClick={() => {
            tap()
            close()
            void deleteSettlement(settlement.id).then(() =>
              showToast('Payment deleted', { label: 'Undo', run: () => void restoreSettlement(settlement.id) }),
            )
          }}
        >
          <Trash className="size-4" /> Delete payment
        </Button>
        <p className="mt-4 text-center text-[12px] text-faint">Recorded {timeFormat.format(settlement.createdAt)}</p>
      </div>
    </Sheet>
  )
}
