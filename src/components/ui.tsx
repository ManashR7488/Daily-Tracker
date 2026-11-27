import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'
import type { Member } from '../db/db'
import { getCategory, toneTile } from '../lib/categories'
import { avatarColor, initials } from '../lib/people'

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(' ')
}

// ---------- Button ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const variants: Record<Variant, string> = {
  primary: 'bg-primary text-on-primary',
  secondary: 'bg-surface-2 text-ink',
  ghost: 'bg-transparent text-accent',
  danger: 'bg-negative-bg text-negative',
}

export function Button({
  variant = 'primary',
  size = 'lg',
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'lg' | 'md' | 'sm' }) {
  const sizes = {
    lg: 'h-14 rounded-2xl px-5 text-[17px]',
    md: 'h-11 rounded-xl px-4 text-[15px]',
    sm: 'h-9 rounded-full px-3.5 text-[14px]',
  }
  return (
    <button
      type="button"
      className={cx(
        'pressable inline-flex items-center justify-center gap-2 font-semibold',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}

// ---------- Avatar ----------

const avatarSizes = {
  xs: 'size-6 text-[11px]',
  sm: 'size-8 text-[13px]',
  md: 'size-10 text-[15px]',
  lg: 'size-12 text-[17px]',
  xl: 'size-16 text-[22px]',
  '2xl': 'size-28 text-[40px]',
}

/** A person's photo, or their initials on their colour when they have none. */
export function Avatar({
  member,
  size = 'md',
  className,
}: {
  member: (Pick<Member, 'name' | 'color'> & { photo?: string }) | undefined
  size?: keyof typeof avatarSizes
  className?: string
}) {
  const photo = member?.photo
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold',
        avatarSizes[size],
        photo ? 'bg-surface-2' : avatarColor(member?.color ?? 0),
        className,
      )}
    >
      {photo ? (
        <img src={photo} alt="" draggable={false} decoding="async" className="size-full object-cover" />
      ) : (
        initials(member?.name ?? '?')
      )}
    </span>
  )
}

// ---------- Category tile ----------

const tileSizes = {
  sm: 'size-9 rounded-[11px] [&>svg]:size-[18px]',
  md: 'size-11 rounded-[13px] [&>svg]:size-[22px]',
  xl: 'size-16 rounded-[20px] [&>svg]:size-8',
}

export function CategoryTile({ id, size = 'md' }: { id: string; size?: keyof typeof tileSizes }) {
  const category = getCategory(id)
  const Icon = category.icon
  return (
    <span
      aria-hidden="true"
      className={cx('inline-flex shrink-0 items-center justify-center', tileSizes[size], toneTile[category.tone])}
    >
      <Icon strokeWidth={2} />
    </span>
  )
}

// ---------- Layout ----------

export function ScreenHeader({ title, eyebrow, right }: { title: string; eyebrow?: string; right?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-3 px-5 pt-4 pb-3">
      <div className="min-w-0">
        {eyebrow && <p className="text-[13px] font-medium text-muted">{eyebrow}</p>}
        <h1 className="truncate text-[30px] leading-tight font-bold tracking-tight">{title}</h1>
      </div>
      {right}
    </header>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pt-6 pb-2">
      <h2 className="text-[13px] font-semibold tracking-wide text-muted uppercase">{children}</h2>
      {action}
    </div>
  )
}

/** iOS-style inset grouped list. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('mx-4 overflow-hidden rounded-2xl bg-surface', className)}>{children}</div>
}

export function Row({
  icon,
  title,
  subtitle,
  right,
  onClick,
  danger,
  checked,
}: {
  icon?: ReactNode
  title: ReactNode
  subtitle?: ReactNode
  right?: ReactNode
  onClick?: () => void
  danger?: boolean
  /** Makes the row a switch for screen readers. */
  checked?: boolean
}) {
  const className = cx(
    'flex w-full items-center gap-3 px-4 py-3 text-left',
    onClick && 'transition-colors active:bg-surface-2',
    '[&:not(:last-child)]:border-b [&:not(:last-child)]:border-line',
  )
  const content = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className={cx('block truncate text-[16px]', danger ? 'text-negative' : 'text-ink')}>{title}</span>
        {subtitle && <span className="block truncate text-[13px] text-muted">{subtitle}</span>}
      </span>
      {right}
    </>
  )
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={className}
      role={checked === undefined ? undefined : 'switch'}
      aria-checked={checked}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="tablist" className="mx-4 flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 flex-1 rounded-lg text-[14px] font-medium transition-colors',
            o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="mb-4 flex size-16 items-center justify-center rounded-3xl bg-surface-2 text-muted [&>svg]:size-8">
        {icon}
      </div>
      <p className="text-[17px] font-semibold">{title}</p>
      <p className="mt-1 text-[15px] text-muted">{body}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

/** iOS-style on/off switch. Visual only: the row around it handles the tap. */
export function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'relative inline-flex h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200',
        on ? 'bg-positive' : 'bg-surface-2 ring-1 ring-line ring-inset',
      )}
    >
      <span
        className={cx(
          'absolute top-[2px] left-[2px] size-[27px] rounded-full bg-white shadow-md shadow-black/20 transition-transform duration-200',
          on && 'translate-x-5',
        )}
      />
    </span>
  )
}

export function TextField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        'h-12 w-full rounded-xl bg-surface-2 px-4 text-[17px] text-ink outline-none placeholder:text-faint focus:ring-2 focus:ring-accent/40',
        className,
      )}
      {...props}
    />
  )
}
