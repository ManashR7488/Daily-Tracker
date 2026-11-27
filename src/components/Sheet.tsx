import { motion, useDragControls } from 'motion/react'
import type { ReactNode } from 'react'
import { useNav } from '../stores/nav'
import { cx } from './ui'

/**
 * Bottom sheet that slides up, can be dragged down to dismiss from its header,
 * and closes through history so the Android back button works.
 */
export function Sheet({
  children,
  title,
  left,
  right,
  full = false,
  depth,
}: {
  children: ReactNode
  title?: string
  left?: ReactNode
  right?: ReactNode
  /** Fill the screen (forms with a keypad) instead of fitting the content. */
  full?: boolean
  depth: number
}) {
  const close = useNav((s) => s.close)
  const controls = useDragControls()

  return (
    <>
      <motion.div
        className="fixed inset-0 bg-scrim"
        style={{ zIndex: 40 + depth * 2 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={close}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-[480px] flex-col rounded-t-[22px] bg-surface pb-safe',
          'max-h-[calc(100dvh-env(safe-area-inset-top)-10px)]',
          full && 'h-[calc(100dvh-env(safe-area-inset-top)-10px)]',
        )}
        style={{ zIndex: 41 + depth * 2 }}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%', transition: { duration: 0.24, ease: [0.32, 0.72, 0, 1] } }}
        transition={{ type: 'spring', damping: 34, stiffness: 380, mass: 0.9 }}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.9 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) close()
        }}
      >
        <div
          className="shrink-0 touch-none select-none"
          onPointerDown={(e) => controls.start(e)}
        >
          <div className="mx-auto mt-2 mb-1 h-[5px] w-10 rounded-full bg-faint/50" />
          {(title || left || right) && (
            <div className="grid h-11 grid-cols-[1fr_auto_1fr] items-center px-2">
              <div className="flex justify-start">{left}</div>
              <h2 className="truncate px-2 text-[17px] font-semibold">{title}</h2>
              <div className="flex justify-end">{right}</div>
            </div>
          )}
        </div>
        {children}
      </motion.div>
    </>
  )
}

export function SheetTextButton({
  children,
  onClick,
  strong,
}: {
  children: ReactNode
  onClick: () => void
  strong?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      className={cx('pressable h-11 rounded-lg px-3 text-[17px] text-accent', strong && 'font-semibold')}
    >
      {children}
    </button>
  )
}
