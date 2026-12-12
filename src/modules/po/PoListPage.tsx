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
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { cn } from '@/lib/utils'
import type { PoStatus } from '@/types/po'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  History,
  Loader2,
  PackageCheck,
  Pencil,
  Printer,
  RefreshCw,
  Search,
  XCircle
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  areAllOrderQuantitiesReceived,
  normalizePoStatus,
  poApi,
} from './api/poApi'
import { PoHistoryDialog } from './components/PoHistoryDialog'
import { PoReceiveDialog } from './components/PoReceiveDialog'
import {
  useCyearsQuery,
  usePoListQuery,
  useUpdatePoStatusMutation,
} from './hooks/usePo'

function getStatusSelectClass(status: PoStatus): string {
  if (status === 'Received') {
    return 'border-status-approved/30 bg-status-approved-bg text-status-approved'
  }
  if (status === 'Cancel') {
    return 'border-status-canceled/30 bg-status-canceled-bg text-status-canceled'
  }
  return 'border-status-pending/30 bg-status-pending-bg text-status-pending'
}

export function PoListPage() {
  const navigate = useNavigate()
  const [statusTab, setStatusTab] = useState<string>('all')
  const [yearFilter, setYearFilter] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [receivePoId, setReceivePoId] = useState<string | number | null>(null)
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [historyPoRef, setHistoryPoRef] = useState<string | null>(null)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  const debouncedSearch = useDebouncedValue(search, 280)

  const { data: cyearList = [] } = useCyearsQuery()
  const { data, isLoading, isFetching, isError, refetch } = usePoListQuery({
    page,
    search: debouncedSearch,
    year: yearFilter,
    status: statusTab,
  })
  // Dedicated totals (per_page=1, only `total` is used) so the status
  // cards don't depend on the current page/filtered items: "All Orders"
  // always shows the overall total for the current search/year, and
  // switching status tabs never changes any card count.
  const allCountQuery = usePoListQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    year: yearFilter,
    status: 'all',
  })
  const pendingCountQuery = usePoListQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    year: yearFilter,
    status: 'Pending',
  })
  const receivedCountQuery = usePoListQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    year: yearFilter,
    status: 'Received',
  })
  const cancelCountQuery = usePoListQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    year: yearFilter,
    status: 'Cancel',
  })
  const statusMutation = useUpdatePoStatusMutation()

  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()

    return items.filter((item) => {
      const normalizedStatus = normalizePoStatus(item.po_status ?? item.status)
      if (statusTab !== 'all' && normalizedStatus !== statusTab) return false
      if (yearFilter !== 'all' && item.year && item.year !== yearFilter) {
        return false
      }
      if (!q) return true

      return [
        item.po_ref,
        item.po_no,
        item.vendor_name,
        item.project_ref,
        item.project_ref_rev,
        item.quotation_ref,
        item.project_name,
        item.po_status,
        item.status,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })
  }, [data?.items, search, statusTab, yearFilter])

  const handleStatusChange = async (
    poId: string | number,
    nextStatus: PoStatus,
  ) => {
    setUpdatingStatusId(poId)
    try {
      if (nextStatus === 'Received') {
        const detail = await poApi.getPoById(poId)
        if (!areAllOrderQuantitiesReceived(detail?.subs ?? [])) {
          toast.error(
            'All ordered quantities must be received before marking PO as Received.',
          )
          return
        }
      }

      const res = await statusMutation.mutateAsync({
        id: poId,
        payload: { po_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update PO status.'))
        return
      }
      toast.success(getApiMessage(res, `PO status updated to ${nextStatus}.`))
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update PO status.'))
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
    Received:
      receivedCountQuery.data?.total ??
      (statusTab === 'Received' ? data?.total : undefined) ??
      '—',
    Cancel:
      cancelCountQuery.data?.total ??
      (statusTab === 'Cancel' ? data?.total : undefined) ??
      '—',
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Purchase Orders"
        subtitle="View and track purchase orders across vendors and projects."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label="Refresh purchase orders"
              title="Refresh purchase orders"
              className="size-10 rounded-full bg-card"
            >
              <RefreshCw
                className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
            
          </>
        }
      />

      {/* 4-Card Status Summary Strip (Reference: Gestion des commandes) */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            key: 'all',
            label: 'All Orders',
            count: statusCounts.all,
            icon: ClipboardList,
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
            key: 'Received',
            label: 'Received',
            count: statusCounts.Received,
            icon: CheckCircle2,
            tint: 'bg-status-approved-bg text-status-approved',
          },
          {
            key: 'Cancel',
            label: 'Canceled',
            count: statusCounts.Cancel,
            icon: XCircle,
            tint: 'bg-status-canceled-bg text-status-canceled',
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
                  'flex size-10 items-center justify-center rounded-2xl',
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
          {/* Search & Year Toolbar */}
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
                placeholder="Search PO ref, vendor, project..."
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
                  {search.trim() || statusTab !== 'all' || yearFilter !== 'all'
                    ? 'Try adjusting your filters or search query.'
                    : 'Create a purchase order from any project summary.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-border/50">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>PO Ref</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Vendor</TableHead>
                      <TableHead>Project Ref</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((po, idx) => {
                      const status = normalizePoStatus(
                        po.po_status ?? po.status,
                      )
                      const vendorName = po.vendor_name || '—'
                      const initials = (po.vendor_name || 'V')
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? '')
                        .join('')
                      return (
                        <TableRow
                          key={po.id}
                          onClick={() => navigate(`/po/${po.id}`)}
                          style={{ animationDelay: `${Math.min(idx * 28, 320)}ms` }}
                          className="row-enter cursor-pointer"
                        >
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                              {po.po_ref || po.po_no || `#${po.id}`}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {formatDateDDMMYYYY(po.po_date)}
                          </TableCell>
                          <TableCell className="text-sm font-medium text-foreground">
                            <div className="flex items-center gap-2.5">
                              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                                {initials || 'V'}
                              </span>
                              <span>{vendorName}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {po.project_ref ||
                              po.quotation_ref ||
                              po.project_name ||
                              '—'}
                          </TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            <Select
                              value={status}
                              onValueChange={(val) =>
                                handleStatusChange(
                                  po.id,
                                  (val as PoStatus) ?? 'Pending',
                                )
                              }
                              disabled={updatingStatusId === po.id}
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
                                <SelectItem value="Received">
                                  Received
                                </SelectItem>
                                <SelectItem value="Cancel">Cancel</SelectItem>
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
                                onClick={() => navigate(`/po/${po.id}`)}
                                aria-label={`View PO ${po.po_ref || po.id}`}
                                title="View PO"
                              >
                                <Eye className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/po/${po.id}/edit`)}
                                aria-label={`Edit PO ${po.po_ref || po.id}`}
                                title="Edit PO"
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setReceivePoId(po.id)
                                  setReceiveOpen(true)
                                }}
                                aria-label={`Update received for PO ${po.po_ref || po.id}`}
                                title="Update received"
                              >
                                <PackageCheck className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/po/${po.id}/slip`)}
                                aria-label={`Purchase slip for PO ${po.po_ref || po.id}`}
                                title="Purchase Slip"
                              >
                                <Printer className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setHistoryPoRef(po.po_ref || po.po_no || null)
                                  setHistoryOpen(true)
                                }}
                                aria-label={`View history for PO ${po.po_ref || po.id}`}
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

      <PoReceiveDialog
        poId={receivePoId}
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
      />

      <PoHistoryDialog
        poRef={historyPoRef}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />
    </div>
  )
}
