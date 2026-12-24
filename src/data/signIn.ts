import {
  GoogleAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  type User,
} from 'firebase/auth'
import { auth, googleProvider } from '../firebase'
import { isAndroidApp, requestIdToken } from '../lib/androidApp'

const androidCredential = async () => GoogleAuthProvider.credential(await requestIdToken())

export async function signIn(): Promise<void> {
  if (isAndroidApp) await signInWithCredential(auth, await androidCredential())
  else await signInWithPopup(auth, googleProvider)
}

/** Proves who the user is again, which Firebase needs before it deletes an account. */
export async function confirmUser(user: User): Promise<void> {
  if (isAndroidApp) await reauthenticateWithCredential(user, await androidCredential())
  else await reauthenticateWithPopup(user, googleProvider)
}
