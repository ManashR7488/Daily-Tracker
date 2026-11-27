import { AnimatePresence, motion } from 'motion/react'
import { useToast } from '../stores/toast'

export function ToastHost() {
  const toast = useToast((s) => s.toast)
  const dismiss = useToast((s) => s.dismiss)

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[80] mx-auto flex max-w-[480px] justify-center px-4"
      style={{ bottom: 'calc(env(safe-area-inset-bottom) + 76px)' }}
      aria-live="polite"
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: 'spring', damping: 28, stiffness: 420 }}
            className="pointer-events-auto flex min-h-12 w-full items-center gap-3 rounded-2xl bg-primary py-2 pr-2 pl-4 text-on-primary shadow-xl shadow-black/20"
          >
            <span className="flex-1 text-[15px] font-medium">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.run()
                  dismiss()
                }}
                className="pressable h-9 rounded-xl px-3 text-[15px] font-semibold text-on-primary underline-offset-2 hover:underline"
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
