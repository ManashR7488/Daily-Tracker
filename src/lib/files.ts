import { withAutoLockPaused } from '../stores/lock'

/**
 * Opens the phone's file / photo picker and resolves with the chosen file,
 * or undefined if cancelled. App lock won't kick in while the picker is open.
 */
export function pickFile(accept: string): Promise<File | undefined> {
  return withAutoLockPaused(
    () =>
      new Promise<File | undefined>((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = accept
        input.style.display = 'none'
        document.body.append(input)

        const finish = (file: File | undefined) => {
          clearTimeout(timer)
          input.remove()
          resolve(file)
        }
        input.addEventListener('change', () => finish(input.files?.[0]), { once: true })
        input.addEventListener('cancel', () => finish(undefined), { once: true })
        // Older browsers don't report a cancelled picker; stop waiting eventually.
        const timer = setTimeout(() => finish(undefined), 2 * 60_000)
        input.click()
      }),
  )
}
