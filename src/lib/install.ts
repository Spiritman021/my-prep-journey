/** Chrome's event for showing its install window. It is not in TypeScript's DOM types. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let waiting: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setWaiting(event: InstallPromptEvent | null) {
  waiting = event
  listeners.forEach((listener) => listener())
}

/** Call once, before the app renders: the browser sends the event early and only once. */
export function setUpInstall(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    setWaiting(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setWaiting(null))

  // Not while developing, where it would keep serving old files.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // The app works without it, but will not open offline.
      })
    })
  }
}

export function onInstallChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export type InstallWay = 'prompt' | 'ios' | null

/** How this browser can install the app, or null when it cannot or already has. */
export function installWay(): InstallWay {
  if (waiting) return 'prompt'
  if (window.matchMedia('(display-mode: standalone)').matches) return null
  return isIos() ? 'ios' : null
}

/** iPads call themselves Macs, but no Mac has a touch screen. */
export const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Mac') && navigator.maxTouchPoints > 1)

export function showInstallPrompt(): void {
  // The event can be used only once. Chrome sends a new one if the user says no.
  void waiting?.prompt()
  setWaiting(null)
}
