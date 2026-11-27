import { EllipsisVertical, Share, SquarePlus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { dismissInstall, isIOS, promptInstall, useInstall } from '../lib/install'
import { tap } from '../lib/haptics'

/**
 * Invites the user to install the app.
 * - Chrome/Edge/Samsung: a one-tap Install button.
 * - iPhone/iPad: the two Safari steps, since iOS has no install button for websites.
 * - Elsewhere (Settings only): points to the browser menu.
 */
export function InstallCard({ onHome = false }: { onHome?: boolean }) {
  const { promptEvent, installed, dismissed } = useInstall()
  const ios = isIOS()

  const kind = installed ? null : promptEvent ? 'button' : ios ? 'ios' : onHome ? null : 'menu'
  const visible = kind !== null && !(onHome && dismissed)

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <div className="mx-4 mb-3 flex items-start gap-3 rounded-2xl bg-surface p-4">
            <img
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt=""
              className="size-11 shrink-0 rounded-[12px]"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[16px] font-semibold">
                {kind === 'button' ? 'Install Daily Tracker' : 'Add it to your Home Screen'}
              </p>
              {kind === 'button' && (
                <p className="mt-0.5 text-[14px] text-muted">Opens full screen like an app and works offline.</p>
              )}
              {kind === 'ios' && (
                <p className="mt-0.5 text-[14px] leading-relaxed text-muted">
                  In Safari, tap <Share className="inline size-4 -translate-y-0.5 text-accent" aria-label="Share" />{' '}
                  then <span className="font-medium text-ink">Add to Home Screen</span>{' '}
                  <SquarePlus className="inline size-4 -translate-y-0.5 text-accent" aria-hidden="true" />
                </p>
              )}
              {kind === 'menu' && (
                <p className="mt-0.5 text-[14px] leading-relaxed text-muted">
                  Open your browser menu{' '}
                  <EllipsisVertical className="inline size-4 -translate-y-0.5 text-accent" aria-hidden="true" /> and
                  choose <span className="font-medium text-ink">Install app</span> or{' '}
                  <span className="font-medium text-ink">Add to Home screen</span>.
                </p>
              )}
              {kind === 'button' && (
                <button
                  type="button"
                  onClick={() => {
                    tap()
                    void promptInstall()
                  }}
                  className="pressable mt-3 h-9 rounded-full bg-primary px-5 text-[15px] font-semibold text-on-primary"
                >
                  Install
                </button>
              )}
            </div>
            {onHome && (
              <button
                type="button"
                aria-label="Not now"
                onClick={dismissInstall}
                className="pressable -mt-1 -mr-1 flex size-8 shrink-0 items-center justify-center rounded-full text-faint"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
