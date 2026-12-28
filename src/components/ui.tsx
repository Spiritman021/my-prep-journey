import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

const buttonStyles = {
  primary: 'bg-accent text-on-accent hover:opacity-90',
  secondary: 'border border-control bg-card text-ink hover:bg-well',
  quiet: 'text-accent hover:bg-well',
  danger: 'bg-danger text-card hover:opacity-90',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonStyles
}

export function Button({ variant = 'secondary', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-medium transition disabled:opacity-50 ${buttonStyles[variant]} ${className}`}
      {...props}
    />
  )
}

const iconPaths = {
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM13 7l4 4',
  delete: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  moon: 'M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z',
  install: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
  person: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',
  back: 'M15 5l-7 7 7 7',
  backspace: 'M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  notes: 'M6 3h9l4 4v14H6zM9.5 9h3M9.5 13h6M9.5 17h6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  grip: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01',
}

export function Icon({ name, className = 'size-5' }: { name: keyof typeof iconPaths; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'check' || name === 'grip' ? 3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={iconPaths[name]} />
    </svg>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: keyof typeof iconPaths
  label: string
}

export function IconButton({ icon, label, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition hover:bg-well hover:text-ink"
      {...props}
    >
      <Icon name={icon} />
    </button>
  )
}

interface DeleteButtonProps {
  label: string
  /** The word shown while asking. */
  confirm?: string
  onDelete: () => void
}

/** Asks once more in place before deleting something that took effort to enter. */
export function DeleteButton({ label, confirm = 'Delete?', onDelete }: DeleteButtonProps) {
  const [asking, setAsking] = useState(false)
  if (!asking) return <IconButton icon="delete" label={label} onClick={() => setAsking(true)} />
  return (
    <Button
      autoFocus
      variant="danger"
      aria-label={`${label}. Press again to confirm`}
      onBlur={() => setAsking(false)}
      onKeyDown={(event) => event.key === 'Escape' && setAsking(false)}
      onClick={onDelete}
    >
      {confirm}
    </Button>
  )
}

/** A labelled bar with its value written out. */
export function Bar({ label, value, percent }: { label: string; value: string; percent: number }) {
  return (
    <>
      <p className="flex justify-between gap-3">
        <span>{label}</span>
        <span className="font-medium tabular-nums">{value}</span>
      </p>
      <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-well">
        <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
      </div>
    </>
  )
}

interface TickProps {
  checked: boolean
  label: string
  disabled?: boolean
  onChange: () => void
}

/** A large, custom-drawn checkbox that is still a real checkbox underneath. */
export function Tick({ checked, label, disabled, onChange }: TickProps) {
  return (
    <span className="relative inline-flex size-11 shrink-0 items-center justify-center">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={onChange}
        className="peer absolute inset-0 cursor-pointer appearance-none rounded-xl disabled:cursor-wait"
      />
      <span
        className={`pointer-events-none flex size-7 items-center justify-center rounded-lg border-2 transition ${
          checked ? 'border-accent bg-accent text-on-accent' : 'border-control bg-card'
        }`}
      >
        {checked && <Icon name="check" className="size-4" />}
      </span>
    </span>
  )
}

interface ChoiceProps<T extends string | number> {
  label: string
  options: readonly { value: T; label: string }[]
  selected: readonly T[]
  /** Picks one instead of any number. */
  single?: boolean
  onChange: (selected: T[]) => void
}

/** A row of buttons to pick one or more from. */
export function Choice<T extends string | number>({ label, options, selected, single, onChange }: ChoiceProps<T>) {
  const id = useId()
  return (
    <div role="group" aria-labelledby={id}>
      <p id={id} className="mb-2 font-medium">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option.value)
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              onClick={() =>
                onChange(
                  single
                    ? [option.value]
                    : on
                      ? selected.filter((value) => value !== option.value)
                      : [...selected, option.value],
                )
              }
              className={`min-h-11 min-w-11 rounded-xl border px-3 font-medium transition ${
                on ? 'border-accent bg-accent text-on-accent' : 'border-control bg-card hover:bg-well'
              }`}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const inputClass =
  'min-h-12 w-full min-w-0 rounded-xl border border-control bg-card px-3 text-base text-ink placeholder:text-muted disabled:opacity-60'

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
}

export function Field({ label, ...props }: FieldProps) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <input id={id} className={inputClass} {...props} />
    </div>
  )
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string
}

export function TextArea({ label, ...props }: TextAreaProps) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <textarea id={id} rows={2} className={`${inputClass} py-2.5`} {...props} />
    </div>
  )
}

interface SelectFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string
  options: readonly { value: string; label: string }[]
}

export function SelectField({ label, options, ...props }: SelectFieldProps) {
  const id = useId()
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      <select id={id} className={inputClass} {...props}>
        {options.map(({ value, label: text }) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  )
}

interface CardProps {
  title: string
  action?: ReactNode
  children: ReactNode
}

export function Card({ title, action, children }: CardProps) {
  const id = useId()
  return (
    <section aria-labelledby={id} className="min-w-0 rounded-2xl border border-line bg-card p-4 sm:p-6">
      <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  )
}

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-3 py-1">
      <span className="sr-only">{label}</span>
      <div className="h-11 animate-pulse rounded-xl bg-well" />
      <div className="h-11 w-3/4 animate-pulse rounded-xl bg-well" />
    </div>
  )
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl bg-danger-soft p-4 text-danger">
      <p>{message}</p>
      {onRetry && (
        <Button className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/** Native modal dialog: traps focus, closes on Escape and returns focus when closed. */
export function Dialog({ title, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  // A layout effect closes the dialog before it leaves the page, which returns focus.
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-card p-5 text-ink backdrop:bg-black/50 sm:p-6"
    >
      <h2 id={id} className="mb-4 text-xl font-semibold">
        {title}
      </h2>
      {children}
    </dialog>
  )
}
