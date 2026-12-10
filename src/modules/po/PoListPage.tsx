import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  RefreshCw,
  Search,
} from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { usePoListQuery } from './hooks/usePo'

function formatAmount(amount: string | number | null | undefined): string {
  if (amount === undefined || amount === null || amount === '') return '—'
  const numeric = Number(amount)
  if (!Number.isFinite(numeric)) return String(amount)
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(numeric)
}

function PoStatusBadge({ status }: { status?: string | null }) {
  const label = status?.trim() || 'Pending'
  const lower = label.toLowerCase()
  const isApproved =
    lower === 'approved' || lower === 'complete' || lower === 'completed'
  const isCanceled = lower === 'cancelled' || lower === 'canceled'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        isApproved
          ? 'bg-status-approved-bg text-status-approved'
          : isCanceled
            ? 'bg-status-canceled-bg text-status-canceled'
            : 'bg-status-pending-bg text-status-pending',
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          isApproved
            ? 'bg-status-approved'
            : isCanceled
              ? 'bg-status-canceled'
              : 'bg-status-pending',
        )}
      />
      {label}
    </span>
  )
}

export function PoListPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const { data, isLoading, isFetching, isError, refetch } = usePoListQuery({
    page,
    search,
  })

  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()
    if (!q) return items

    return items.filter((item) =>
      [
        item.po_ref,
        item.po_no,
        item.vendor_name,
        item.quotation_ref,
        item.project_name,
        item.po_status,
        item.status,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    )
  }, [data?.items, search])

  const totalCount = data?.total ?? filteredItems.length
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1

  return (
    <div className="space-y-5">
      <PageHeader
        title="PO"
        subtitle="View and track purchase orders across vendors and projects."
        actions={
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh purchase orders"
            title="Refresh purchase orders"
          >
            <RefreshCw
              className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
            />
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search PO ref, vendor, project or status..."
              className="pl-9"
            />
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              Loading purchase orders...
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p className="text-sm font-medium text-destructive">
                Failed to load purchase orders.
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <ClipboardList className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No purchase orders found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {search.trim()
                    ? 'Try adjusting your search query.'
                    : 'Purchase orders will appear here once created.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>PO Ref</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead>Project</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((po) => (
                      <TableRow key={po.id}>
                        <TableCell className="font-medium text-foreground">
                          {po.po_ref || po.po_no || `#${po.id}`}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {po.po_date || '—'}
                        </TableCell>
                        <TableCell className="text-sm text-foreground">
                          {po.vendor_name || '—'}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {po.quotation_ref || po.project_name || '—'}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums text-foreground">
                          {formatAmount(po.po_amount ?? po.total_amount)}
                        </TableCell>
                        <TableCell>
                          <PoStatusBadge status={po.po_status ?? po.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
                <p>
                  Showing{' '}
                  <span className="font-medium text-foreground">
                    {filteredItems.length}
                  </span>{' '}
                  of{' '}
                  <span className="font-medium text-foreground">
                    {totalCount}
                  </span>{' '}
                  purchase orders
                </p>

                {lastPage > 1 ? (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage <= 1 || isFetching}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="size-4" />
                      Prev
                    </Button>
                    <span className="px-2 font-medium text-foreground">
                      Page {currentPage} of {lastPage}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={currentPage >= lastPage || isFetching}
                      onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                    >
                      Next
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                ) : null}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
