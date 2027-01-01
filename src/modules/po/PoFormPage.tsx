import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, Loader2, Save, Trash2 } from 'lucide-react'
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
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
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
import type { ProjectSubItem } from '@/types/project'
import type {
  CreatePoSubPayload,
  PoProductCatalogItem,
  PoRecord,
  PoStatus,
} from '@/types/po'
import {
  areAllOrderQuantitiesReceived,
  normalizePoStatus,
} from './api/poApi'
import {
  useActiveVendorsQuery,
  useCompanyStateQuery,
  useCreatePoMutation,
  useDeletePoSubMutation,
  usePoDetailQuery,
  usePoProductsQuery,
  useUpdatePoMutation,
} from './hooks/usePo'

interface SummaryProductState {
  product_id: number | string
  product_name: string
  quantity: number
  remarks?: string
}

interface PoFormLocationState {
  project_ref?: string
  project_ref_rev?: string
  summaryProducts?: SummaryProductState[]
}

interface SubRowForm {
  key: string
  id?: number | string
  po_sub_product_id: number | string
  product_name: string
  po_sub_qnty: number
  po_sub_isOrder: boolean
  po_sub_order_qnty: string
  po_sub_status: string
  saved_cgst: number
  saved_sgst: number
  saved_igst: number
  /** null = not overridden, use the product's default purchase price. */
  po_sub_purchase_rate: string | null
  po_sub_remarks: string
}

interface GstSplit {
  cgst: number
  sgst: number
  igst: number
}

function roundToTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function sanitizeNumberInput(value: string): string {
  return value.replace(/\D/g, '')
}

function computeGstSplit(
  taxRate: number,
  vendorState: string,
  companyState: string,
): GstSplit {
  const gst = Number.isFinite(taxRate) && taxRate > 0 ? taxRate : 0
  const vendor = vendorState.trim().toLowerCase()
  const company = companyState.trim().toLowerCase()

  if (vendor && company && vendor === company) {
    const half = roundToTwo(gst / 2)
    return { cgst: half, sgst: half, igst: 0 }
  }
  return { cgst: 0, sgst: 0, igst: gst }
}

function formatPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return Number.isInteger(value) ? String(value) : String(roundToTwo(value))
}

function formatAmount(value: number): string {
  return value.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function getRowPurchaseRate(
  row: SubRowForm,
  product?: PoProductCatalogItem,
): string {
  if (row.po_sub_purchase_rate !== null) return row.po_sub_purchase_rate
  const raw = product?.product_purchase_price
  if (raw === null || raw === undefined || String(raw).trim() === '') return ''
  const rate = Number(raw)
  return Number.isFinite(rate) ? String(rate) : ''
}

function getRowPurchaseAmount(
  row: SubRowForm,
  product?: PoProductCatalogItem,
): number {
  if (!row.po_sub_isOrder) return 0
  const rate = Number(getRowPurchaseRate(row, product))
  const qty = Number(row.po_sub_order_qnty)
  if (!Number.isFinite(rate) || rate <= 0) return 0
  if (!Number.isFinite(qty) || qty <= 0) return 0
  return roundToTwo(rate * qty)
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

function buildRowsFromSummary(items: SummaryProductState[]): SubRowForm[] {
  // Start unselected with empty quantity — the user explicitly picks
  // items and quantities instead of inheriting pre-filled old values.
  // Checking an item auto-fills its summary quantity (see onChange).
  return items.map((item, idx) => ({
    key: `summary-${item.product_id}-${idx}`,
    po_sub_product_id: item.product_id,
    product_name: item.product_name,
    po_sub_qnty: Number(item.quantity) || 0,
    po_sub_isOrder: false,
    po_sub_order_qnty: '0',
    po_sub_status: 'Pending',
    saved_cgst: 0,
    saved_sgst: 0,
    saved_igst: 0,
    po_sub_purchase_rate: null,
    po_sub_remarks: item.remarks ?? '',
  }))
}

function buildRowsFromRevSubs(subs: ProjectSubItem[] = []): SubRowForm[] {
  const grouped = new Map<
    string,
    { item: SummaryProductState; notes: string[]; seenNotes: Set<string> }
  >()
  for (const item of subs) {
    const rawName = String(item?.product_name ?? '').trim()
    const productName = rawName || '—'
    const productId = item?.quotation_sub_product_id ?? productName
    const key = String(productId)
    const qty =
      Number(
        item?.quotation_sub_quantity ??
          item?.project_sub_quantity ??
          item?.sub_quantity ??
          item?.quantity,
      ) || 0
    const note = String(item?.quotation_sub_notes ?? '').trim()
    const existing = grouped.get(key)
    if (existing) {
      existing.item.quantity += qty
      if (note && !existing.seenNotes.has(note.toLowerCase())) {
        existing.seenNotes.add(note.toLowerCase())
        existing.notes.push(note)
      }
    } else {
      const seenNotes = new Set<string>()
      const notes: string[] = []
      if (note) {
        seenNotes.add(note.toLowerCase())
        notes.push(note)
      }
      grouped.set(key, {
        item: {
          product_id: productId,
          product_name: productName,
          quantity: qty,
        },
        notes,
        seenNotes,
      })
    }
  }
  return buildRowsFromSummary(
    Array.from(grouped.values(), ({ item, notes }) => ({
      ...item,
      remarks: notes.join(', '),
    })),
  )
}

function buildRowsFromPo(po: PoRecord): SubRowForm[] {
  return (po.subs ?? []).map((sub, idx) => {
    const isOrder =
      sub.po_sub_isOrder === 1 ||
      sub.po_sub_isOrder === true ||
      String(sub.po_sub_isOrder) === '1'
    return {
      key: `sub-${sub.id ?? idx}`,
      id: sub.id,
      po_sub_product_id: sub.po_sub_product_id,
      product_name: sub.product_name || `Product #${sub.po_sub_product_id}`,
      po_sub_qnty: Number(sub.po_sub_qnty) || 0,
      po_sub_isOrder: isOrder,
      po_sub_order_qnty: String(sub.po_sub_order_qnty ?? 0),
      po_sub_status: sub.po_sub_status || 'Pending',
      saved_cgst: Number(sub.po_sub_cgst) || 0,
      saved_sgst: Number(sub.po_sub_sgst) || 0,
      saved_igst: Number(sub.po_sub_igst) || 0,
      po_sub_purchase_rate:
        sub.po_sub_purchase_rate !== undefined &&
        sub.po_sub_purchase_rate !== null &&
        String(sub.po_sub_purchase_rate).trim() !== ''
          ? String(sub.po_sub_purchase_rate)
          : null,
      po_sub_remarks: sub.po_sub_remarks ?? '',
    }
  })
}

interface PoFormInnerProps {
  isEdit: boolean
  poId?: string
  initialDate: string
  initialVendorId: string
  initialVendorState: string
  initialVendorDiscount: string
  initialVendorDueDays: string
  initialRemarks: string
  initialStatus: PoStatus
  projectRef: string
  projectRefRev: string
  canMarkReceived: boolean
  initialSubs: SubRowForm[]
}

function PoFormInner({
  isEdit,
  poId,
  initialDate,
  initialVendorId,
  initialVendorState,
  initialVendorDiscount,
  initialVendorDueDays,
  initialRemarks,
  initialStatus,
  projectRef,
  projectRefRev,
  canMarkReceived,
  initialSubs,
}: PoFormInnerProps) {
  const navigate = useNavigate()
  const [poDate, setPoDate] = useState(initialDate)
  const [vendorId, setVendorId] = useState(initialVendorId)
  const [vendorDiscount, setVendorDiscount] = useState(initialVendorDiscount)
  const [vendorDueDays, setVendorDueDays] = useState(initialVendorDueDays)
  const [remarks, setRemarks] = useState(initialRemarks)
  const [poStatus, setPoStatus] = useState<PoStatus>(initialStatus)
  const [subs, setSubs] = useState<SubRowForm[]>(initialSubs)
  const [deleteTarget, setDeleteTarget] = useState<SubRowForm | null>(null)

  const { data: vendors = [], isLoading: vendorsLoading } =
    useActiveVendorsQuery()
  const { data: products = [], isLoading: productsLoading } =
    usePoProductsQuery()
  const companyStateQuery = useCompanyStateQuery()
  const companyState = companyStateQuery.data ?? ''
  const createMutation = useCreatePoMutation()
  const updateMutation = useUpdatePoMutation()
  const deleteSubMutation = useDeletePoSubMutation()

  const vendorOptions = useMemo(
    () =>
      vendors.map((v) => ({
        value: String(v.id),
        label: v.vendor_state
          ? `${v.vendor_name} (${v.vendor_state})`
          : v.vendor_name,
      })),
    [vendors],
  )

  const productsById = useMemo(() => {
    const map = new Map<string, PoProductCatalogItem>()
    for (const product of products) {
      map.set(String(product.id), product)
    }
    return map
  }, [products])

  const selectedVendor = vendors.find((v) => String(v.id) === vendorId)
  const vendorState = selectedVendor?.vendor_state || initialVendorState

  const isCatalogLoading = productsLoading || companyStateQuery.isLoading
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const resolveRowGst = (row: SubRowForm): GstSplit => {
    const product = productsById.get(String(row.po_sub_product_id))
    if (!product) {
      return {
        cgst: row.saved_cgst,
        sgst: row.saved_sgst,
        igst: row.saved_igst,
      }
    }
    return computeGstSplit(
      Number(product.product_tax) || 0,
      vendorState,
      companyState,
    )
  }

  const buildSubPayload = (row: SubRowForm): CreatePoSubPayload => {
    const product = productsById.get(String(row.po_sub_product_id))
    const gst = resolveRowGst(row)
    return {
      po_sub_product_id: row.po_sub_product_id,
      po_sub_qnty: row.po_sub_qnty,
      po_sub_isOrder: row.po_sub_isOrder ? 1 : 0,
      po_sub_order_qnty: Number(row.po_sub_order_qnty) || 0,
      po_sub_cgst: gst.cgst,
      po_sub_sgst: gst.sgst,
      po_sub_igst: gst.igst,
      po_sub_purchase_rate: Number(getRowPurchaseRate(row, product)) || 0,
      po_sub_purchase_amount: getRowPurchaseAmount(row, product),
      po_sub_remarks: row.po_sub_remarks.trim(),
    }
  }

  const updateRow = (key: string, patch: Partial<SubRowForm>) => {
    setSubs((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    )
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
        toast.error(getApiMessage(res, 'Failed to delete PO item.'))
        return
      }
      toast.success(getApiMessage(res, 'PO item deleted successfully.'))
      setSubs((prev) => prev.filter((r) => r.key !== deleteTarget.key))
      setDeleteTarget(null)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to delete PO item.'))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    if (isCatalogLoading) {
      toast.error('Product details are still loading. Please try again.')
      return
    }

    if (!poDate.trim()) {
      toast.error('PO date is required.')
      document.getElementById('po_date')?.focus()
      return
    }
    if (!isValidISODate(poDate)) {
      toast.error('Enter a valid PO date.')
      document.getElementById('po_date')?.focus()
      return
    }
    if (isFutureDate(poDate)) {
      toast.error('PO date cannot be in the future.')
      document.getElementById('po_date')?.focus()
      return
    }
    if (!vendorId) {
      toast.error('Please select a vendor.')
      return
    }
    const trimmedDiscount = vendorDiscount.trim()
    if (
      trimmedDiscount !== '' &&
      (!isWholeNumberQty(trimmedDiscount) || Number(trimmedDiscount) > 100)
    ) {
      toast.error(
        'Discount percentage must be a whole number between 0 and 100.',
      )
      document.getElementById('po_vendor_discount')?.focus()
      return
    }
    const trimmedDueDays = vendorDueDays.trim()
    if (trimmedDueDays !== '' && !isWholeNumberQty(trimmedDueDays)) {
      toast.error('Due days must be a whole number.')
      document.getElementById('po_vendor_due_days')?.focus()
      return
    }
    if (isEdit && poStatus === 'Received' && !canMarkReceived) {
      toast.error(
        'All ordered quantities must be received before marking PO as Received.',
      )
      return
    }
    if (subs.length === 0) {
      toast.error('At least one product item is required.')
      return
    }
    if (!subs.some((row) => row.po_sub_isOrder)) {
      toast.error('Select at least one item to order.')
      return
    }

    for (const row of subs) {
      const orderQty = Number(row.po_sub_order_qnty)
      if (
        row.po_sub_isOrder &&
        (!Number.isFinite(orderQty) ||
          orderQty <= 0 ||
          !isWholeNumberQty(row.po_sub_order_qnty))
      ) {
        toast.error(
          `Enter a valid order quantity (whole number > 0) for ${row.product_name}.`,
        )
        return
      }
      const summaryQty = Number(row.po_sub_qnty)
      if (
        row.po_sub_isOrder &&
        Number.isFinite(summaryQty) &&
        summaryQty > 0 &&
        orderQty > summaryQty
      ) {
        toast.error(
          `Order quantity for ${row.product_name} cannot exceed summary quantity (${summaryQty}).`,
        )
        return
      }

      const product = productsById.get(String(row.po_sub_product_id))
      const rateValue = getRowPurchaseRate(row, product)
      if (row.po_sub_isOrder && rateValue.trim() !== '') {
        const rate = Number(rateValue)
        if (!Number.isFinite(rate) || rate < 0) {
          toast.error(`Enter a valid purchase rate for ${row.product_name}.`)
          return
        }
      }
    }

    const orderedSubs = subs.filter(
      (row) =>
        row.po_sub_isOrder &&
        String(row.po_sub_product_id ?? '').trim() !== '' &&
        Number(row.po_sub_order_qnty) > 0,
    )
    if (orderedSubs.length === 0) {
      toast.error('Select at least one item to order.')
      return
    }

    try {
      if (isEdit && poId) {
        const res = await updateMutation.mutateAsync({
          id: poId,
          payload: {
            po_date: poDate,
            po_vendor_id: vendorId,
            po_vendor_discount: trimmedDiscount || '0',
            po_vendor_due_days: trimmedDueDays || '0',
            po_remarks: remarks.trim(),
            po_status: poStatus,
            subs: orderedSubs.map((row) => ({
              ...(row.id !== undefined ? { id: row.id } : {}),
              ...buildSubPayload(row),
              po_sub_status: row.po_sub_status,
            })),
          },
        })
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to update PO.'))
          return
        }
        toast.success(getApiMessage(res, 'PO updated successfully.'))
        navigate(`/po/${poId}`)
      } else {
        const res = await createMutation.mutateAsync({
          po_date: poDate,
          project_ref: projectRef,
          project_ref_rev: projectRefRev,
          po_vendor_id: vendorId,
          po_vendor_discount: trimmedDiscount || '0',
          po_vendor_due_days: trimmedDueDays || '0',
          po_remarks: remarks.trim(),
          subs: orderedSubs.map((row) => buildSubPayload(row)),
        })
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to create PO.'))
          return
        }
        toast.success(getApiMessage(res, 'PO created successfully.'))
        navigate('/po')
      }
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(
          error,
          isEdit ? 'Failed to update PO.' : 'Failed to create PO.',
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
              Purchase Order Details
            </CardTitle>
            <CardDescription>
              {projectRef || projectRefRev
                ? `Project Ref: ${projectRef || '—'} · Rev: ${projectRefRev || '—'}`
                : 'Select vendor and enter purchase order information'}
            </CardDescription>
          </CardHeader>

          <CardContent
            className={`grid gap-4 sm:grid-cols-2 ${
              isEdit
                ? 'lg:grid-cols-[1fr_1.5fr_0.9fr_0.75fr_0.75fr]'
                : 'lg:grid-cols-[1fr_1.5fr_0.75fr_0.75fr]'
            }`}
          >
            <div className="space-y-1.5">
              <Label htmlFor="po_date">
                PO Date <span className="text-destructive">*</span>
              </Label>
              <Input
                id="po_date"
                type="date"
                value={poDate}
                max={getTodayISODate()}
                onChange={(e) => setPoDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>
                Vendor <span className="text-destructive">*</span>
              </Label>
              <SearchableSelect
                items={vendorOptions}
                value={vendorId}
                onValueChange={(val) => {
                  const nextVendorId = val ?? ''
                  setVendorId(nextVendorId)
                  const picked = vendors.find(
                    (v) => String(v.id) === nextVendorId,
                  )
                  if (picked) {
                    setVendorDiscount(
                      picked.vendor_discount !== null &&
                        picked.vendor_discount !== undefined
                        ? String(picked.vendor_discount)
                        : '0',
                    )
                    setVendorDueDays(
                      picked.vendor_due_days !== null &&
                        picked.vendor_due_days !== undefined
                        ? String(picked.vendor_due_days)
                        : '0',
                    )
                  } else {
                    setVendorDiscount('')
                    setVendorDueDays('')
                  }
                }}
                placeholder={
                  vendorsLoading ? 'Loading vendors...' : 'Select active vendor'
                }
                searchPlaceholder="Search vendor..."
                emptyText="No active vendors found"
                disabled={vendorsLoading}
              />
            </div>

            {isEdit ? (
              <div className="space-y-1.5">
                <Label>PO Status</Label>
                <Select
                  value={poStatus}
                  onValueChange={(val) =>
                    setPoStatus((val as PoStatus) ?? 'Pending')
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Received" disabled={!canMarkReceived}>
                      Received
                    </SelectItem>
                    <SelectItem value="Cancel">Cancel</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="po_vendor_discount">Discount (%)</Label>
              <Input
                id="po_vendor_discount"
                type="text"
                inputMode="numeric"
                value={vendorDiscount}
                onChange={(e) =>
                  setVendorDiscount(sanitizeNumberInput(e.target.value))
                }
                placeholder="0"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="po_vendor_due_days">Due Days</Label>
              <Input
                id="po_vendor_due_days"
                type="text"
                inputMode="numeric"
                value={vendorDueDays}
                onChange={(e) =>
                  setVendorDueDays(sanitizeNumberInput(e.target.value))
                }
                placeholder="0"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2 lg:col-span-full">
              <Label htmlFor="po_remarks">Remarks</Label>
              <Textarea
                id="po_remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Enter any purchase order remarks or delivery instructions"
                maxLength={500}
                rows={2}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle className="text-base font-semibold">
              Order Items ({subs.length})
            </CardTitle>
            <CardDescription>
              Check the items to order, enter the order quantity, and review
              GST and purchase details
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {subs.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">
                No product items available. Go to a project summary and click
                Create PO.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="w-16 text-center">Order</TableHead>
                      <TableHead>Product Name</TableHead>
                      <TableHead className="w-32 text-right">
                        Summary Qty
                      </TableHead>
                      <TableHead className="w-32 sm:w-40">Order Qty</TableHead>
                      <TableHead className="w-20 text-right">CGST %</TableHead>
                      <TableHead className="w-20 text-right">SGST %</TableHead>
                      <TableHead className="w-20 text-right">IGST %</TableHead>
                      <TableHead className="w-32">Purchase Rate</TableHead>
                      <TableHead className="w-32 text-right">
                        Purchase Amount
                      </TableHead>
                      <TableHead className="min-w-48">Remarks</TableHead>
                      {isEdit ? (
                        <>
                          <TableHead className="w-32">Sub Status</TableHead>
                          <TableHead className="w-20 text-right">
                            Remove
                          </TableHead>
                        </>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {subs.map((row) => {
                      const product = productsById.get(
                        String(row.po_sub_product_id),
                      )
                      const gst = resolveRowGst(row)
                      const purchaseRate = getRowPurchaseRate(row, product)
                      const purchaseAmount = getRowPurchaseAmount(row, product)

                      return (
                        <TableRow key={row.key}>
                          <TableCell className="text-center">
                            <div className="flex justify-center">
                              <Checkbox
                                checked={row.po_sub_isOrder}
                                onCheckedChange={(checked) =>
                                  updateRow(row.key, {
                                    po_sub_isOrder: Boolean(checked),
                                    po_sub_order_qnty: checked
                                      ? row.po_sub_order_qnty === '0'
                                        ? String(row.po_sub_qnty)
                                        : row.po_sub_order_qnty
                                      : '0',
                                  })
                                }
                                aria-label={`Order ${row.product_name}`}
                              />
                            </div>
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {row.product_name}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {row.po_sub_qnty}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              min={0}
                              step="1"
                              value={row.po_sub_order_qnty}
                              onChange={(e) =>
                                updateRow(row.key, {
                                  po_sub_order_qnty: e.target.value,
                                })
                              }
                              disabled={!row.po_sub_isOrder}
                              className="h-9 w-24 tabular-nums sm:w-32"
                            />
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {formatPercent(gst.cgst)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {formatPercent(gst.sgst)}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {formatPercent(gst.igst)}
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step="any"
                              value={purchaseRate}
                              onChange={(e) =>
                                updateRow(row.key, {
                                  po_sub_purchase_rate: e.target.value,
                                })
                              }
                              placeholder="0"
                              className="h-9 w-24 tabular-nums sm:w-28"
                              aria-label={`Purchase rate for ${row.product_name}`}
                            />
                          </TableCell>
                          <TableCell className="text-right font-medium tabular-nums text-foreground">
                            {formatAmount(purchaseAmount)}
                          </TableCell>
                          <TableCell>
                            <Textarea
                              value={row.po_sub_remarks}
                              onChange={(e) =>
                                updateRow(row.key, {
                                  po_sub_remarks: e.target.value,
                                })
                              }
                              placeholder="Remarks"
                              maxLength={255}
                              rows={2}
                              className="min-h-12 w-48 min-w-48 resize-y text-sm sm:w-56"
                              aria-label={`Remarks for ${row.product_name}`}
                            />
                          </TableCell>
                          {isEdit ? (
                            <>
                              <TableCell className="text-xs text-muted-foreground">
                                {row.po_sub_status || 'Pending'}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setDeleteTarget(row)}
                                  className="text-destructive hover:text-destructive"
                                  aria-label={`Delete ${row.product_name}`}
                                >
                                  <Trash2 className="size-4" />
                                </Button>
                              </TableCell>
                            </>
                          ) : null}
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
                onClick={() => navigate(isEdit && poId ? `/po/${poId}` : -1 as never)}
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
                    {isEdit ? 'Updating PO...' : 'Creating PO...'}
                  </>
                ) : (
                  <>
                    <Save className="size-4" />
                    {isEdit ? 'Save Changes' : 'Create PO'}
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove PO Item"
        description={`Are you sure you want to remove "${deleteTarget?.product_name}" from this purchase order?`}
        confirmLabel="Remove"
        isLoading={deleteSubMutation.isPending}
        onConfirm={handleConfirmDeleteSub}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}

export function PoFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const revId = searchParams.get('revId') ?? undefined

  const state = (location.state as PoFormLocationState | null) ?? null
  const poQuery = usePoDetailQuery(isEdit ? id : null)
  const revQuery = useProjectSummaryQuery(
    !isEdit && !state?.summaryProducts && revId ? revId : undefined,
  )

  const isLoading =
    (isEdit && poQuery.isLoading) || (!isEdit && !state?.summaryProducts && revQuery.isLoading)

  const po = poQuery.data
  const projectRef =
    (isEdit ? po?.project_ref : state?.project_ref ?? revQuery.data?.quotation_ref) ??
    ''
  const projectRefRev =
    (isEdit
      ? po?.project_ref_rev
      : state?.project_ref_rev ?? revQuery.data?.quotation_ref_rev) ?? ''

  const initialSubs = useMemo(() => {
    if (isEdit) {
      return po ? buildRowsFromPo(po) : []
    }
    if (state?.summaryProducts) {
      return buildRowsFromSummary(state.summaryProducts)
    }
    if (revQuery.data?.subs) {
      return buildRowsFromRevSubs(revQuery.data.subs)
    }
    return []
  }, [isEdit, po, state?.summaryProducts, revQuery.data?.subs])

  // Create: key by the navigation entry itself (location.key is unique
  // per history entry) so every entry into Create PO starts fresh and
  // never reuses values from a previous create/edit session.
  const formKey = isEdit
    ? `edit-${po?.id ?? 'loading'}-${po?.subs?.length ?? 0}`
    : `create-${location.key}`

  return (
    <div className="space-y-5">
      <PageHeader
        title={isEdit ? `Edit PO ${po?.po_ref || `#${id}`}` : 'Create PO'}
        subtitle={
          isEdit
            ? 'Update purchase order details, status, and ordered quantities.'
            : 'Create a purchase order from the project product summary.'
        }
        actions={
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate(isEdit && id ? `/po/${id}` : '/po')}
            className="gap-2"
          >
            <ArrowLeft className="size-4" />
            {isEdit ? 'Back to PO' : 'Back to PO List'}
          </Button>
        }
      />

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading purchase order...
          </CardContent>
        </Card>
      ) : isEdit && !po ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            Purchase order could not be loaded.
          </CardContent>
        </Card>
      ) : (
        <PoFormInner
          key={formKey}
          isEdit={isEdit}
          poId={id}
          initialDate={isEdit ? po?.po_date || getTodayIso() : getTodayIso()}
          initialVendorId={
            isEdit
              ? String(po?.po_vendor_id ?? po?.vendor_id ?? '')
              : ''
          }
          initialVendorState={isEdit ? po?.vendor_state ?? '' : ''}
          initialVendorDiscount={
            isEdit &&
            po?.po_vendor_discount !== null &&
            po?.po_vendor_discount !== undefined
              ? String(po.po_vendor_discount)
              : ''
          }
          initialVendorDueDays={
            isEdit &&
            po?.po_vendor_due_days !== null &&
            po?.po_vendor_due_days !== undefined
              ? String(po.po_vendor_due_days)
              : ''
          }
          initialRemarks={isEdit ? po?.po_remarks ?? '' : ''}
          initialStatus={
            isEdit
              ? normalizePoStatus(po?.po_status ?? po?.status)
              : 'Pending'
          }
          projectRef={projectRef}
          projectRefRev={projectRefRev}
          canMarkReceived={
            isEdit ? areAllOrderQuantitiesReceived(po?.subs ?? []) : false
          }
          initialSubs={initialSubs}
        />
      )}
    </div>
  )
}
