import type { InputHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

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
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {label}
        </label>
        {action}
      </div>
      <div className="group relative">
        <Icon
          className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground transition-colors group-focus-within:text-primary"
          strokeWidth={1.9}
          aria-hidden
        />
        <input
          id={id}
          className={cn(
            'h-12 w-full rounded-2xl border border-border bg-card pr-4 pl-11 text-base text-foreground shadow-sm transition outline-none placeholder:text-muted-foreground/60 hover:border-foreground/25 focus:border-primary focus:ring-4 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-destructive/15',
            trailing ? 'pr-12' : 'pr-4',
            className,
          )}
          {...props}
        />
        {trailing ? (
          <div className="absolute top-1/2 right-2 -translate-y-1/2">
            {trailing}
          </div>
        ) : null}
      </div>
    </div>
  )
}
