import { useEffect, useMemo, useState } from 'react'
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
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
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import type { VendorRecord } from '@/types/vendor'
import { normalizeVendorStatus } from './api/vendorApi'
import { VendorDetailDialog } from './components/VendorDetailDialog'
import { VendorFormDialog } from './components/VendorFormDialog'
import { VendorStatusToggle } from './components/VendorStatusBadge'
import {
  useUpdateVendorStatusMutation,
  useVendorsQuery,
} from './hooks/useVendors'

export function VendorsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const urlQuery = searchParams.get('q') ?? ''

  const [search, setSearch] = useState(urlQuery)
  const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>(
    'all',
  )
  const [page, setPage] = useState(1)

  const [formOpen, setFormOpen] = useState(false)
  const [editingVendor, setEditingVendor] = useState<VendorRecord | null>(null)
  const [detailVendorId, setDetailVendorId] = useState<string | number | null>(
    null,
  )
  const [detailOpen, setDetailOpen] = useState(false)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  useEffect(() => {
    setSearch(urlQuery)
    setPage(1)
  }, [urlQuery])

  const debouncedSearch = useDebouncedValue(search, 280)

  const { data, isLoading, isFetching, isError, refetch } = useVendorsQuery({
    page,
    per_page: 15,
    search: debouncedSearch,
    vendor_status: statusFilter,
  })

  // Summary-card totals are fetched independently of the table filter/search
  // so they always reflect the overall vendor counts.
  const allVendorsQuery = useVendorsQuery({
    page: 1,
    per_page: 1,
    vendor_status: 'all',
  })
  const activeVendorsQuery = useVendorsQuery({
    page: 1,
    per_page: 1,
    vendor_status: 'Active',
  })
  const inactiveVendorsQuery = useVendorsQuery({
    page: 1,
    per_page: 1,
    vendor_status: 'Inactive',
  })

  const statusMutation = useUpdateVendorStatusMutation()

  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()
    return items.filter((item) => {
      const matchesStatus =
        statusFilter === 'all' ||
        normalizeVendorStatus(item.vendor_status) === statusFilter

      if (!matchesStatus) return false
      if (!q) return true

      return [
        item.vendor_name,
        item.vendor_gst,
        item.vendor_state,
        item.vendor_contact_name,
        item.vendor_contact_mobile,
        item.vendor_contact_alternate_mobile,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q))
    })
  }, [data?.items, search, statusFilter])

  const handleOpenCreate = () => {
    setEditingVendor(null)
    setFormOpen(true)
  }

  const handleOpenEdit = (vendor: VendorRecord) => {
    setEditingVendor(vendor)
    setFormOpen(true)
  }

  const handleOpenDetail = (vendor: VendorRecord) => {
    setDetailVendorId(vendor.id)
    setDetailOpen(true)
  }

  const handleToggleStatus = async (
    vendor: VendorRecord,
    nextStatus: 'Active' | 'Inactive',
  ) => {
    setUpdatingStatusId(vendor.id)
    try {
      const res = await statusMutation.mutateAsync({
        id: vendor.id,
        payload: { vendor_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update vendor status.'))
        return
      }
      toast.success(
        getApiMessage(res, `Vendor marked as ${nextStatus}.`),
      )
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(error, 'Failed to update vendor status.'),
      )
    } finally {
      setUpdatingStatusId(null)
    }
  }

  const totalCount = data?.total ?? filteredItems.length
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1

  const activeVendorCount = activeVendorsQuery.data?.total
  const inactiveVendorCount = inactiveVendorsQuery.data?.total
  const allVendorCount =
    allVendorsQuery.data?.total ??
    (activeVendorCount !== undefined && inactiveVendorCount !== undefined
      ? activeVendorCount + inactiveVendorCount
      : statusFilter === 'all' && !debouncedSearch
        ? data?.total
        : undefined)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Vendors"
        subtitle="Manage suppliers, GST details, state compliance, and active status."
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => refetch()}
              disabled={isFetching}
              aria-label="Refresh vendors"
              title="Refresh vendors"
              className="size-10 rounded-full bg-card"
            >
              <RefreshCw
                className={`size-4 ${isFetching ? 'animate-spin' : ''}`}
              />
            </Button>
            <Button
              type="button"
              onClick={handleOpenCreate}
              className="bg-brand-gradient h-10 gap-2 rounded-full px-5 text-white shadow-md shadow-primary/20 hover:opacity-95"
            >
              <Plus className="size-4" />
              Add Vendor
            </Button>
          </>
        }
      />

      {/* Compact Summary Strip */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          {
            key: 'all' as const,
            label: 'All Vendors',
            count: allVendorCount ?? '—',
            tint: 'bg-brand-soft text-primary',
          },
          {
            key: 'Active' as const,
            label: 'Active Suppliers',
            count: activeVendorCount ?? '—',
            tint: 'bg-status-approved-bg text-status-approved',
          },
          {
            key: 'Inactive' as const,
            label: 'Inactive Suppliers',
            count: inactiveVendorCount ?? '—',
            tint: 'bg-status-canceled-bg text-status-canceled',
          },
        ].map((item) => {
          const isSelected = statusFilter === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setStatusFilter(item.key)
                setPage(1)
              }}
              className={`bento-shadow flex items-center justify-between rounded-2xl border px-3 py-3 text-left transition-all hover:-translate-y-0.5 sm:px-4 sm:py-3.5 ${
                isSelected
                  ? 'border-primary/40 bg-card ring-2 ring-primary/15'
                  : 'border-border/80 bg-card'
              }`}
            >
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-1 text-xl font-bold text-foreground tabular-nums sm:text-2xl">
                  {item.count}
                </p>
              </div>
              <span
                className={`hidden size-9 items-center justify-center rounded-xl text-xs font-bold sm:flex ${item.tint}`}
              >
                <Building2 className="size-4" />
              </span>
            </button>
          )
        })}
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={search}
                onChange={(e) => {
                  const val = e.target.value
                  setSearch(val)
                  setPage(1)
                  if (!val.trim() && searchParams.has('q')) {
                    setSearchParams({}, { replace: true })
                  }
                }}
                placeholder="Filter by name, GST, mobile, or state..."
                className="rounded-full pl-9"
              />
            </div>

            <p className="text-xs font-medium text-muted-foreground">
              Showing{' '}
              <span className="font-semibold text-foreground">
                {statusFilter === 'all' ? 'all' : statusFilter.toLowerCase()}
              </span>{' '}
              vendors
            </p>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-primary" />
              Loading vendors...
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <p className="text-sm font-medium text-destructive">
                Failed to load vendors.
              </p>
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Try Again
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <Building2 className="size-6" />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  No vendors found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {search || statusFilter !== 'all'
                    ? 'Try adjusting your search or status filter.'
                    : 'Get started by adding your first vendor.'}
                </p>
              </div>
              {!search && statusFilter === 'all' ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleOpenCreate}
                  className="bg-brand-gradient gap-1.5 text-white"
                >
                  <Plus className="size-4" />
                  Add Vendor
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto rounded-2xl border border-border/50">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Vendor</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>State</TableHead>
                      <TableHead className="text-right">Discount (%)</TableHead>
                      <TableHead className="text-right">Due Days</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredItems.map((vendor, idx) => {
                      const initials = (vendor.vendor_name || 'V')
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((w) => w[0]?.toUpperCase() ?? '')
                        .join('')
                      return (
                      <TableRow
                        key={vendor.id}
                        style={{ animationDelay: `${Math.min(idx * 28, 320)}ms` }}
                        className="row-enter"
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-primary">
                              {initials || 'V'}
                            </span>
                            <div>
                              <div className="font-semibold text-foreground">
                                {vendor.vendor_name}
                              </div>
                              {vendor.vendor_gst ? (
                                <div className="text-xs text-muted-foreground">
                                  GST: {vendor.vendor_gst}
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-foreground">
                            {vendor.vendor_contact_name || '—'}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {vendor.vendor_contact_mobile}
                            {vendor.vendor_contact_alternate_mobile
                              ? ` · ${vendor.vendor_contact_alternate_mobile}`
                              : ''}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-foreground">
                          {vendor.vendor_state || '—'}
                        </TableCell>
                        <TableCell className="text-right text-sm tabular-nums text-foreground">
                          {vendor.vendor_discount !== null &&
                          vendor.vendor_discount !== undefined &&
                          String(vendor.vendor_discount).trim() !== ''
                            ? vendor.vendor_discount
                            : '—'}
                        </TableCell>
                        <TableCell className="text-right text-sm tabular-nums text-foreground">
                          {vendor.vendor_due_days !== null &&
                          vendor.vendor_due_days !== undefined &&
                          String(vendor.vendor_due_days).trim() !== ''
                            ? vendor.vendor_due_days
                            : '—'}
                        </TableCell>
                        <TableCell>
                          <VendorStatusToggle
                            status={vendor.vendor_status}
                            isPending={updatingStatusId === vendor.id}
                            onToggle={(nextStatus) =>
                              handleToggleStatus(vendor, nextStatus)
                            }
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenDetail(vendor)}
                              aria-label={`View ${vendor.vendor_name}`}
                              title="View details"
                            >
                              <Eye className="size-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEdit(vendor)}
                              aria-label={`Edit ${vendor.vendor_name}`}
                              title="Edit vendor"
                            >
                              <Pencil className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>

              <div className="mt-4 flex flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
                <p>
                  Showing{' '}
                  <span className="font-medium text-foreground">
                    {filteredItems.length}
                  </span>{' '}
                  of{' '}
                  <span className="font-medium text-foreground">
                    {totalCount}
                  </span>{' '}
                  vendors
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

      <VendorFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        vendor={editingVendor}
      />

      <VendorDetailDialog
        vendorId={detailVendorId}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onEdit={handleOpenEdit}
      />
    </div>
  )
}
