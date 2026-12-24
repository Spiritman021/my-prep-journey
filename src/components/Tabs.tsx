export const TABS = ['Today', 'Progress', 'Practice', 'Revision'] as const
export type Tab = (typeof TABS)[number]

export function Tabs({ tab, onChange }: { tab: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav aria-label="Pages" className="mx-auto mb-4 max-w-5xl px-4">
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-card p-1">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-current={name === tab ? 'page' : undefined}
            onClick={() => onChange(name)}
            className={`min-h-11 min-w-0 rounded-xl text-sm font-medium sm:text-base transition ${
              name === tab ? 'bg-accent text-on-accent' : 'text-ink hover:bg-well'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </nav>
  )
}
