function errorCode(error: unknown): string {
  return typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
}

/** Returns null when the user simply closed the Google window. */
export function signInErrorMessage(error: unknown): string | null {
  switch (errorCode(error)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return null
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.'
    case 'auth/network-request-failed':
      return 'Could not reach Google. Check your internet connection and try again.'
    case 'auth/unauthorized-domain':
      return 'This web address is not allowed to sign in yet. Add it under Authorized domains in Firebase Authentication settings.'
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not turned on for this Firebase project yet.'
    case 'auth/user-mismatch':
      return 'That is a different Google account. Choose the one you are signed in with.'
    default:
      return 'Google sign-in did not work. Please try again.'
  }
}

export function dataErrorMessage(error: unknown): string {
  switch (errorCode(error)) {
    case 'permission-denied':
      return 'You do not have access to this data. Sign out, sign in again, and retry.'
    case 'unavailable':
      return 'Could not reach the server. Check your internet connection and try again.'
    case 'resource-exhausted':
      return 'The app has reached its free daily limit. Please try again tomorrow.'
    default:
      return 'Something went wrong while loading your data. Please try again.'
  }
}

/** Errors that will never succeed on a retry. */
export function isPermanentError(error: unknown): boolean {
  return ['permission-denied', 'invalid-argument'].includes(errorCode(error))
}

/** The document is gone, or the rules turned the write down because of that. */
export function isMissingOrRefused(error: unknown): boolean {
  return ['not-found', 'permission-denied'].includes(errorCode(error))
}
