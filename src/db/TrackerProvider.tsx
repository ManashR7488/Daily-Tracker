import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { pairwiseBalances } from '../domain/balance'
import type { Paise } from '../domain/money'
import { db, type Expense, type Member, type Profile, type Settlement } from './db'
import { getProfile } from './repo'

export interface TrackerData {
  profile: Profile
  me: Member
  /** Everyone, including removed roommates, for showing names in old records. */
  memberById: Map<string, Member>
  /** Current roommates, you first. */
  members: Member[]
  expenses: Expense[]
  settlements: Settlement[]
  /** Positive: they owe you. Negative: you owe them. Settled people are left out. */
  balances: Map<string, Paise>
}

type LoadState =
  | { status: 'loading' }
  | { status: 'new' }
  | { status: 'ready'; data: TrackerData }

const TrackerContext = createContext<LoadState>({ status: 'loading' })

const newestFirst = <T extends { date: string; createdAt: number }>(a: T, b: T) =>
  a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1

export function TrackerProvider({ children }: { children: ReactNode }) {
  const profile = useLiveQuery(() => getProfile(), [])
  const allMembers = useLiveQuery(() => db.members.toArray(), [])
  const allExpenses = useLiveQuery(() => db.expenses.toArray(), [])
  const allSettlements = useLiveQuery(() => db.settlements.toArray(), [])

  const state = useMemo<LoadState>(() => {
    if (profile === undefined || !allMembers || !allExpenses || !allSettlements) {
      return { status: 'loading' }
    }
    const me = allMembers.find((m) => m.id === profile?.meId)
    if (!profile || !me) return { status: 'new' }

    const memberById = new Map(allMembers.map((m) => [m.id, m]))
    const members = allMembers
      .filter((m) => !m.deletedAt)
      .sort((a, b) => (a.isMe === b.isMe ? a.createdAt - b.createdAt : a.isMe ? -1 : 1))
    const expenses = allExpenses.filter((e) => !e.deletedAt).sort(newestFirst)
    const settlements = allSettlements.filter((s) => !s.deletedAt).sort(newestFirst)
    const balances = pairwiseBalances(me.id, expenses, settlements)

    return {
      status: 'ready',
      data: { profile, me, memberById, members, expenses, settlements, balances },
    }
  }, [profile, allMembers, allExpenses, allSettlements])

  return <TrackerContext.Provider value={state}>{children}</TrackerContext.Provider>
}

export function useLoadState(): LoadState {
  return useContext(TrackerContext)
}

/** For screens that only render once the app is set up. */
export function useTracker(): TrackerData {
  const state = useContext(TrackerContext)
  if (state.status !== 'ready') throw new Error('useTracker used before the app was set up')
  return state.data
}
