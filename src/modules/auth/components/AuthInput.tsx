import type { InputHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface AuthInputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string
  label: string
  icon: LucideIcon
  action?: ReactNode
  trailing?: ReactNode
}

export function AuthInput({
  id,
  label,
  icon: Icon,
  action,
  trailing,
  className = '',
  ...props
}: AuthInputProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-base-content">
          {label}
        </label>
        {action}
      </div>
      <div className="relative">
        <Icon
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-base-content/40"
          strokeWidth={1.9}
          aria-hidden
        />
        <input
          id={id}
          className={`h-12 w-full rounded-xl border border-base-300 bg-base-100 pl-10 text-sm text-base-content shadow-sm outline-none transition placeholder:text-base-content/35 hover:border-base-content/20 focus:border-base-content/40 focus:ring-4 focus:ring-base-content/10 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-error aria-[invalid=true]:ring-error/15 ${
            trailing ? 'pr-11' : 'pr-3.5'
          } ${className}`}
          {...props}
        />
        {trailing ? (
          <div className="absolute top-1/2 right-1.5 -translate-y-1/2">
            {trailing}
          </div>
        ) : null}
      </div>
    </div>
  )
}
