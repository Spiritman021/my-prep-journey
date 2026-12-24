import { signOut, type User } from 'firebase/auth'
import { useCallback } from 'react'
import { createProfileIfMissing, watchProfile } from '../data/profile'
import { auth } from '../firebase'
import type { UserProfile } from '../types'
import { useSubscription, type Subscribe } from './useSubscription'

/** Watches the profile, creating it on first sign-in. */
export function useProfile(user: User) {
  const subscribe = useCallback<Subscribe<UserProfile>>(
    (onData, onError) => {
      let active = true
      let existed = false
      const stop = watchProfile(
        user.uid,
        (profile) => {
          if (profile) {
            existed = true
            onData(profile)
          } else if (existed) {
            // The account was deleted in another tab or device: do not recreate it.
            void signOut(auth)
          } else {
            createProfileIfMissing(user).catch((error: unknown) => {
              if (active) onError(error)
            })
          }
        },
        onError,
      )
      return () => {
        active = false
        stop()
      }
    },
    [user],
  )
  return useSubscription(subscribe)
}
