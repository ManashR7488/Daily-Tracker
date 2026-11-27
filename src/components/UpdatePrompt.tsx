import { RefreshCw } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useRegisterSW } from 'virtual:pwa-register/react'

/** Shows a small banner when a new version has been downloaded. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Check for a new version every hour while the app is open.
      if (registration) setInterval(() => void registration.update(), 60 * 60 * 1000)
    },
  })

  return (
    <AnimatePresence>
      {needRefresh && (
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -16 }}
          className="fixed inset-x-0 top-0 z-[90] mx-auto max-w-[480px] px-3 pt-[calc(env(safe-area-inset-top)+8px)]"
        >
          <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 pl-4 shadow-xl shadow-black/15 ring-1 ring-line">
            <RefreshCw className="size-5 text-accent" />
            <p className="flex-1 text-[15px]">A new version is ready</p>
            <button type="button" className="pressable h-9 px-2 text-[15px] text-muted" onClick={() => setNeedRefresh(false)}>
              Later
            </button>
            <button
              type="button"
              className="pressable h-9 rounded-xl bg-primary px-3 text-[15px] font-semibold text-on-primary"
              onClick={() => void updateServiceWorker(true)}
            >
              Update
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
