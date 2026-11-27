import {
  ChevronRight,
  Download,
  FingerprintPattern,
  House,
  KeyRound,
  Lock,
  LockKeyhole,
  Share,
  Smartphone,
  Timer,
  Trash,
  Upload,
  UserPlus,
} from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Avatar, Card, Row, ScreenHeader, SectionTitle, Switch } from '../components/ui'
import { eraseEverything, exportBackup, importBackup } from '../db/repo'
import { useTracker } from '../db/TrackerProvider'
import { todayKey } from '../domain/dates'
import { success } from '../lib/haptics'
import { isIOS, promptInstall, useInstall } from '../lib/install'
import {
  addFingerprint,
  autoLockLabel,
  fingerprintErrorMessage,
  lockNow,
  reloadLock,
  removeFingerprint,
  useLock,
  withAutoLockPaused,
} from '../stores/lock'
import { useNav } from '../stores/nav'
import { showToast } from '../stores/toast'
import { useFingerprintSupport } from './lock/LockSheets'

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
    await withAutoLockPaused(() => shareOrDownload(file))
  }

  /** Opens the file picker without the app locking itself while it's open. */
  const pickFile = () =>
    withAutoLockPaused(
      () =>
        new Promise<File | undefined>((resolve) => {
          const input = fileInput.current
          if (!input) return resolve(undefined)
          input.value = ''
          const finish = (file: File | undefined) => {
            input.removeEventListener('change', onChange)
            input.removeEventListener('cancel', onCancel)
            clearTimeout(timer)
            resolve(file)
          }
          const onChange = () => finish(input.files?.[0])
          const onCancel = () => finish(undefined)
          // Older browsers don't report a cancelled picker; stop waiting eventually.
          const timer = setTimeout(() => finish(undefined), 2 * 60_000)
          input.addEventListener('change', onChange)
          input.addEventListener('cancel', onCancel)
          input.click()
        }),
    )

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

      <SecuritySection />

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
          onClick={() => void pickFile().then(onFile)}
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
      <input ref={fileInput} type="file" accept="application/json,.json" className="hidden" />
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
                await reloadLock()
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

function SecuritySection() {
  const { me } = useTracker()
  const open = useNav((s) => s.open)
  const config = useLock((s) => s.config)
  const fingerprintSupported = useFingerprintSupport()
  const hasFingerprint = !!config?.passkey

  // Called straight from the tap: the browser only shows the fingerprint prompt after one.
  const toggleFingerprint = async () => {
    if (hasFingerprint) {
      await removeFingerprint()
      showToast('Fingerprint unlock is off')
      return
    }
    if (fingerprintSupported === false) {
      showToast("Fingerprint unlock isn't available on this phone or browser.")
      return
    }
    try {
      await addFingerprint(me.name)
      success()
      showToast('Fingerprint unlock is on')
    } catch (e) {
      showToast(fingerprintErrorMessage(e))
    }
  }

  return (
    <>
      <SectionTitle>Security</SectionTitle>
      <Card>
        <Row
          checked={!!config}
          onClick={() => open(config ? { type: 'lockOff' } : { type: 'lockSetup', mode: 'create' })}
          icon={
            <IconBox>
              <LockKeyhole />
            </IconBox>
          }
          title="App lock"
          subtitle={
            config
              ? hasFingerprint
                ? 'Fingerprint or PIN to open'
                : 'PIN to open'
              : 'Ask for a PIN or fingerprint to open'
          }
          right={<Switch on={!!config} />}
        />
        {config && (
          <>
            <Row
              checked={hasFingerprint}
              onClick={() => void toggleFingerprint()}
              icon={
                <IconBox>
                  <FingerprintPattern />
                </IconBox>
              }
              title="Fingerprint unlock"
              subtitle={
                fingerprintSupported === false && !hasFingerprint
                  ? 'Not available on this phone'
                  : 'Use fingerprint or face instead of PIN'
              }
              right={<Switch on={hasFingerprint} />}
            />
            <Row
              onClick={() => open({ type: 'lockSetup', mode: 'change' })}
              icon={
                <IconBox>
                  <KeyRound />
                </IconBox>
              }
              title="Change PIN"
              right={chevron}
            />
            <Row
              onClick={() => open({ type: 'lockAfter' })}
              icon={
                <IconBox>
                  <Timer />
                </IconBox>
              }
              title="Lock after"
              right={
                <span className="flex items-center gap-1 text-[15px] text-muted">
                  {autoLockLabel(config.autoLockMs).replace('After ', '')}
                  {chevron}
                </span>
              }
            />
            <Row
              onClick={lockNow}
              icon={
                <IconBox>
                  <Lock />
                </IconBox>
              }
              title="Lock now"
            />
          </>
        )}
      </Card>
    </>
  )
}
