import { Fragment, useMemo, useState, type FormEvent } from 'react'
import { Loader2, PackageCheck, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { formatSlipAmount } from '@/lib/purchase-slip-pdf'
import { cn } from '@/lib/utils'
import { getTodayISODate, isValidISODate, isWholeNumberQty } from '@/lib/validation'
import type { BillPaymentStatus, PoBillRecord, PoSubRecord } from '@/types/po'
import { normalizeBillPaymentStatus } from '../api/poApi'
import {
  useDeleteBillMutation,
  usePoDetailQuery,
  useUpdateBillStatusMutation,
  useUpdatePoReceivedMutation,
} from '../hooks/usePo'
import { BillEditDialog } from './BillEditDialog'

interface ReceiveRow {
  id: number | string
  product_name: string
  order_qnty: number
  po_sub_isReceived: boolean
  po_sub_received_qnty: string
  p_po_bill_no: string
  p_po_bill_date: string
  p_po_bill_amount: string
}

interface PoReceiveDialogProps {
  poId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function getPaymentStatusSelectClass(status: BillPaymentStatus): string {
  if (status === 'Paid') {
    return 'border-status-approved/30 bg-status-approved-bg text-status-approved'
  }
  if (status === 'Cancel') {
    return 'border-status-canceled/30 bg-status-canceled-bg text-status-canceled'
  }
  return 'border-status-pending/30 bg-status-pending-bg text-status-pending'
}

function buildReceiveRows(subs: PoSubRecord[] = []): ReceiveRow[] {
  return subs
    .filter((sub) => {
      if (sub.id === undefined) return false
      const isOrdered =
        sub.po_sub_isOrder === 1 ||
        sub.po_sub_isOrder === true ||
        String(sub.po_sub_isOrder) === '1'
      return isOrdered && (Number(sub.po_sub_order_qnty) || 0) > 0
    })
    .map((sub) => {
      const isReceived =
        sub.po_sub_isReceived === 1 ||
        sub.po_sub_isReceived === true ||
        String(sub.po_sub_isReceived) === '1'
      const orderQty = Number(sub.po_sub_order_qnty) || 0
      const receivedQty =
        sub.po_sub_received_qnty !== undefined &&
        sub.po_sub_received_qnty !== null
          ? String(sub.po_sub_received_qnty)
          : isReceived
            ? String(orderQty)
            : '0'

      return {
        id: sub.id!,
        product_name: sub.product_name || `Product #${sub.po_sub_product_id}`,
        order_qnty: orderQty,
        po_sub_isReceived: isReceived,
        po_sub_received_qnty: receivedQty,
        p_po_bill_no: '',
        p_po_bill_date: '',
        p_po_bill_amount: '',
      }
    })
}

function PoReceiveForm({
  poId,
  initialRows,
  billsBySubId,
  onClose,
}: {
  poId: string | number
  initialRows: ReceiveRow[]
  billsBySubId: Map<string, PoBillRecord[]>
  onClose: () => void
}) {
  const [rows, setRows] = useState<ReceiveRow[]>(initialRows)
  const [editingBill, setEditingBill] = useState<PoBillRecord | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PoBillRecord | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  const receiveMutation = useUpdatePoReceivedMutation()
  const statusMutation = useUpdateBillStatusMutation()
  const deleteMutation = useDeleteBillMutation()

  const updateRow = (id: number | string, patch: Partial<ReceiveRow>) => {
    setRows((prev) =>
      prev.map((row) =>
        String(row.id) === String(id) ? { ...row, ...patch } : row,
      ),
    )
  }

  const handleBillStatusChange = async (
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

  const handleConfirmDeleteBill = async () => {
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (receiveMutation.isPending) return

    for (const row of rows) {
      const qty = Number(row.po_sub_received_qnty)
      if (
        !Number.isFinite(qty) ||
        qty < 0 ||
        !isWholeNumberQty(row.po_sub_received_qnty)
      ) {
        toast.error(
          `Enter a valid received quantity (whole number) for ${row.product_name}.`,
        )
        return
      }
      if (row.po_sub_isReceived && qty <= 0) {
        toast.error(
          `Enter a received quantity greater than 0 for ${row.product_name}, or uncheck it.`,
        )
        return
      }
      if (qty > row.order_qnty) {
        toast.error(
          `Received quantity for ${row.product_name} cannot exceed order quantity (${row.order_qnty}).`,
        )
        return
      }

      if (row.po_sub_isReceived) {
        const existingBills = billsBySubId.get(String(row.id)) ?? []
        const billNo = row.p_po_bill_no.trim()
        const billDate = row.p_po_bill_date.trim()
        const billAmt = row.p_po_bill_amount.trim()
        const hasAnyBillField = Boolean(billNo || billDate || billAmt)
        const requiresBill = existingBills.length === 0 || hasAnyBillField

        if (requiresBill) {
          if (!billNo) {
            toast.error(`Bill number is required for ${row.product_name}.`)
            return
          }
          if (!billDate || !isValidISODate(billDate)) {
            toast.error(`Enter a valid bill date for ${row.product_name}.`)
            return
          }
          const parsedAmt = Number(billAmt)
          if (!billAmt || !Number.isFinite(parsedAmt) || parsedAmt <= 0) {
            toast.error(
              `Enter a valid bill amount greater than 0 for ${row.product_name}.`,
            )
            return
          }
        }
      }
    }

    try {
      const res = await receiveMutation.mutateAsync({
        id: poId,
        payload: {
          subs: rows.map((row) => {
            const billNo = row.p_po_bill_no.trim()
            const billDate = row.p_po_bill_date.trim()
            const billAmt = row.p_po_bill_amount.trim()
            const includeBill =
              row.po_sub_isReceived && Boolean(billNo && billDate && billAmt)
            return {
              id: row.id,
              po_sub_isReceived: row.po_sub_isReceived ? 1 : 0,
              po_sub_received_qnty: Number(row.po_sub_received_qnty) || 0,
              ...(includeBill
                ? {
                    p_po_bill_no: billNo,
                    p_po_bill_date: billDate,
                    p_po_bill_amount: Number(billAmt),
                  }
                : {}),
            }
          }),
        },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update received items.'))
        return
      }
      toast.success(
        getApiMessage(res, 'Received quantities updated successfully.'),
      )
      onClose()
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(error, 'Failed to update received items.'),
      )
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {rows.length === 0 ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            No order items found for this PO.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="w-20 text-center">Received</TableHead>
                  <TableHead>Product Name</TableHead>
                  <TableHead className="w-28 text-right">Order Qty</TableHead>
                  <TableHead className="w-36">Received Qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const existingBills = billsBySubId.get(String(row.id)) ?? []
                  const billRequired = existingBills.length === 0
                  return (
                    <Fragment key={row.id}>
                      <TableRow>
                        <TableCell className="text-center">
                          <div className="flex justify-center">
                            <Checkbox
                              checked={row.po_sub_isReceived}
                              onCheckedChange={(checked) =>
                                updateRow(row.id, {
                                  po_sub_isReceived: Boolean(checked),
                                  po_sub_received_qnty: checked
                                    ? row.po_sub_received_qnty === '0'
                                      ? String(row.order_qnty)
                                      : row.po_sub_received_qnty
                                    : '0',
                                  p_po_bill_date:
                                    checked &&
                                    !row.p_po_bill_date &&
                                    existingBills.length === 0
                                      ? getTodayISODate()
                                      : row.p_po_bill_date,
                                })
                              }
                              aria-label={`Mark ${row.product_name} as received`}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="font-medium text-foreground">
                          {row.product_name}
                        </TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">
                          {row.order_qnty}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min={0}
                            step="1"
                            value={row.po_sub_received_qnty}
                            onChange={(e) =>
                              updateRow(row.id, {
                                po_sub_received_qnty: e.target.value,
                              })
                            }
                            disabled={!row.po_sub_isReceived}
                            className="h-8 w-28 tabular-nums"
                          />
                        </TableCell>
                      </TableRow>

                      {row.po_sub_isReceived ? (
                        <TableRow className="bg-muted/20 hover:bg-muted/20">
                          <TableCell colSpan={4} className="px-4 py-3">
                            <div className="space-y-3">
                              <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`bill_no_${row.id}`}
                                    className="text-xs"
                                  >
                                    Bill No{' '}
                                    {billRequired ? (
                                      <span className="text-destructive">*</span>
                                    ) : null}
                                  </Label>
                                  <Input
                                    id={`bill_no_${row.id}`}
                                    value={row.p_po_bill_no}
                                    onChange={(e) =>
                                      updateRow(row.id, {
                                        p_po_bill_no: e.target.value,
                                      })
                                    }
                                    placeholder={
                                      billRequired
                                        ? 'Enter bill no'
                                        : 'Add new bill no (optional)'
                                    }
                                    maxLength={100}
                                    className="h-8 text-xs"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`bill_date_${row.id}`}
                                    className="text-xs"
                                  >
                                    Bill Date{' '}
                                    {billRequired ? (
                                      <span className="text-destructive">*</span>
                                    ) : null}
                                  </Label>
                                  <Input
                                    id={`bill_date_${row.id}`}
                                    type="date"
                                    value={row.p_po_bill_date}
                                    max={getTodayISODate()}
                                    onChange={(e) =>
                                      updateRow(row.id, {
                                        p_po_bill_date: e.target.value,
                                      })
                                    }
                                    className="h-8 text-xs"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label
                                    htmlFor={`bill_amount_${row.id}`}
                                    className="text-xs"
                                  >
                                    Bill Amount (₹){' '}
                                    {billRequired ? (
                                      <span className="text-destructive">*</span>
                                    ) : null}
                                  </Label>
                                  <Input
                                    id={`bill_amount_${row.id}`}
                                    type="number"
                                    inputMode="decimal"
                                    min={0}
                                    step="0.01"
                                    value={row.p_po_bill_amount}
                                    onChange={(e) =>
                                      updateRow(row.id, {
                                        p_po_bill_amount: e.target.value,
                                      })
                                    }
                                    placeholder="0.00"
                                    className="h-8 text-xs tabular-nums"
                                  />
                                </div>
                              </div>

                              {existingBills.length > 0 ? (
                                <div className="overflow-x-auto rounded-md border border-border bg-card">
                                  <Table>
                                    <TableHeader>
                                      <TableRow className="bg-muted/40 hover:bg-muted/40">
                                        <TableHead className="text-xs">
                                          Bill No
                                        </TableHead>
                                        <TableHead className="text-xs">
                                          Bill Date
                                        </TableHead>
                                        <TableHead className="text-right text-xs">
                                          Amount
                                        </TableHead>
                                        <TableHead className="text-xs">
                                          Payment Status
                                        </TableHead>
                                        <TableHead className="text-right text-xs">
                                          Actions
                                        </TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {existingBills.map((bill) => {
                                        const billStatus =
                                          normalizeBillPaymentStatus(
                                            bill.p_po_bill_payment_status,
                                          )
                                        return (
                                          <TableRow key={bill.id}>
                                            <TableCell className="text-xs font-semibold text-foreground">
                                              {bill.p_po_bill_no || '—'}
                                            </TableCell>
                                            <TableCell className="text-xs tabular-nums text-muted-foreground">
                                              {formatDateDDMMYYYY(
                                                bill.p_po_bill_date,
                                              )}
                                            </TableCell>
                                            <TableCell className="text-right text-xs font-semibold tabular-nums text-foreground">
                                              ₹
                                              {formatSlipAmount(
                                                Number(bill.p_po_bill_amount) ||
                                                  0,
                                              )}
                                            </TableCell>
                                            <TableCell>
                                              <Select
                                                value={billStatus}
                                                onValueChange={(val) =>
                                                  handleBillStatusChange(
                                                    bill.id,
                                                    normalizeBillPaymentStatus(
                                                      val,
                                                    ),
                                                  )
                                                }
                                                disabled={
                                                  updatingStatusId === bill.id
                                                }
                                              >
                                                <SelectTrigger
                                                  className={cn(
                                                    'h-7 w-[108px] rounded-full text-xs font-semibold',
                                                    getPaymentStatusSelectClass(
                                                      billStatus,
                                                    ),
                                                  )}
                                                >
                                                  <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                  <SelectItem value="Pending">
                                                    Pending
                                                  </SelectItem>
                                                  <SelectItem value="Paid">
                                                    Paid
                                                  </SelectItem>
                                                  <SelectItem value="Cancel">
                                                    Cancel
                                                  </SelectItem>
                                                </SelectContent>
                                              </Select>
                                            </TableCell>
                                            <TableCell className="text-right">
                                              <div className="inline-flex items-center justify-end gap-1">
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="icon"
                                                  className="size-8"
                                                  onClick={() => {
                                                    setEditingBill(bill)
                                                    setEditOpen(true)
                                                  }}
                                                  aria-label={`Edit bill ${bill.p_po_bill_no || bill.id}`}
                                                  title="Edit bill"
                                                >
                                                  <Pencil className="size-3.5" />
                                                </Button>
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="icon"
                                                  className="size-8 text-destructive hover:text-destructive"
                                                  onClick={() =>
                                                    setDeleteTarget(bill)
                                                  }
                                                  aria-label={`Delete bill ${bill.p_po_bill_no || bill.id}`}
                                                  title="Delete bill"
                                                >
                                                  <Trash2 className="size-3.5" />
                                                </Button>
                                              </div>
                                            </TableCell>
                                          </TableRow>
                                        )
                                      })}
                                    </TableBody>
                                  </Table>
                                </div>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : existingBills.length > 0 ? (
                        <TableRow className="bg-muted/20 hover:bg-muted/20">
                          <TableCell colSpan={4} className="px-4 py-2 text-xs text-muted-foreground">
                            Existing bills ({existingBills.length}) — check Received to manage.
                          </TableCell>
                        </TableRow>
                      ) : null}
                    </Fragment>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={receiveMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={receiveMutation.isPending || rows.length === 0}
            className="bg-brand-gradient gap-2 text-white hover:opacity-95"
          >
            {receiveMutation.isPending ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Received'
            )}
          </Button>
        </DialogFooter>
      </form>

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
        onConfirm={handleConfirmDeleteBill}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  )
}

export function PoReceiveDialog({
  poId,
  open,
  onOpenChange,
}: PoReceiveDialogProps) {
  const { data: po, isLoading } = usePoDetailQuery(open ? poId : null)

  const initialRows = useMemo(
    () => (po ? buildReceiveRows(po.subs) : []),
    [po],
  )

  const billsBySubId = useMemo(() => {
    const map = new Map<string, PoBillRecord[]>()
    for (const sub of po?.subs ?? []) {
      if (sub.id !== undefined) {
        map.set(String(sub.id), sub.bill ?? [])
      }
    }
    return map
  }, [po?.subs])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="size-5 text-primary" />
            Update PO Received
          </DialogTitle>
          <DialogDescription>
            {po?.po_ref
              ? `Mark received items, enter received quantities, and manage bill details for ${po.po_ref}.`
              : 'Mark received items, enter received quantities, and manage bill details.'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Loading PO items...
          </div>
        ) : !po || !poId ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Purchase order could not be loaded.
          </div>
        ) : (
          <PoReceiveForm
            key={`${po.id}-${initialRows.length}`}
            poId={poId}
            initialRows={initialRows}
            billsBySubId={billsBySubId}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
