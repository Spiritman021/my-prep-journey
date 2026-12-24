import { useEffect, useState } from 'react'
import { tellAndroidApp } from '../lib/androidApp'

/** The starting theme is set by the inline script in index.html. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  // The Android app colours the area behind the phone's status bar to match.
  useEffect(() => tellAndroidApp({ type: 'theme', dark }), [dark])
  const toggle = () => {
    document.documentElement.classList.toggle('dark', !dark)
    localStorage.setItem('mpj:theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }
  return { dark, toggle }
}
