import { create } from 'zustand'
import { newId } from '../lib/id'

export type Tab = 'home' | 'activity' | 'insights' | 'settings'

export type Overlay =
  | { type: 'addExpense'; expenseId?: string }
  | { type: 'expense'; expenseId: string }
  | { type: 'settle'; memberId?: string }
  | { type: 'settlement'; settlementId: string }
  | { type: 'member'; memberId?: string }
  | { type: 'groupName' }
  | { type: 'lockSetup'; mode: 'create' | 'change' }
  | { type: 'lockOff' }
  | { type: 'lockAfter' }
  | {
      type: 'confirm'
      title: string
      message: string
      confirmLabel: string
      destructive?: boolean
      onConfirm: () => void | Promise<void>
    }

export type OpenOverlay = Overlay & { key: string }

interface HistoryState {
  __tracker: true
  tab: Tab
  depth: number
}

interface NavStore {
  tab: Tab
  overlays: OpenOverlay[]
  setTab: (tab: Tab) => void
  open: (overlay: Overlay) => void
  /** Closes the top sheet by going back in history, so the Android back button and UI stay in sync. */
  close: () => void
}

let pendingCloses = 0

const writeState = (mode: 'push' | 'replace', tab: Tab, depth: number) => {
  const state: HistoryState = { __tracker: true, tab, depth }
  if (mode === 'push') history.pushState(state, '')
  else history.replaceState(state, '')
}

/**
 * Navigation works like a native app:
 * - Home is the root. Other tabs sit one step above it, so Back returns to Home.
 * - Every sheet adds a history step, so Back closes the sheet instead of leaving the app.
 * There's a single URL, so GitHub Pages never sees a deep link it can't serve.
 */
export const useNav = create<NavStore>((set, get) => ({
  tab: 'home',
  overlays: [],

  setTab: (tab) => {
    const current = get().tab
    if (tab === current || get().overlays.length > 0) return
    if (tab === 'home') {
      history.back()
    } else if (current === 'home') {
      writeState('push', tab, 0)
    } else {
      writeState('replace', tab, 0)
    }
    set({ tab })
  },

  open: (overlay) => {
    const overlays = [...get().overlays, { ...overlay, key: newId() } as OpenOverlay]
    writeState('push', get().tab, overlays.length)
    set({ overlays })
  },

  close: () => {
    // history.back() is async: count closes still in flight so a double tap
    // can't go back past the sheets and out of the app.
    if (get().overlays.length - pendingCloses <= 0) return
    pendingCloses++
    history.back()
  },
}))

export function initNavigation() {
  writeState('replace', 'home', 0)
  window.addEventListener('popstate', (event) => {
    const state = event.state as HistoryState | null
    const { overlays } = useNav.getState()
    const depth = state?.__tracker ? state.depth : 0
    pendingCloses = Math.max(0, pendingCloses - Math.max(0, overlays.length - depth))
    if (!state?.__tracker) {
      useNav.setState({ tab: 'home', overlays: [] })
      return
    }
    useNav.setState({ tab: state.tab, overlays: overlays.slice(0, depth) })
  })
}
