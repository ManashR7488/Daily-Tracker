import { List, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { FeedRow } from '../components/FeedRow'
import { Button, Card, EmptyState, ScreenHeader, Segmented } from '../components/ui'
import { useTracker } from '../db/TrackerProvider'
import { dayLabel } from '../domain/dates'
import { buildFeed, groupByDay } from '../lib/feed'
import { useNav } from '../stores/nav'

type Filter = 'all' | 'expense' | 'settlement'

export function ActivityScreen() {
  const { expenses, settlements } = useTracker()
  const open = useNav((s) => s.open)
  const [filter, setFilter] = useState<Filter>('all')

  const groups = useMemo(() => {
    const feed = buildFeed(expenses, settlements).filter((i) => filter === 'all' || i.kind === filter)
    return groupByDay(feed)
  }, [expenses, settlements, filter])

  return (
    <div className="pb-8">
      <ScreenHeader title="Activity" />
      <Segmented
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'expense', label: 'Expenses' },
          { value: 'settlement', label: 'Payments' },
        ]}
      />

      {groups.length === 0 ? (
        <EmptyState
          icon={<List />}
          title={filter === 'settlement' ? 'No payments yet' : 'Nothing here yet'}
          body={
            filter === 'settlement'
              ? 'When someone pays back, record it with Settle up on the Home screen.'
              : 'Everything you and your roommates add shows up here, newest first.'
          }
          action={
            filter !== 'settlement' && (
              <Button size="md" onClick={() => open({ type: 'addExpense' })}>
                <Plus className="size-5" /> Add expense
              </Button>
            )
          }
        />
      ) : (
        groups.map((group) => (
          <section key={group.date}>
            <h2 className="px-5 pt-5 pb-2 text-[13px] font-semibold tracking-wide text-muted uppercase">
              {dayLabel(group.date)}
            </h2>
            <Card>
              {group.items.map((item) => (
                <FeedRow key={item.id} item={item} showDate={false} />
              ))}
            </Card>
          </section>
        ))
      )}
    </div>
  )
}
