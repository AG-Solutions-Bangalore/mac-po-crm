import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { normalizeVendorStatus } from '../api/vendorApi'

interface VendorStatusBadgeProps {
  status: unknown
  className?: string
}

export function VendorStatusBadge({ status, className }: VendorStatusBadgeProps) {
  const normalized = normalizeVendorStatus(status)
  const isActive = normalized === 'Active'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        isActive
          ? 'bg-status-approved-bg text-status-approved'
          : 'bg-status-canceled-bg text-status-canceled',
        className,
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          isActive ? 'bg-status-approved' : 'bg-status-canceled',
        )}
      />
      {normalized}
    </span>
  )
}

interface VendorStatusToggleProps {
  status: unknown
  isPending?: boolean
  onToggle: (nextStatus: 'Active' | 'Inactive') => void
}

export function VendorStatusToggle({
  status,
  isPending = false,
  onToggle,
}: VendorStatusToggleProps) {
  const normalized = normalizeVendorStatus(status)
  const isActive = normalized === 'Active'
  const nextStatus = isActive ? 'Inactive' : 'Active'

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => onToggle(nextStatus)}
      title={`Click to mark as ${nextStatus}`}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition-all hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60',
        isActive
          ? 'bg-status-approved-bg text-status-approved'
          : 'bg-status-canceled-bg text-status-canceled',
      )}
    >
      {isPending ? (
        <Loader2 className="size-3 animate-spin" />
      ) : (
        <span
          className={cn(
            'size-1.5 rounded-full',
            isActive ? 'bg-status-approved' : 'bg-status-canceled',
          )}
        />
      )}
      {normalized}
    </button>
  )
}
