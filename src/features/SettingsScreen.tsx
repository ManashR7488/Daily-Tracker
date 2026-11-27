import { ChevronRight, Download, House, Share, Smartphone, Trash, Upload, UserPlus } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Avatar, Card, Row, ScreenHeader, SectionTitle } from '../components/ui'
import { eraseEverything, exportBackup, importBackup } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { todayKey } from '../domain/dates'
import { isIOS, promptInstall, useInstall } from '../lib/install'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'

const chevron = <ChevronRight className="size-5 text-faint" />
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function IconBox({ children, className = 'bg-accent-bg text-accent' }: { children: ReactNode; className?: string }) {
  return (
    <span className={`flex size-8 shrink-0 items-center justify-center rounded-[9px] [&>svg]:size-[18px] ${className}`}>
      {children}
    </span>
  )
}

/** Uses the phone's share sheet when it can (save to Files, Drive, WhatsApp), else downloads. */
async function shareOrDownload(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Daily Tracker backup' })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function SettingsScreen() {
  const { profile, members, expenses, settlements } = useTracker()
  const open = useNav((s) => s.open)
  const fileInput = useRef<HTMLInputElement>(null)
  const { promptEvent, installed } = useInstall()

  const exportData = async () => {
    const backup = await exportBackup()
    const file = new File([JSON.stringify(backup, null, 2)], `daily-tracker-backup-${todayKey()}.json`, {
      type: 'application/json',
    })
    await shareOrDownload(file)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    try {
      const data: unknown = JSON.parse(await file.text())
      open({
        type: 'confirm',
        title: 'Restore this backup?',
        message: 'Everything on this phone will be replaced with the backup. This cannot be undone.',
        confirmLabel: 'Replace and restore',
        destructive: true,
        onConfirm: async () => {
          try {
            await importBackup(data)
            showToast('Backup restored')
          } catch (e) {
            showToast((e as Error).message)
          }
        },
      })
    } catch {
      showToast("That file couldn't be read.")
    }
  }

  return (
    <div className="pb-10">
      <ScreenHeader title="Settings" />

      {!installed && (promptEvent || isIOS()) && (
        <Card className="mb-2 p-4">
          <div className="flex items-start gap-3">
            <IconBox className="bg-primary text-on-primary">
              <Smartphone />
            </IconBox>
            <div className="flex-1">
              <p className="text-[16px] font-semibold">Install the app</p>
              <p className="mt-0.5 text-[14px] text-muted">
                {promptEvent
                  ? 'Open it from your home screen, full screen and offline.'
                  : 'Tap the Share button, then “Add to Home Screen”.'}
              </p>
              {promptEvent ? (
                <button
                  type="button"
                  onClick={() => void promptInstall()}
                  className="pressable mt-3 h-9 rounded-full bg-primary px-4 text-[14px] font-semibold text-on-primary"
                >
                  Install
                </button>
              ) : (
                <Share className="mt-2 size-5 text-accent" />
              )}
            </div>
          </div>
        </Card>
      )}

      <SectionTitle>Your place</SectionTitle>
      <Card>
        <Row
          onClick={() => open({ type: 'groupName' })}
          icon={
            <IconBox>
              <House />
            </IconBox>
          }
          title={profile.groupName}
          subtitle="Name shown on the Home screen"
          right={chevron}
        />
      </Card>

      <SectionTitle>People</SectionTitle>
      <Card>
        {members.map((m) => (
          <Row
            key={m.id}
            onClick={() => open({ type: 'member', memberId: m.id })}
            icon={<Avatar member={m} size="sm" />}
            title={m.name}
            subtitle={m.isMe ? 'You' : undefined}
            right={chevron}
          />
        ))}
        <Row
          onClick={() => open({ type: 'member' })}
          icon={
            <IconBox>
              <UserPlus />
            </IconBox>
          }
          title={<span className="text-accent">Add roommate</span>}
        />
      </Card>

      <SectionTitle>Backup</SectionTitle>
      <Card>
        <Row
          onClick={() => void exportData()}
          icon={
            <IconBox>
              <Download />
            </IconBox>
          }
          title="Save a backup"
          subtitle={`${plural(expenses.length, 'expense')}, ${plural(settlements.length, 'payment')}`}
          right={chevron}
        />
        <Row
          onClick={() => fileInput.current?.click()}
          icon={
            <IconBox>
              <Upload />
            </IconBox>
          }
          title="Restore from backup"
          subtitle="Replaces what's on this phone"
          right={chevron}
        />
      </Card>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          void onFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <p className="px-5 pt-2 text-[13px] text-muted">
        Your data lives only on this phone. Save a backup now and then so you don't lose it.
      </p>

      <SectionTitle>Danger zone</SectionTitle>
      <Card>
        <Row
          danger
          onClick={() =>
            open({
              type: 'confirm',
              title: 'Erase everything?',
              message: 'All people, expenses and payments will be deleted from this phone. This cannot be undone.',
              confirmLabel: 'Erase everything',
              destructive: true,
              onConfirm: async () => {
                await eraseEverything()
              },
            })
          }
          icon={
            <IconBox className="bg-negative-bg text-negative">
              <Trash />
            </IconBox>
          }
          title="Erase everything"
        />
      </Card>

      <p className="px-5 pt-8 text-center text-[12px] text-faint">Daily Tracker {__APP_VERSION__}</p>
    </div>
  )
}
