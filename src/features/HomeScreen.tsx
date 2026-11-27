import { ChevronRight, CircleCheck, Plus } from 'lucide-react'
import { useMemo } from 'react'
import { FeedRow } from '../components/FeedRow'
import { InstallCard } from '../components/InstallCard'
import { Avatar, Button, Card, SectionTitle, cx } from '../components/ui'
import { useTracker } from '../db/TrackerProvider'
import { greeting, monthKeyOf, monthLabel, todayKey } from '../domain/dates'
import { formatMoney } from '../domain/money'
import { shareOf } from '../domain/split'
import { buildFeed } from '../lib/feed'
import { firstName } from '../lib/people'
import { useNav } from '../stores/nav'

export function HomeScreen() {
  const { profile, me, expenses, settlements } = useTracker()
  const setTab = useNav((s) => s.setTab)
  const open = useNav((s) => s.open)

  const month = monthKeyOf(todayKey())
  const { monthTotal, myShare } = useMemo(() => {
    const inMonth = expenses.filter((e) => monthKeyOf(e.date) === month)
    return {
      monthTotal: inMonth.reduce((sum, e) => sum + e.amount, 0),
      myShare: inMonth.reduce((sum, e) => sum + shareOf(e.splits, me.id), 0),
    }
  }, [expenses, month, me.id])

  const recent = useMemo(() => buildFeed(expenses, settlements).slice(0, 5), [expenses, settlements])

  return (
    <div className="pb-8">
      <header className="flex items-center justify-between px-5 pt-4 pb-4">
        <div className="min-w-0">
          <p className="text-[14px] font-medium text-muted">
            {greeting()}, {me.name.split(' ')[0]}
          </p>
          <h1 className="truncate text-[30px] leading-tight font-bold tracking-tight">{profile.groupName}</h1>
        </div>
        <button
          type="button"
          aria-label="Your profile"
          onClick={() => open({ type: 'member', memberId: me.id })}
          className="pressable"
        >
          <Avatar member={me} size="md" />
        </button>
      </header>

      <InstallCard onHome />

      <BalanceHero />

      {expenses.length > 0 && (
        <button
          type="button"
          onClick={() => setTab('insights')}
          className="pressable mx-4 mt-3 grid w-[calc(100%-2rem)] grid-cols-2 gap-3 text-left"
        >
          <Tile label={`${monthLabel(month)} spending`} value={formatMoney(monthTotal)} />
          <Tile label="Your share" value={formatMoney(myShare)} />
        </button>
      )}

      {recent.length > 0 && (
        <>
          <SectionTitle
            action={
              <button
                type="button"
                onClick={() => setTab('activity')}
                className="pressable -my-2 flex h-9 items-center text-[15px] font-medium text-accent"
              >
                See all
              </button>
            }
          >
            Recent
          </SectionTitle>
          <Card>
            {recent.map((item) => (
              <FeedRow key={item.id} item={item} />
            ))}
          </Card>
        </>
      )}
    </div>
  )
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-surface px-4 py-3">
      <p className="truncate text-[13px] text-muted">{label}</p>
      <p className="tabular mt-0.5 text-[20px] font-semibold">{value}</p>
    </div>
  )
}

/** The one thing you need to know, in a sentence: who owes whom. */
function BalanceHero() {
  const { members, memberById, balances, expenses, settlements } = useTracker()
  const open = useNav((s) => s.open)

  const entries = [...balances]
    .map(([id, amount]) => ({ member: memberById.get(id), id, amount }))
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))

  if (expenses.length === 0 && settlements.length === 0) {
    const roommates = members.filter((m) => !m.isMe).map((m) => firstName(m))
    const names =
      roommates.length <= 1 ? roommates[0] ?? 'your roommates' : `${roommates.slice(0, -1).join(', ')} and ${roommates.at(-1)}`
    return (
      <div className="mx-4 rounded-3xl bg-surface p-5">
        <p className="text-[20px] leading-snug font-semibold">Add your first expense</p>
        <p className="mt-1 text-[15px] text-muted">
          Bought vegetables or milk? Add it and the app splits it with {names}.
        </p>
        <Button className="mt-5 w-full" onClick={() => open({ type: 'addExpense' })}>
          <Plus className="size-5" strokeWidth={2.4} /> Add expense
        </Button>
      </div>
    )
  }

  if (entries.length === 0) {
    return (
      <div className="mx-4 flex items-center gap-4 rounded-3xl bg-surface p-5">
        <CircleCheck className="size-10 shrink-0 text-positive" strokeWidth={1.8} />
        <div>
          <p className="text-[20px] font-semibold">All settled up</p>
          <p className="text-[15px] text-muted">Nobody owes anything right now.</p>
        </div>
      </div>
    )
  }

  if (entries.length === 1) {
    const { member, id, amount } = entries[0]
    const theyOwe = amount > 0
    const name = firstName(member)
    return (
      <div className={cx('mx-4 rounded-3xl p-5', theyOwe ? 'bg-positive-bg' : 'bg-negative-bg')}>
        <div className={cx('flex items-center gap-2 text-[16px] font-medium', theyOwe ? 'text-positive' : 'text-negative')}>
          <Avatar member={member} size="xs" />
          {theyOwe ? `${name} owes you` : `You owe ${name}`}
        </div>
        <p
          className={cx(
            'tabular mt-1 text-[44px] leading-none font-bold tracking-tight',
            theyOwe ? 'text-positive' : 'text-negative',
          )}
        >
          {formatMoney(Math.abs(amount))}
        </p>
        <p className={cx('mt-2 text-[14px] opacity-80', theyOwe ? 'text-positive' : 'text-negative')}>
          {theyOwe ? `When ${name} pays you back, tap Settle up.` : `Paid ${name} back? Tap Settle up.`}
        </p>
        <Button className="mt-4 w-full" onClick={() => open({ type: 'settle', memberId: id })}>
          Settle up
        </Button>
      </div>
    )
  }

  const total = entries.reduce((sum, e) => sum + e.amount, 0)
  return (
    <div className="mx-4 overflow-hidden rounded-3xl bg-surface">
      <div className={cx('p-5', total >= 0 ? 'bg-positive-bg text-positive' : 'bg-negative-bg text-negative')}>
        <p className="text-[16px] font-medium">{total >= 0 ? 'Overall, you get back' : 'Overall, you owe'}</p>
        <p className="tabular mt-1 text-[40px] leading-none font-bold tracking-tight">{formatMoney(Math.abs(total))}</p>
      </div>
      {entries.map(({ member, id, amount }) => (
        <button
          key={id}
          type="button"
          onClick={() => open({ type: 'settle', memberId: id })}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors active:bg-surface-2 [&:not(:last-child)]:border-b [&:not(:last-child)]:border-line"
        >
          <Avatar member={member} size="sm" />
          <span className="flex-1 text-[16px]">
            {amount > 0 ? `${firstName(member)} owes you` : `You owe ${firstName(member)}`}
          </span>
          <span className={cx('tabular text-[16px] font-semibold', amount > 0 ? 'text-positive' : 'text-negative')}>
            {formatMoney(Math.abs(amount))}
          </span>
          <ChevronRight className="size-5 text-faint" />
        </button>
      ))}
      <p className="px-4 py-3 text-[13px] text-muted">Tap a person to settle up with them.</p>
    </div>
  )
}
