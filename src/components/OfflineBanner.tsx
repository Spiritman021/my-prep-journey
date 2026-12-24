import { useOnline } from '../hooks/useOnline'

export function OfflineBanner() {
  const online = useOnline()
  return (
    <div role="status">
      {!online && (
        <p className="bg-ink px-4 py-2.5 text-center text-sm font-medium text-page">
          You are offline. Changes are kept on this device and will sync when you reconnect.
        </p>
      )}
    </div>
  )
}
