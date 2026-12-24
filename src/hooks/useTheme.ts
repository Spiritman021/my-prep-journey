import { useState } from 'react'

/** The starting theme is set by the inline script in index.html. */
export function useTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    document.documentElement.classList.toggle('dark', !dark)
    localStorage.setItem('mpj:theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }
  return { dark, toggle }
}
