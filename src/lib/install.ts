import { create } from 'zustand'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface InstallStore {
  /** Chrome/Edge/Samsung hand us this when the app can be installed with one tap. */
  promptEvent: BeforeInstallPromptEvent | null
  installed: boolean
  /** The Home screen card was closed recently. */
  dismissed: boolean
}

const DISMISS_KEY = 'daily-tracker:install-dismissed-until'

export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS reports itself as a Mac.
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

export const useInstall = create<InstallStore>(() => ({
  promptEvent: null,
  installed: isStandalone(),
  dismissed: Number(localStorage.getItem(DISMISS_KEY) ?? 0) > Date.now(),
}))

export function initInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    // We show our own install card instead of the browser's banner,
    // so the prompt appears where it makes sense in the app.
    event.preventDefault()
    useInstall.setState({ promptEvent: event as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => {
    useInstall.setState({ promptEvent: null, installed: true })
  })
  window.matchMedia('(display-mode: standalone)').addEventListener('change', (e) => {
    if (e.matches) useInstall.setState({ installed: true })
  })
}

/** Must be called from a tap. */
export async function promptInstall() {
  const event = useInstall.getState().promptEvent
  if (!event) return
  await event.prompt()
  const { outcome } = await event.userChoice
  // The event can only be used once.
  useInstall.setState({ promptEvent: null, installed: outcome === 'accepted' })
}

/** Hides the Home screen card for two weeks. Settings still offers it. */
export function dismissInstall() {
  localStorage.setItem(DISMISS_KEY, String(Date.now() + 14 * 24 * 60 * 60 * 1000))
  useInstall.setState({ dismissed: true })
}
