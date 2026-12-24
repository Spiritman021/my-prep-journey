import { useState, useSyncExternalStore } from 'react'
import { installWay, onInstallChange, showInstallPrompt } from '../lib/install'
import { Button, Dialog, IconButton } from './ui'

export function InstallButton() {
  const way = useSyncExternalStore(onInstallChange, installWay)
  const [open, setOpen] = useState(false)
  if (!way) return null
  return (
    <>
      <IconButton
        icon="install"
        label="Install app"
        onClick={() => (way === 'prompt' ? showInstallPrompt() : setOpen(true))}
      />
      {open && (
        <Dialog title="Install on your iPhone or iPad" onClose={() => setOpen(false)}>
          <ol className="list-decimal space-y-2 pl-5">
            <li>Open this page in Safari.</li>
            <li>Tap the Share button, the square with an arrow pointing up.</li>
            <li>Choose Add to Home Screen, then tap Add.</li>
          </ol>
          <Button variant="primary" className="mt-6 w-full" onClick={() => setOpen(false)}>
            Close
          </Button>
        </Dialog>
      )}
    </>
  )
}
