import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  History,
  Loader2,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Truck,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { cn } from '@/lib/utils'
import { useCyearsQuery } from '@/modules/po'
import type { DcStatus } from '@/types/dc'
import { normalizeDcStatus } from './api/dcApi'
import { DcHistoryDialog } from './components/DcHistoryDialog'
import { useDcListQuery, useUpdateDcStatusMutation } from './hooks/useDc'

function getStatusSelectClass(status: DcStatus): string {
  if (status === 'Complete') {
    return 'border-status-approved/30 bg-status-approved-bg text-status-approved'
  }
  if (status === 'Accept') {
    return 'border-status-ongoing/30 bg-status-ongoing-bg text-status-ongoing'
  }
  if (status === 'Cancel') {
    return 'border-status-canceled/30 bg-status-canceled-bg text-status-canceled'
  }
  return 'border-status-pending/30 bg-status-pending-bg text-status-pending'
}

export function DcListPage() {
  const navigate = useNavigate()
  const [statusTab, setStatusTab] = useState<string>('all')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [historyDcRef, setHistoryDcRef] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  const { data: cyearList = [] } = useCyearsQuery()
  const { data, isLoading, isFetching, isError, refetch } = useDcListQuery({
    page,
    search,
    year: yearFilter,
    status: statusTab,
  })
  // Dedicated totals (per_page=1, only `total` used) — same pattern as
  // PO list: status cards stay static when switching tabs.
  const allCountQuery = useDcListQuery({
    page: 1,
    per_page: 1,
    search,
    year: yearFilter,
    status: 'all',
  })
  const pendingCountQuery = useDcListQuery({
    page: 1,
    per_page: 1,
    search,
    year: yearFilter,
    status: 'Pending',
  })
  const acceptCountQuery = useDcListQuery({
    page: 1,
    per_page: 1,
    search,
    year: yearFilter,
    status: 'Accept',
  })
  const cancelCountQuery = useDcListQuery({
    page: 1,
    per_page: 1,
    search,
    year: yearFilter,
    status: 'Cancel',
  })
  const completeCountQuery = useDcListQuery({
    page: 1,
    per_page: 1,
    search,
    year: yearFilter,
    status: 'Complete',
  })
  const statusMutation = useUpdateDcStatusMutation()

  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()

    return items.filter((item) => {
      const normalizedStatus = normalizeDcStatus(item.dc_status ?? item.status)
      if (statusTab !== 'all' && normalizedStatus !== statusTab) return false
      if (yearFilter !== 'all' && item.year && item.year !== yearFilter) {
        return false
      }
      if (!q) return true

      return [
        item.dc_ref,
        item.dc_no,
        item.field_name,
        item.field_mobile,
        item.sales_name,
        item.project_ref,
        item.project_ref_rev,
        item.dc_status,
        item.status,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })
  }, [data?.items, search, statusTab, yearFilter])

  const handleStatusChange = async (
    dcId: string | number,
    nextStatus: DcStatus,
  ) => {
    setUpdatingStatusId(dcId)
    try {
      const res = await statusMutation.mutateAsync({
        id: dcId,
        payload: { dc_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update DC status.'))
        return
      }
      toast.success(getApiMessage(res, `DC status updated to ${nextStatus}.`))
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update DC status.'))
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const totalCount = data?.total ?? filteredItems.length
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1

  const statusCounts = {
    all:
      allCountQuery.data?.total ??
      (statusTab === 'all' ? data?.total : undefined) ??
      '—',
    Pending:
      pendingCountQuery.data?.total ??
      (statusTab === 'Pending' ? data?.total : undefined) ??
      '—',
    Accept:
      acceptCountQuery.data?.total ??
      (statusTab === 'Accept' ? data?.total : undefined) ??
      '—',
    Cancel:
      cancelCountQuery.data?.total ??
      (statusTab === 'Cancel' ? data?.total : undefined) ??
      '—',
    Complete:
      completeCountQuery.data?.total ??
      (statusTab === 'Complete' ? data?.total : undefined) ??
      '—',
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Delivery Challans"
        subtitle="Manage delivery challans, field team assignments, and stock dispatch."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label="Refresh delivery challans"
              title="Refresh delivery challans"
              className="size-10 rounded-full bg-card"
            >
              <RefreshCw
                className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/dc/create')}
              className="bg-brand-gradient h-10 gap-2 rounded-full px-5 text-white shadow-md shadow-primary/20 hover:opacity-95"
            >
              <Plus className="size-4" />
              New DC
            </Button>
          </>
        }
      />

      {/* Status summary cards — same design as Purchase Orders */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[
          {
            key: 'all',
            label: 'All Challans',
            count: statusCounts.all,
            icon: Truck,
            tint: 'bg-brand-soft text-primary',
          },
          {
            key: 'Pending',
            label: 'Pending',
            count: statusCounts.Pending,
            icon: Clock,
            tint: 'bg-status-pending-bg text-status-pending',
          },
          {
            key: 'Accept',
            label: 'Accept',
            count: statusCounts.Accept,
            icon: CheckCircle2,
            tint: 'bg-status-ongoing-bg text-status-ongoing',
          },
          {
            key: 'Cancel',
            label: 'Canceled',
            count: statusCounts.Cancel,
            icon: XCircle,
            tint: 'bg-status-canceled-bg text-status-canceled',
          },
          {
            key: 'Complete',
            label: 'Complete',
            count: statusCounts.Complete,
            icon: BadgeCheck,
            tint: 'bg-status-approved-bg text-status-approved',
          },
        ].map((card) => {
          const Icon = card.icon
          const active = statusTab === card.key
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setStatusTab(card.key)
                setPage(1)
              }}
              className={cn(
                'bento-shadow flex items-center justify-between rounded-2xl border px-3 py-3 text-left transition-all hover:-translate-y-0.5 sm:px-4 sm:py-3.5',
                active
                  ? 'border-primary/40 bg-card ring-2 ring-primary/15'
                  : 'border-border/80 bg-card',
              )}
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {card.label}
                </p>
                <p className="mt-1 text-xl font-bold text-foreground tabular-nums sm:text-2xl">
                  {card.count}
                </p>
              </div>
              <span
                className={cn(
                  'flex size-10 shrink-0 items-center justify-center rounded-2xl',
                  card.tint,
                )}
              >
                <Icon className="size-5" />
              </span>
            </button>
          )
        })}
      </div>

      <Card>
        <CardContent className="space-y-4">

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value)
                  setPage(1)
                }}
                placeholder="Search DC ref, field team, project or status..."
                className="rounded-full pl-9"
              />
            </div>

            <Select
              value={yearFilter}
              onValueChange={(val) => {
                setYearFilter(val ?? 'all')
                setPage(1)
              }}
            >
              <SelectTrigger className="w-full rounded-full sm:w-[140px]">
                <SelectValue placeholder="All Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Years</SelectItem>
                {cyearList.map((c) => (
                  <SelectItem key={c.cyear} value={c.cyear}>
                    {c.cyear}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              Loading delivery challans...
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p className="text-sm font-medium text-destructive">
                Failed to load delivery challans.
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Truck className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No delivery challans found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {search.trim() || statusTab !== 'all' || yearFilter !== 'all'
                    ? 'Try adjusting your filters or search query.'
                    : 'Create a delivery challan from any project summary.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-border/50">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>DC Ref</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Field Team</TableHead>
                      <TableHead>Project Ref</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((dc, idx) => {
                      const status = normalizeDcStatus(
                        dc.dc_status ?? dc.status,
                      )
                      const memberName =
                        dc.field_name || dc.sales_name || '—'
                      const initials = memberName
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? '')
                        .join('')
                      return (
                        <TableRow
                          key={dc.id}
                          onClick={() => navigate(`/dc/${dc.id}`)}
                          style={{ animationDelay: `${Math.min(idx * 28, 320)}ms` }}
                          className="row-enter cursor-pointer"
                        >
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                              {dc.dc_ref || dc.dc_no || `#${dc.id}`}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {formatDateDDMMYYYY(dc.dc_date)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            <div className="flex items-center gap-2.5">
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                                {initials || '—'}
                              </span>
                              <div>
                                <div className="font-medium">{memberName}</div>
                                {dc.field_mobile ? (
                                  <div className="text-xs text-muted-foreground">
                                    {dc.field_mobile}
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {dc.project_ref || '—'}
                          </TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Select
                              value={status}
                              onValueChange={(val) =>
                                handleStatusChange(
                                  dc.id,
                                  (val as DcStatus) ?? 'Pending',
                                )
                              }
                              disabled={updatingStatusId === dc.id}
                            >
                              <SelectTrigger
                                className={cn(
                                  'h-7 w-[115px] rounded-full text-xs font-semibold',
                                  getStatusSelectClass(status),
                                )}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Accept">Accept</SelectItem>
                                <SelectItem value="Cancel">Cancel</SelectItem>
                                <SelectItem value="Complete">
                                  Complete
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell
                            className="text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/dc/${dc.id}`)}
                                aria-label={`View DC ${dc.dc_ref || dc.id}`}
                                title="View DC"
                              >
                                <Eye className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/dc/${dc.id}/edit`)}
                                aria-label={`Edit DC ${dc.dc_ref || dc.id}`}
                                title="Edit DC"
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/dc/${dc.id}/slip`)}
                                aria-label={`Delivery challan for DC ${dc.dc_ref || dc.id}`}
                                title="Delivery Challan"
                              >
                                <Printer className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setHistoryDcRef(dc.dc_ref || dc.dc_no || null)
                                  setHistoryOpen(true)
                                }}
                                aria-label={`View history for DC ${dc.dc_ref || dc.id}`}
                                title="View History"
                              >
                                <History className="size-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })}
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
                  delivery challans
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

      <DcHistoryDialog
        dcRef={historyDcRef}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />

    </div>
  )
}
