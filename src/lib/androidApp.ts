/**
 * The Android app shows this website and adds `AndroidApp` to it, for this address only.
 * Google does not allow its sign-in page inside another app, so there Android's own
 * account picker is used instead.
 */
interface AndroidBridge {
  postMessage: (message: string) => void
  onmessage: ((event: MessageEvent<string>) => void) | null
}

const bridge = (window as { AndroidApp?: AndroidBridge }).AndroidApp

export const isAndroidApp = bridge !== undefined

type Message = { type: 'signIn' } | { type: 'signedOut' } | { type: 'theme'; dark: boolean }

export const tellAndroidApp = (message: Message) => bridge?.postMessage(JSON.stringify(message))

/** Asks for a Google account. Rejects with the same error codes as Firebase's own window. */
export function requestIdToken(): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!bridge) return reject(new Error('Not in the Android app'))
    bridge.onmessage = (event) => {
      const reply = JSON.parse(event.data) as { idToken?: string; code?: string }
      if (reply.idToken) resolve(reply.idToken)
      else reject(Object.assign(new Error('Sign-in failed'), { code: reply.code }))
    }
    tellAndroidApp({ type: 'signIn' })
  })
}
