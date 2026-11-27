import { ChartPie, ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { Avatar, Card, EmptyState, ScreenHeader, SectionTitle, cx } from '../components/ui'
import { useTracker } from '../db/TrackerProvider'
import { monthKeyOf, monthLabel, shiftMonth, todayKey } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { shareOf } from '../domain/split'
import { getCategory, toneBar, toneTile } from '../lib/categories'
import { tap } from '../lib/haptics'
import { avatarSwatch, displayName } from '../lib/people'

export function InsightsScreen() {
  const { me, expenses, memberById } = useTracker()
  const thisMonth = monthKeyOf(todayKey())
  const [month, setMonth] = useState(thisMonth)

  const stats = useMemo(() => {
    const inMonth = expenses.filter((e) => monthKeyOf(e.date) === month)
    const total = inMonth.reduce((s, e) => s + e.amount, 0)
    const myShare = inMonth.reduce((s, e) => s + shareOf(e.splits, me.id), 0)
    const iPaid = inMonth.filter((e) => e.paidBy === me.id).reduce((s, e) => s + e.amount, 0)

    const byCategory = new Map<string, number>()
    const byPayer = new Map<string, number>()
    for (const e of inMonth) {
      byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amount)
      byPayer.set(e.paidBy, (byPayer.get(e.paidBy) ?? 0) + e.amount)
    }
    const sortDesc = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])
    return { count: inMonth.length, total, myShare, iPaid, categories: sortDesc(byCategory), payers: sortDesc(byPayer) }
  }, [expenses, month, me.id])

  const earliest = expenses.at(-1)?.date
  const canGoBack = earliest ? monthKeyOf(earliest) < month : false
  const canGoForward = month < thisMonth

  return (
    <div className="pb-8">
      <ScreenHeader title="Insights" />

      <div className="mx-4 flex items-center justify-between rounded-2xl bg-surface p-1.5">
        <MonthButton label="Previous month" disabled={!canGoBack} onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft className="size-5" />
        </MonthButton>
        <p className="text-[17px] font-semibold">{monthLabel(month)}</p>
        <MonthButton label="Next month" disabled={!canGoForward} onClick={() => setMonth(shiftMonth(month, 1))}>
          <ChevronRight className="size-5" />
        </MonthButton>
      </div>

      {stats.count === 0 ? (
        <EmptyState
          icon={<ChartPie />}
          title={`No expenses in ${monthLabel(month)}`}
          body="Once you add expenses, you'll see where the money goes."
        />
      ) : (
        <>
          <div className="mx-4 mt-3 rounded-3xl bg-surface p-5">
            <p className="text-[14px] text-muted">Spent together</p>
            <p className="tabular text-[40px] leading-tight font-bold tracking-tight">{formatMoney(stats.total)}</p>
            <p className="text-[14px] text-muted">
              {stats.count} {stats.count === 1 ? 'expense' : 'expenses'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-surface-2/70 px-4 py-3">
                <p className="text-[13px] text-muted">Your share</p>
                <p className="tabular text-[18px] font-semibold">{formatMoney(stats.myShare)}</p>
              </div>
              <div className="rounded-2xl bg-surface-2/70 px-4 py-3">
                <p className="text-[13px] text-muted">You paid</p>
                <p className="tabular text-[18px] font-semibold">{formatMoney(stats.iPaid)}</p>
              </div>
            </div>
          </div>

          <SectionTitle>Where it went</SectionTitle>
          <Card className="px-4 py-2">
            {stats.categories.map(([id, amount]) => {
              const c = getCategory(id)
              const Icon = c.icon
              const pct = Math.round((amount / stats.total) * 100)
              return (
                <div key={id} className="py-2.5">
                  <div className="flex items-center gap-3">
                    <span className={cx('flex size-8 items-center justify-center rounded-[10px]', toneTile[c.tone])}>
                      <Icon className="size-4" />
                    </span>
                    <span className="flex-1 text-[15px]">{c.label}</span>
                    <span className="tabular text-[15px] font-semibold">{formatMoney(amount)}</span>
                    <span className="tabular w-10 text-right text-[13px] text-muted">{pct}%</span>
                  </div>
                  <div className="mt-2 ml-11 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className={cx('h-full rounded-full', toneBar[c.tone])} style={{ width: `${Math.max(pct, 2)}%` }} />
                  </div>
                </div>
              )
            })}
          </Card>

          <SectionTitle>Who paid</SectionTitle>
          <Card className="px-4 py-2">
            {stats.payers.map(([id, amount]) => {
              const m = memberById.get(id)
              const pct = Math.round((amount / stats.total) * 100)
              return (
                <div key={id} className="py-2.5">
                  <div className="flex items-center gap-3">
                    <Avatar member={m} size="sm" />
                    <span className="flex-1 text-[15px]">{displayName(m)}</span>
                    <span className="tabular text-[15px] font-semibold">{formatMoney(amount)}</span>
                    <span className="tabular w-10 text-right text-[13px] text-muted">{pct}%</span>
                  </div>
                  <div className="mt-2 ml-11 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div
                      className={cx('h-full rounded-full', avatarSwatch(m?.color ?? 0))}
                      style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </Card>
        </>
      )}
    </div>
  )
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={() => {
        if (disabled) return
        tap()
        onClick()
      }}
      className={cx(
        'pressable flex size-10 items-center justify-center rounded-xl',
        disabled ? 'text-faint/50' : 'text-ink active:bg-surface-2',
      )}
    >
      {children}
    </button>
  )
}
