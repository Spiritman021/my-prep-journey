import { onAuthStateChanged, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth } from '../firebase'
import { tellAndroidApp } from '../lib/androidApp'

/** `undefined` while Firebase checks for a saved sign-in, `null` when signed out. */
export function useAuthUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        // Also reached after the account is deleted. The widgets then stop showing its data.
        if (next === null) tellAndroidApp({ type: 'signedOut' })
        setUser(next)
      }),
    [],
  )
  return user
}
