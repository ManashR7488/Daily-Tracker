import { AnimatePresence, motion } from 'motion/react'
import { TabBar } from './components/TabBar'
import { ToastHost } from './components/ToastHost'
import { UpdatePrompt } from './components/UpdatePrompt'
import { TrackerProvider, useLoadState } from './db/TrackerProvider'
import { ActivityScreen } from './features/ActivityScreen'
import { HomeScreen } from './features/HomeScreen'
import { InsightsScreen } from './features/InsightsScreen'
import { Onboarding } from './features/Onboarding'
import { OverlayHost } from './features/OverlayHost'
import { SettingsScreen } from './features/SettingsScreen'
import { LockScreen } from './features/lock/LockScreen'
import { useLock } from './stores/lock'
import { useNav } from './stores/nav'

const SCREENS = {
  home: HomeScreen,
  activity: ActivityScreen,
  insights: InsightsScreen,
  settings: SettingsScreen,
}

function Shell() {
  const state = useLoadState()
  const tab = useNav((s) => s.tab)

  if (state.status === 'loading') return null
  if (state.status === 'new') return <Onboarding />

  const Screen = SCREENS[tab]
  return (
    <div className="relative mx-auto flex h-dvh max-w-[480px] flex-col bg-bg">
      <main className="scroll-area no-scrollbar flex-1 pt-safe">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          <Screen />
        </motion.div>
      </main>
      <TabBar />
      <OverlayHost />
    </div>
  )
}

export default function App() {
  const lockStatus = useLock((s) => s.status)
  // Show nothing until we know whether the app is locked, so data never flashes.
  if (lockStatus === 'checking') return null
  const locked = lockStatus === 'locked'

  return (
    <TrackerProvider>
      {/* inert: while locked, nothing behind the lock screen can be tapped or read aloud. */}
      <div className="h-full" inert={locked}>
        <Shell />
        <ToastHost />
      </div>
      <UpdatePrompt />
      <AnimatePresence>{locked && <LockScreen key="lock" />}</AnimatePresence>
    </TrackerProvider>
  )
}
