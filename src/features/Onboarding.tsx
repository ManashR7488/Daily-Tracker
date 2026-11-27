import { ChevronLeft, HandCoins, Plus, Scale, Users, X, Zap } from 'lucide-react'
import { AnimatePresence, motion, useAnimate } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Button, TextField, cx } from '../components/ui'
import { setupGroup } from '../db/repo'
import { success, warn } from '../lib/haptics'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'

type Step = 'welcome' | 'name' | 'roommates'
const ORDER: Step[] = ['welcome', 'name', 'roommates']

export function Onboarding() {
  const [step, setStep] = useState<Step>('welcome')
  const [direction, setDirection] = useState(1)
  const [myName, setMyName] = useState('')
  const [roommates, setRoommates] = useState<string[]>([''])
  const [saving, setSaving] = useState(false)
  const [scope, animate] = useAnimate()

  const index = ORDER.indexOf(step)
  const go = (to: Step) => {
    setDirection(ORDER.indexOf(to) > index ? 1 : -1)
    setStep(to)
  }
  const nudge = () => {
    warn()
    void animate(scope.current, { x: [0, -10, 10, -6, 6, 0] }, { duration: 0.35 })
  }

  const submitName = () => {
    if (myName.trim()) go('roommates')
    else nudge()
  }

  const finish = async () => {
    const names = roommates.map((r) => r.trim()).filter(Boolean)
    if (names.length === 0) return nudge()
    setSaving(true)
    // After "Erase everything" the last tab was Settings; start fresh on Home.
    useNav.getState().setTab('home')
    await setupGroup({ myName, roommates: names })
    success()
    showToast("You're all set. Add your first expense.")
  }

  return (
    <div className="mx-auto flex h-dvh max-w-[480px] flex-col bg-bg pt-safe pb-safe">
      <div className="flex h-12 shrink-0 items-center px-2">
        {index > 0 && (
          <button
            type="button"
            aria-label="Back"
            onClick={() => go(ORDER[index - 1])}
            className="pressable flex size-11 items-center justify-center rounded-full text-accent"
          >
            <ChevronLeft className="size-7" />
          </button>
        )}
        <div className="flex flex-1 justify-center gap-1.5" aria-hidden="true">
          {ORDER.map((s, i) => (
            <span
              key={s}
              className={cx('h-1.5 rounded-full transition-all', i === index ? 'w-6 bg-primary' : 'w-1.5 bg-faint/50')}
            />
          ))}
        </div>
        <div className="size-11" />
      </div>

      <div className="relative flex-1 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={{
              enter: (d: number) => ({ x: `${d * 100}%`, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: `${d * -30}%`, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', damping: 32, stiffness: 300 }}
            className="absolute inset-0 flex flex-col overflow-y-auto px-6"
          >
            <div ref={step === 'welcome' ? undefined : scope} className="flex flex-1 flex-col">
              {step === 'welcome' && <Welcome onNext={() => go('name')} />}

              {step === 'name' && (
                <>
                  <StepTitle title="What's your name?" body="It's only used inside this app." />
                  <TextField
                    autoFocus
                    placeholder="Your name"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    enterKeyHint="next"
                    value={myName}
                    onChange={(e) => setMyName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') submitName()
                    }}
                  />
                  <div className="mt-auto pt-6 pb-4">
                    <Button className="w-full" onClick={submitName}>
                      Continue
                    </Button>
                  </div>
                </>
              )}

              {step === 'roommates' && (
                <>
                  <StepTitle
                    title="Who do you live with?"
                    body="Add everyone who shares the costs. You can change this later."
                  />
                  <div className="flex flex-col gap-2">
                    {roommates.map((name, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <TextField
                          autoFocus={i === roommates.length - 1}
                          placeholder={i === 0 ? "Roommate's name" : 'Another roommate'}
                          autoCapitalize="words"
                          enterKeyHint="done"
                          value={name}
                          onChange={(e) =>
                            setRoommates((list) => list.map((n, j) => (j === i ? e.target.value : n)))
                          }
                        />
                        {roommates.length > 1 && (
                          <button
                            type="button"
                            aria-label={`Remove ${name || 'this person'}`}
                            onClick={() => setRoommates((list) => list.filter((_, j) => j !== i))}
                            className="pressable flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
                          >
                            <X className="size-5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoommates((list) => [...list, ''])}
                    className="pressable mt-3 flex h-11 items-center gap-2 self-start rounded-xl px-1 text-[16px] font-medium text-accent"
                  >
                    <Plus className="size-5" /> Add another person
                  </button>
                  <div className="mt-auto pt-6 pb-4">
                    <Button className="w-full" disabled={saving} onClick={finish}>
                      Start tracking
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

function StepTitle({ title, body }: { title: string; body: string }) {
  return (
    <div className="pt-6 pb-6">
      <h1 className="text-[30px] leading-tight font-bold tracking-tight">{title}</h1>
      <p className="mt-2 text-[16px] text-muted">{body}</p>
    </div>
  )
}

function Welcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center">
        <div className="mb-8 flex size-20 items-center justify-center rounded-[26px] bg-primary text-on-primary">
          <Users className="size-10" strokeWidth={1.8} />
        </div>
        <h1 className="text-[34px] leading-[1.1] font-bold tracking-tight">Split costs with your roommates</h1>
        <p className="mt-3 text-[17px] text-muted">
          Add what you buy. The app splits it and keeps a running total, so everyone knows who owes what.
        </p>
        <ul className="mt-8 flex flex-col gap-4">
          <Point icon={<Zap />} text="Add an expense in a few taps" />
          <Point icon={<Scale />} text="See who owes whom at a glance" />
          <Point icon={<HandCoins />} text="Settle up whenever you're ready" />
        </ul>
      </div>
      <div className="pt-6 pb-4">
        <Button className="w-full" onClick={onNext}>
          Get started
        </Button>
        <p className="mt-3 text-center text-[13px] text-muted">Your data stays on this phone.</p>
      </div>
    </div>
  )
}

function Point({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <li className="flex items-center gap-3 text-[16px]">
      <span className="flex size-10 items-center justify-center rounded-xl bg-surface text-accent [&>svg]:size-5">
        {icon}
      </span>
      {text}
    </li>
  )
}
