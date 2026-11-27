/** Short vibration on Android. iPhone browsers ignore it. */
export function tap(ms = 8) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    // Some browsers throw when vibration isn't allowed yet.
  }
}

export function success() {
  tap(18)
}

export function warn() {
  try {
    navigator.vibrate?.([12, 60, 12])
  } catch {
    // ignore
  }
}
