import { create } from 'zustand'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallStore {
  promptEvent: BeforeInstallPromptEvent | null
  installed: boolean
}

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent)

export const useInstall = create<InstallStore>(() => ({
  promptEvent: null,
  installed: isStandalone(),
}))

export function initInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    useInstall.setState({ promptEvent: event as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => {
    useInstall.setState({ promptEvent: null, installed: true })
  })
}

export async function promptInstall() {
  const event = useInstall.getState().promptEvent
  if (!event) return
  await event.prompt()
  await event.userChoice
  useInstall.setState({ promptEvent: null })
}
