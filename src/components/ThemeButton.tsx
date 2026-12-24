import { useTheme } from '../hooks/useTheme'
import { IconButton } from './ui'

export function ThemeButton() {
  const { dark, toggle } = useTheme()
  return (
    <IconButton
      icon={dark ? 'sun' : 'moon'}
      label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={toggle}
    />
  )
}
