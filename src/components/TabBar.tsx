import { ChartPie, House, List, Plus, Settings, type LucideIcon } from 'lucide-react'
import { tap } from '../lib/haptics'
import { useNav, type Tab } from '../stores/nav'
import { cx } from './ui'

const TABS: { tab: Tab; label: string; icon: LucideIcon }[] = [
  { tab: 'home', label: 'Home', icon: House },
  { tab: 'activity', label: 'Activity', icon: List },
  { tab: 'insights', label: 'Insights', icon: ChartPie },
  { tab: 'settings', label: 'Settings', icon: Settings },
]

export function TabBar() {
  const current = useNav((s) => s.tab)
  const setTab = useNav((s) => s.setTab)
  const open = useNav((s) => s.open)

  const item = ({ tab, label, icon: Icon }: (typeof TABS)[number]) => {
    const active = tab === current
    return (
      <button
        key={tab}
        type="button"
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          if (!active) tap()
          setTab(tab)
        }}
        className={cx(
          'flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
          active ? 'text-ink' : 'text-faint',
        )}
      >
        <Icon className="size-6" strokeWidth={active ? 2.4 : 1.8} />
        {label}
      </button>
    )
  }

  return (
    <nav className="shrink-0 border-t border-line bg-surface/90 pb-safe backdrop-blur-xl">
      <div className="grid h-[58px] grid-cols-5 items-center">
        {item(TABS[0])}
        {item(TABS[1])}
        <div className="flex justify-center">
          <button
            type="button"
            aria-label="Add expense"
            onClick={() => {
              tap()
              open({ type: 'addExpense' })
            }}
            className="pressable flex size-[50px] items-center justify-center rounded-full bg-primary text-on-primary shadow-lg shadow-black/10"
          >
            <Plus className="size-7" strokeWidth={2.4} />
          </button>
        </div>
        {item(TABS[2])}
        {item(TABS[3])}
      </div>
    </nav>
  )
}
