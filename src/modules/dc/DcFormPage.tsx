import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, Loader2, Plus, Save, Trash2 } from 'lucide-react'
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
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
import { Textarea } from '@/components/ui/textarea'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { getTodayISODate, isFutureDate, isValidISODate, isWholeNumberQty } from '@/lib/validation'
import { useProjectSummaryQuery } from '@/modules/projects'
import type { DcRecord, DcStatus } from '@/types/dc'
import { normalizeDcStatus } from './api/dcApi'
import {
  useCreateDcMutation,
  useDcDetailQuery,
  useDcStockItemsQuery,
  useDeleteDcSubMutation,
  useFieldTeamQuery,
  useUpdateDcMutation,
} from './hooks/useDc'

interface DcFormLocationState {
  project_ref?: string
  project_ref_rev?: string
}

interface DcSubRowForm {
  key: string
  id?: number | string
  dc_sub_product_id: string
  dc_sub_qnty: string
  dc_sub_status: string
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function createEmptyRow(index: number): DcSubRowForm {
  return {
    key: `new-${Date.now()}-${index}`,
    dc_sub_product_id: '',
    dc_sub_qnty: '1',
    dc_sub_status: 'Pending',
  }
}

function buildRowsFromDc(dc: DcRecord): DcSubRowForm[] {
  return (dc.subs ?? []).map((sub, idx) => ({
    key: `sub-${sub.id ?? idx}`,
    id: sub.id,
    dc_sub_product_id: String(sub.dc_sub_product_id ?? ''),
    dc_sub_qnty: String(sub.dc_sub_qnty ?? ''),
    dc_sub_status: sub.dc_sub_status || 'Pending',
  }))
}

interface DcFormInnerProps {
  isEdit: boolean
  dcId?: string
  initialDate: string
  initialSalesId: string
  initialRemarks: string
  initialStatus: DcStatus
  projectRef: string
  projectRefRev: string
  initialSubs: DcSubRowForm[]
}

function DcFormInner({
  isEdit,
  dcId,
  initialDate,
  initialSalesId,
  initialRemarks,
  initialStatus,
  projectRef,
  projectRefRev,
  initialSubs,
}: DcFormInnerProps) {
  const navigate = useNavigate()
  const [dcDate, setDcDate] = useState(initialDate)
  const [salesId, setSalesId] = useState(initialSalesId)
  const [remarks, setRemarks] = useState(initialRemarks)
  const [dcStatus, setDcStatus] = useState<DcStatus>(initialStatus)
  const [subs, setSubs] = useState<DcSubRowForm[]>(initialSubs)
  const [deleteTarget, setDeleteTarget] = useState<DcSubRowForm | null>(null)

  const { data: fieldTeam = [], isLoading: teamLoading } = useFieldTeamQuery()
  const { data: stockItems = [], isLoading: stockLoading } =
    useDcStockItemsQuery()

  const createMutation = useCreateDcMutation()
  const updateMutation = useUpdateDcMutation()
  const deleteSubMutation = useDeleteDcSubMutation()

  const teamOptions = useMemo(
    () =>
      fieldTeam.map((member) => ({
        value: String(member.id),
        label: member.mobile
          ? `${member.name} (${member.mobile})`
          : member.name,
      })),
    [fieldTeam],
  )

  const stockMap = useMemo(() => {
    const map = new Map<string, { name: string; balance: number }>()
    for (const item of stockItems) {
      map.set(String(item.product_id), {
        name: item.product_name,
        balance: Number(item.balance) || 0,
      })
    }
    return map
  }, [stockItems])

  const stockOptions = useMemo(() => {
    const seen = new Set<string>()
    const options: { value: string; label: string }[] = []
    for (const item of stockItems) {
      const value = String(item.product_id)
      if (seen.has(value)) continue
      seen.add(value)
      options.push({
        value,
        label: `${item.product_name} (Bal: ${item.balance})`,
      })
    }
    return options
  }, [stockItems])

  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const updateRow = (key: string, patch: Partial<DcSubRowForm>) => {
    setSubs((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
  }

  const handleAddRow = () => {
    setSubs((prev) => [...prev, createEmptyRow(prev.length)])
  }

  const handleConfirmDeleteSub = async () => {
    if (!deleteTarget) return
    if (deleteTarget.id === undefined) {
      setSubs((prev) => prev.filter((r) => r.key !== deleteTarget.key))
      setDeleteTarget(null)
      return
    }
    try {
      const res = await deleteSubMutation.mutateAsync(deleteTarget.id)
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to delete DC item.'))
        return
      }
      toast.success(getApiMessage(res, 'DC item deleted successfully.'))
      setSubs((prev) => prev.filter((r) => r.key !== deleteTarget.key))
      setDeleteTarget(null)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to delete DC item.'))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    if (!dcDate.trim()) {
      toast.error('DC date is required.')
      document.getElementById('dc_date')?.focus()
      return
    }
    if (!isValidISODate(dcDate)) {
      toast.error('Enter a valid DC date.')
      document.getElementById('dc_date')?.focus()
      return
    }
    if (isFutureDate(dcDate)) {
      toast.error('DC date cannot be in the future.')
      document.getElementById('dc_date')?.focus()
      return
    }
    if (!salesId) {
      toast.error('Please select a field team member.')
      return
    }
    if (subs.length === 0) {
      toast.error('At least one stock item is required.')
      return
    }

    const seenProductIds = new Set<string>()
    for (const row of subs) {
      if (!row.dc_sub_product_id) {
        toast.error('Please select a product for every row.')
        return
      }
      const stock = stockMap.get(row.dc_sub_product_id)
      if (seenProductIds.has(row.dc_sub_product_id)) {
        toast.error(
          `Duplicate product "${stock?.name ?? row.dc_sub_product_id}". Please update the quantity on the existing row instead.`,
        )
        return
      }
      seenProductIds.add(row.dc_sub_product_id)

      const qty = Number(row.dc_sub_qnty)
      if (!Number.isFinite(qty) || qty <= 0 || !isWholeNumberQty(row.dc_sub_qnty)) {
        toast.error(
          `Enter a valid quantity (whole number > 0) for ${stock?.name ?? 'selected product'}.`,
        )
        return
      }
      if (stock && qty > stock.balance) {
        toast.error(
          `Quantity for ${stock.name} cannot exceed available balance (${stock.balance}).`,
        )
        return
      }
    }

    try {
      if (isEdit && dcId) {
        const res = await updateMutation.mutateAsync({
          id: dcId,
          payload: {
            dc_date: dcDate,
            dc_sales_id: salesId,
            dc_remarks: remarks.trim(),
            dc_status: dcStatus,
            subs: subs.map((row) => ({
              ...(row.id !== undefined ? { id: row.id } : {}),
              dc_sub_product_id: row.dc_sub_product_id,
              dc_sub_qnty: Number(row.dc_sub_qnty),
              dc_sub_status: row.dc_sub_status,
            })),
          },
        })
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to update DC.'))
          return
        }
        toast.success(getApiMessage(res, 'DC updated successfully.'))
        navigate(`/dc/${dcId}`)
      } else {
        const res = await createMutation.mutateAsync({
          dc_date: dcDate,
          project_ref: projectRef,
          project_ref_rev: projectRefRev,
          dc_sales_id: salesId,
          dc_remarks: remarks.trim(),
          subs: subs.map((row) => ({
            dc_sub_product_id: row.dc_sub_product_id,
            dc_sub_qnty: Number(row.dc_sub_qnty),
          })),
        })
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to create DC.'))
          return
        }
        toast.success(getApiMessage(res, 'DC created successfully.'))
        navigate('/dc')
      }
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(
          error,
          isEdit ? 'Failed to update DC.' : 'Failed to create DC.',
        ),
      )
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-5">
        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">
              Delivery Challan Details
            </CardTitle>
            <CardDescription>
              {projectRef
                ? `Project Ref: ${projectRef}`
                : 'Select field team member and enter delivery challan details'}
            </CardDescription>
          </CardHeader>

          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="dc_date">
                DC Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="dc_date"
                type="date"
                value={dcDate}
                max={getTodayISODate()}
                onChange={(e) => setDcDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                Field Team <span className="text-destructive">*</span>
              </Label>
              <SearchableSelect
                items={teamOptions}
                value={salesId}
                onValueChange={(val) => setSalesId(val ?? '')}
                placeholder={
                  teamLoading ? 'Loading team...' : 'Select field team member'
                }
                searchPlaceholder="Search field team..."
                emptyText="No field team members found"
                disabled={teamLoading}
              />
            </div>

            {isEdit ? (
              <div className="space-y-1.5">
                <Label>DC Status</Label>
                <Select
                  value={dcStatus}
                  onValueChange={(val) =>
                    setDcStatus((val as DcStatus) ?? 'Pending')
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Accept">Accept</SelectItem>
                    <SelectItem value="Cancel">Cancel</SelectItem>
                    <SelectItem value="Complete">Complete</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="dc_remarks">Remarks</Label>
              <Textarea
                id="dc_remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter delivery challan remarks or dispatch notes"
                maxLength={500}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">
              Stock Items ({subs.length})
            </CardTitle>
            <CardDescription>
              Select items from stock and enter dispatch quantity (cannot exceed
              balance)
            </CardDescription>
            <CardAction>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddRow}
                disabled={
                  stockItems.length > 0 && subs.length >= stockItems.length
                }
                className="gap-1.5"
              >
                <Plus className="size-4" />
                Add Item
              </Button>
            </CardAction>
          </CardHeader>

          <CardContent className="space-y-4">
            {subs.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No items added. Click &ldquo;Add Item&rdquo; to select stock
                items.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead>Product</TableHead>
                      <TableHead className="w-28 text-right">Balance</TableHead>
                      <TableHead className="w-28 sm:w-36">Quantity</TableHead>
                      {isEdit ? (
                        <TableHead className="w-28">Sub Status</TableHead>
                      ) : null}
                      <TableHead className="w-20 text-right">Remove</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subs.map((row) => {
                      const stock = stockMap.get(row.dc_sub_product_id)
                      const balance = stock?.balance
                      const qtyNum = Number(row.dc_sub_qnty)
                      const exceeds =
                        balance !== undefined &&
                        Number.isFinite(qtyNum) &&
                        qtyNum > balance

                      const selectedElsewhere = new Set(
                        subs
                          .filter(
                            (other) =>
                              other.key !== row.key && other.dc_sub_product_id,
                          )
                          .map((other) => other.dc_sub_product_id),
                      )
                      const rowStockOptions = stockOptions.filter(
                        (opt) =>
                          opt.value === row.dc_sub_product_id ||
                          !selectedElsewhere.has(opt.value),
                      )

                      return (
                        <TableRow key={row.key}>
                          <TableCell className="min-w-[170px] sm:min-w-[240px]">
                            <SearchableSelect
                              items={rowStockOptions}
                              value={row.dc_sub_product_id}
                              onValueChange={(val) =>
                                updateRow(row.key, {
                                  dc_sub_product_id: val ?? '',
                                })
                              }
                              placeholder={
                                stockLoading
                                  ? 'Loading stock...'
                                  : 'Select stock item'
                              }
                              searchPlaceholder="Search product..."
                              emptyText="No stock items found"
                              disabled={stockLoading}
                            />
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums text-muted-foreground">
                            {balance !== undefined ? balance : '—'}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              min={1}
                              max={balance}
                              step="1"
                              value={row.dc_sub_qnty}
                              onChange={(e) =>
                                updateRow(row.key, {
                                  dc_sub_qnty: e.target.value,
                                })
                              }
                              className={`h-9 w-24 tabular-nums sm:w-28 ${
                                exceeds ? 'border-destructive' : ''
                              }`}
                            />
                            {exceeds ? (
                              <p className="mt-1 text-[11px] text-destructive">
                                Max: {balance}
                              </p>
                            ) : null}
                          </TableCell>
                          {isEdit ? (
                            <TableCell className="text-xs text-muted-foreground">
                              {row.dc_sub_status || 'Pending'}
                            </TableCell>
                          ) : null}
                          <TableCell className="text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeleteTarget(row)}
                              className="text-destructive hover:text-destructive"
                              aria-label="Remove item"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:items-center sm:justify-end [&_button]:w-full sm:[&_button]:w-auto">
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  navigate(isEdit && dcId ? `/dc/${dcId}` : '/dc')
                }
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || subs.length === 0}
                className="bg-brand-gradient gap-2 text-white hover:opacity-95"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isEdit ? 'Updating DC...' : 'Creating DC...'}
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    {isEdit ? 'Save Changes' : 'Create DC'}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove DC Item"
        description="Are you sure you want to remove this item from the delivery challan?"
        confirmLabel="Remove"
        isLoading={deleteSubMutation.isPending}
        onConfirm={handleConfirmDeleteSub}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}

export function DcFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const revId = searchParams.get('revId') ?? undefined

  const state = (location.state as DcFormLocationState | null) ?? null
  const dcQuery = useDcDetailQuery(isEdit ? id : null)
  const revQuery = useProjectSummaryQuery(
    !isEdit && !state?.project_ref && revId ? revId : undefined,
  )

  const isLoading =
    (isEdit && dcQuery.isLoading) ||
    (!isEdit && !state?.project_ref && revQuery.isLoading)

  const dc = dcQuery.data
  const projectRef =
    (isEdit
      ? dc?.project_ref
      : state?.project_ref ?? revQuery.data?.quotation_ref) ?? ''
  const projectRefRev =
    (isEdit
      ? dc?.project_ref_rev
      : state?.project_ref_rev ?? revQuery.data?.quotation_ref_rev) ?? ''

  const initialSubs = useMemo(() => {
    if (isEdit) {
      return dc ? buildRowsFromDc(dc) : []
    }
    return [createEmptyRow(0)]
  }, [isEdit, dc])

  const formKey = isEdit
    ? `edit-${dc?.id ?? 'loading'}-${dc?.subs?.length ?? 0}`
    : `create-${revId ?? 'state'}`

  return (
    <div className="space-y-5">
      <PageHeader
        title={isEdit ? `Edit DC ${dc?.dc_ref || `#${id}`}` : 'Create DC'}
        subtitle={
          isEdit
            ? 'Update delivery challan details, status, and dispatched items.'
            : 'Create a delivery challan from stock items.'
        }
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEdit && id ? `/dc/${id}` : '/dc')}
            className="gap-2"
          >
            <ArrowLeft className="size-4" />
            {isEdit ? 'Back to DC' : 'Back to DC List'}
          </Button>
        }
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading delivery challan...
          </CardContent>
        </Card>
      ) : isEdit && !dc ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            Delivery challan could not be loaded.
          </CardContent>
        </Card>
      ) : (
        <DcFormInner
          key={formKey}
          isEdit={isEdit}
          dcId={id}
          initialDate={isEdit ? dc?.dc_date || getTodayIso() : getTodayIso()}
          initialSalesId={isEdit ? String(dc?.dc_sales_id ?? '') : ''}
          initialRemarks={isEdit ? dc?.dc_remarks ?? '' : ''}
          initialStatus={
            isEdit
              ? normalizeDcStatus(dc?.dc_status ?? dc?.status)
              : 'Pending'
          }
          projectRef={projectRef}
          projectRefRev={projectRefRev}
          initialSubs={initialSubs}
        />
      )}
    </div>
  )
}
