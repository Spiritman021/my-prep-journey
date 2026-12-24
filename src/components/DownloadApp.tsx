import { isAndroidApp } from '../lib/androidApp'
import { isIos } from '../lib/install'
import { Icon } from './ui'

/** The Android app's file. GitHub replaces it whenever the app changes. */
const APK = '/my-prep-journey.apk'

/** Not shown inside the app itself, or on an iPhone or iPad, which cannot install it. */
export function DownloadApp({ className = '' }: { className?: string }) {
  if (isAndroidApp || isIos()) return null
  return (
    <a
      href={APK}
      download
      className={`flex min-h-12 items-center justify-center gap-2 rounded-xl border border-control bg-card px-4 font-medium hover:bg-well ${className}`}
    >
      <Icon name="install" />
      Download App
      <span className="text-sm font-normal text-muted">for Android</span>
    </a>
  )
}
