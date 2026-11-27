import { HandCoins } from 'lucide-react'
import { useTracker } from '../db/TrackerProvider'
import { shortDayLabel } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { rowImpact, toneText, type FeedItem } from '../lib/feed'
import { firstName, paymentSentence } from '../lib/people'
import { useNav } from '../stores/nav'
import { CategoryTile, cx } from './ui'

export function FeedRow({ item, showDate = true }: { item: FeedItem; showDate?: boolean }) {
  const { me, memberById } = useTracker()
  const open = useNav((s) => s.open)
  const date = showDate ? ` · ${shortDayLabel(item.date)}` : ''

  if (item.kind === 'settlement') {
    const s = item.settlement
    return (
      <button
        type="button"
        onClick={() => open({ type: 'settlement', settlementId: s.id })}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-2 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-line"
      >
        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[13px] bg-accent-bg text-accent">
          <HandCoins className="size-[22px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px]">
            {paymentSentence(memberById.get(s.from), memberById.get(s.to))}
          </span>
          <span className="block truncate text-[13px] text-muted">Payment{date}</span>
        </span>
        <span className="text-right">
          <span className="block text-[12px] text-muted">settled</span>
          <span className="tabular block text-[15px] font-semibold">{formatMoney(s.amount)}</span>
        </span>
      </button>
    )
  }

  const e = item.expense
  const impact = rowImpact(e, me.id)
  return (
    <button
      type="button"
      onClick={() => open({ type: 'expense', expenseId: e.id })}
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-2 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-line"
    >
      <CategoryTile id={e.category} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16px]">{e.title}</span>
        <span className="block truncate text-[13px] text-muted">
          {firstName(memberById.get(e.paidBy))} paid {formatMoney(e.amount)}
          {date}
        </span>
      </span>
      <span className={cx('text-right', toneText[impact.tone])}>
        <span className="block text-[12px]">{impact.label}</span>
        {impact.amount !== undefined && (
          <span className="tabular block text-[15px] font-semibold">{formatMoney(impact.amount)}</span>
        )}
      </span>
    </button>
  )
}
