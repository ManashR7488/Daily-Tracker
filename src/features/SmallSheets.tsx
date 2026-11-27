import { Check } from 'lucide-react'
import { useState } from 'react'
import { Sheet, SheetTextButton } from '../components/Sheet'
import { Avatar, Button, TextField, cx } from '../components/ui'
import { addMember, removeMember, restoreMember, updateGroupName, updateMember } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { netBalances } from '../domain/balance'
import { formatMoney } from '../domain/money'
import { success, tap } from '../lib/haptics'
import { AVATAR_SWATCHES, firstName } from '../lib/people'
import { useNav, type Overlay } from '../stores/nav'
import { showToast } from '../stores/toast'

export function MemberSheet({ memberId, depth }: { memberId?: string; depth: number }) {
  const { members, expenses, settlements } = useTracker()
  const close = useNav((s) => s.close)
  const member = memberId ? members.find((m) => m.id === memberId) : undefined
  const [name, setName] = useState(member?.name ?? '')
  const [color, setColor] = useState(member?.color ?? members.length)

  const save = async () => {
    if (!name.trim()) return
    if (member) {
      await updateMember(member.id, { name, color })
      showToast('Saved')
    } else {
      await addMember(name, color)
      showToast(`${name.trim()} added`)
    }
    success()
    close()
  }

  const owes = member ? (netBalances(expenses, settlements).get(member.id) ?? 0) : 0

  const remove = async () => {
    if (!member) return
    tap()
    close()
    await removeMember(member.id)
    showToast(`${firstName(member)} removed`, {
      label: 'Undo',
      run: () => void restoreMember(member.id),
    })
  }

  return (
    <Sheet
      depth={depth}
      title={member ? (member.isMe ? 'Your profile' : `Edit ${firstName(member)}`) : 'Add roommate'}
      left={<SheetTextButton onClick={close}>Cancel</SheetTextButton>}
      right={
        <SheetTextButton strong onClick={save}>
          {member ? 'Save' : 'Add'}
        </SheetTextButton>
      }
    >
      <div className="px-5 pb-6">
        <div className="flex justify-center py-4">
          <Avatar member={{ name: name || '?', color }} size="xl" />
        </div>
        <TextField
          autoFocus={!member}
          placeholder="Name"
          autoCapitalize="words"
          enterKeyHint="done"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <div className="mt-4 flex justify-between px-1" role="radiogroup" aria-label="Colour">
          {AVATAR_SWATCHES.map((swatch, i) => (
            <button
              key={swatch}
              type="button"
              role="radio"
              aria-checked={color === i}
              aria-label={`Colour ${i + 1}`}
              onClick={() => {
                tap()
                setColor(i)
              }}
              className={cx('pressable flex size-9 items-center justify-center rounded-full text-white', swatch)}
            >
              {color === i && <Check className="size-5" strokeWidth={3} />}
            </button>
          ))}
        </div>

        {member && !member.isMe && (
          <div className="mt-8">
            {owes === 0 ? (
              <Button variant="danger" size="md" className="w-full" onClick={remove}>
                Remove {firstName(member)}
              </Button>
            ) : (
              <p className="rounded-xl bg-surface-2 px-4 py-3 text-[14px] text-muted">
                {firstName(member)} still has {formatMoney(Math.abs(owes))} to settle. Settle up before removing them.
              </p>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}

export function GroupNameSheet({ depth }: { depth: number }) {
  const { profile } = useTracker()
  const close = useNav((s) => s.close)
  const [name, setName] = useState(profile.groupName)
  const save = async () => {
    await updateGroupName(name)
    success()
    close()
  }
  return (
    <Sheet
      depth={depth}
      title="Name your place"
      left={<SheetTextButton onClick={close}>Cancel</SheetTextButton>}
      right={
        <SheetTextButton strong onClick={save}>
          Save
        </SheetTextButton>
      }
    >
      <div className="px-5 pt-2 pb-6">
        <TextField
          autoFocus
          placeholder="Our flat"
          value={name}
          enterKeyHint="done"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
        <p className="mt-2 px-1 text-[13px] text-muted">Shown at the top of the Home screen.</p>
      </div>
    </Sheet>
  )
}

export function ConfirmSheet({
  overlay,
  depth,
}: {
  overlay: Extract<Overlay, { type: 'confirm' }>
  depth: number
}) {
  const close = useNav((s) => s.close)
  return (
    <Sheet depth={depth}>
      <div className="px-5 pt-2 pb-5 text-center">
        <p className="text-[20px] font-semibold">{overlay.title}</p>
        <p className="mt-2 text-[15px] text-muted">{overlay.message}</p>
        <div className="mt-6 flex flex-col gap-2">
          <Button
            variant={overlay.destructive ? 'danger' : 'primary'}
            onClick={() => {
              close()
              void overlay.onConfirm()
            }}
          >
            {overlay.confirmLabel}
          </Button>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
