import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Loader2,
  Pencil,
  Receipt,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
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
import { formatSlipAmount } from '@/lib/purchase-slip-pdf'
import { cn } from '@/lib/utils'
import type { BillPaymentStatus, PoBillRecord } from '@/types/po'
import { normalizeBillPaymentStatus } from './api/poApi'
import { BillEditDialog } from './components/BillEditDialog'
import {
  useBillsQuery,
  useDeleteBillMutation,
  useUpdateBillStatusMutation,
} from './hooks/usePo'

function getPaymentStatusSelectClass(status: BillPaymentStatus): string {
  if (status === 'Paid') {
    return 'border-status-approved/30 bg-status-approved-bg text-status-approved'
  }
  if (status === 'Cancel') {
    return 'border-status-canceled/30 bg-status-canceled-bg text-status-canceled'
  }
  return 'border-status-pending/30 bg-status-pending-bg text-status-pending'
}

function matchesBillSearch(item: PoBillRecord, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [
    item.p_po_bill_no,
    item.p_po_bill_date,
    item.p_po_bill_amount,
    item.p_po_bill_payment_status,
    item.vendor_name,
    item.po_ref,
    item.po_no,
    item.product_name,
    item.project_ref,
  ]
    .filter(Boolean)
    .some((field) => String(field).toLowerCase().includes(q))
}

export function PaymentPendingPage() {
  const navigate = useNavigate()
  const [statusTab, setStatusTab] = useState<string>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [editingBill, setEditingBill] = useState<PoBillRecord | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PoBillRecord | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  const debouncedSearch = useDebouncedValue(search, 280)

  const { data, isLoading, isFetching, isError, refetch } = useBillsQuery({
    page,
    search: debouncedSearch,
    p_po_bill_payment_status: statusTab,
  })
  const allBillsQuery = useBillsQuery({
    page: 1,
    search: debouncedSearch,
    p_po_bill_payment_status: 'all',
  })
  const isFlatList = (allBillsQuery.data?.lastPage ?? 1) <= 1
  const pendingCountQuery = useBillsQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    p_po_bill_payment_status: 'Pending',
  })
  const paidCountQuery = useBillsQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    p_po_bill_payment_status: 'Paid',
  })
  const cancelCountQuery = useBillsQuery({
    page: 1,
    per_page: 1,
    search: debouncedSearch,
    p_po_bill_payment_status: 'Cancel',
  })

  const statusMutation = useUpdateBillStatusMutation()
  const deleteMutation = useDeleteBillMutation()

  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    return items.filter((item) => {
      const normalized = normalizeBillPaymentStatus(
        item.p_po_bill_payment_status,
      )
      if (statusTab !== 'all' && normalized !== statusTab) return false
      return matchesBillSearch(item, search)
    })
  }, [data?.items, search, statusTab])

  const statusCounts = useMemo(() => {
    if (isFlatList && allBillsQuery.data) {
      const scoped = allBillsQuery.data.items.filter((item) =>
        matchesBillSearch(item, search),
      )
      let pending = 0
      let paid = 0
      let cancel = 0
      for (const item of scoped) {
        const s = normalizeBillPaymentStatus(item.p_po_bill_payment_status)
        if (s === 'Paid') paid += 1
        else if (s === 'Cancel') cancel += 1
        else pending += 1
      }
      return { all: scoped.length, Pending: pending, Paid: paid, Cancel: cancel }
    }
    return {
      all:
        allBillsQuery.data?.total ??
        (statusTab === 'all' ? data?.total : undefined) ??
        '—',
      Pending:
        pendingCountQuery.data?.total ??
        (statusTab === 'Pending' ? data?.total : undefined) ??
        '—',
      Paid:
        paidCountQuery.data?.total ??
        (statusTab === 'Paid' ? data?.total : undefined) ??
        '—',
      Cancel:
        cancelCountQuery.data?.total ??
        (statusTab === 'Cancel' ? data?.total : undefined) ??
        '—',
    }
  }, [
    allBillsQuery.data,
    cancelCountQuery.data?.total,
    data?.total,
    isFlatList,
    paidCountQuery.data?.total,
    pendingCountQuery.data?.total,
    search,
    statusTab,
  ])

  const handleStatusChange = async (
    billId: string | number,
    nextStatus: BillPaymentStatus,
  ) => {
    setUpdatingStatusId(billId)
    try {
      const res = await statusMutation.mutateAsync({
        id: billId,
        payload: { p_po_bill_payment_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update bill status.'))
        return
      }
      toast.success(
        getApiMessage(res, `Bill status updated to ${nextStatus}.`),
      )
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update bill status.'))
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    try {
      const res = await deleteMutation.mutateAsync(deleteTarget.id)
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to delete bill.'))
        return
      }
      toast.success(getApiMessage(res, 'Bill deleted successfully.'))
      setDeleteTarget(null)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to delete bill.'))
    }
  }

  const totalCount = isFlatList
    ? filteredItems.length
    : (data?.total ?? filteredItems.length)
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1

  return (
    <div className="space-y-5">
      <PageHeader
        title="Payment Pending"
        subtitle="Track vendor bills, payment status, and bill updates."
        actions={
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh bills"
            title="Refresh bills"
            className="size-10 rounded-full bg-card"
          >
            <RefreshCw
              className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
            />
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          {
            key: 'all',
            label: 'All Bills',
            count: statusCounts.all,
            icon: Receipt,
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
            key: 'Paid',
            label: 'Paid',
            count: statusCounts.Paid,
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
                placeholder="Search bill no, vendor, PO ref..."
                className="rounded-full pl-9"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              Loading bills...
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p className="text-sm font-medium text-destructive">
                Failed to load bills.
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Receipt className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No bills found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {search.trim() || statusTab !== 'all'
                    ? 'Try adjusting your filters or search query.'
                    : 'Bills appear here after marking PO items as received.'}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-border/50">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Bill No</TableHead>
                      <TableHead>Bill Date</TableHead>
                      <TableHead>Vendor / PO Ref</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Payment Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((bill, idx) => {
                      const status = normalizeBillPaymentStatus(
                        bill.p_po_bill_payment_status,
                      )
                      const meta = [
                        bill.po_ref || bill.po_no || null,
                        bill.product_name || null,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                      return (
                        <TableRow
                          key={bill.id}
                          style={{ animationDelay: `${Math.min(idx * 28, 320)}ms` }}
                          className="row-enter"
                        >
                          <TableCell className="font-medium text-foreground">
                            <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                              {bill.p_po_bill_no || `#${bill.id}`}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground tabular-nums">
                            {formatDateDDMMYYYY(bill.p_po_bill_date)}
                          </TableCell>
                          <TableCell>
                            <div className="text-sm font-medium text-foreground">
                              {bill.vendor_name || meta || '—'}
                            </div>
                            {bill.vendor_name && meta ? (
                              <div className="text-xs text-muted-foreground">
                                {meta}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell className="text-right text-sm font-semibold tabular-nums text-foreground">
                            ₹{formatSlipAmount(Number(bill.p_po_bill_amount) || 0)}
                          </TableCell>
                          <TableCell>
                            <Select
                              value={status}
                              onValueChange={(val) =>
                                handleStatusChange(
                                  bill.id,
                                  normalizeBillPaymentStatus(val),
                                )
                              }
                              disabled={updatingStatusId === bill.id}
                            >
                              <SelectTrigger
                                className={cn(
                                  'h-7 w-[115px] rounded-full text-xs font-semibold',
                                  getPaymentStatusSelectClass(status),
                                )}
                              >
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Paid">Paid</SelectItem>
                                <SelectItem value="Cancel">Cancel</SelectItem>
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {bill.po_id ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => navigate(`/po/${bill.po_id}`)}
                                  aria-label={`View PO ${bill.po_ref || bill.po_id}`}
                                  title="View PO"
                                >
                                  <Eye className="size-4" />
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setEditingBill(bill)
                                  setEditOpen(true)
                                }}
                                aria-label={`Edit bill ${bill.p_po_bill_no || bill.id}`}
                                title="Edit bill"
                              >
                                <Pencil className="size-4" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeleteTarget(bill)}
                                className="text-destructive hover:text-destructive"
                                aria-label={`Delete bill ${bill.p_po_bill_no || bill.id}`}
                                title="Delete bill"
                              >
                                <Trash2 className="size-4" />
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
                  bills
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

      <BillEditDialog
        bill={editingBill}
        open={editOpen}
        onOpenChange={setEditOpen}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Bill"
        description={`Are you sure you want to delete bill "${deleteTarget?.p_po_bill_no || `#${deleteTarget?.id ?? ''}`}"?`}
        confirmLabel="Delete"
        isLoading={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
