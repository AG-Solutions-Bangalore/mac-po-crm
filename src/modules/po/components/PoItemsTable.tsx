import { Fragment, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/shared/ConfirmDialog'
import { Button } from '@/components/ui/button'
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
import { buildPurchaseSlipModel, formatSlipAmount, formatSlipPercent } from '@/lib/purchase-slip-pdf'
import { cn } from '@/lib/utils'
import type { BillPaymentStatus, PoBillRecord, PoRecord, PoSubRecord } from '@/types/po'
import { normalizeBillPaymentStatus } from '../api/poApi'
import {
  useCompanyDetailsQuery,
  useDeleteBillMutation,
  useUpdateBillStatusMutation,
} from '../hooks/usePo'
import { BillEditDialog } from './BillEditDialog'

function orderedLine(sub: PoSubRecord) {
  return sub.po_sub_isOrder === true || String(sub.po_sub_isOrder) === '1'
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

export function PoItemsTable({ po }: { po: PoRecord }) {
  const company = useCompanyDetailsQuery()
  const [editingBill, setEditingBill] = useState<PoBillRecord | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<PoBillRecord | null>(null)
  const [updatingStatusId, setUpdatingStatusId] = useState<
    string | number | null
  >(null)

  const statusMutation = useUpdateBillStatusMutation()
  const deleteMutation = useDeleteBillMutation()

  const slip = buildPurchaseSlipModel(po, company.data ?? null)
  const lines = (po.subs ?? []).filter(orderedLine)
  const ordered = new Map(lines.map((line, index) => [line, slip.items[index]]))
  type TaxRow = readonly [
    label: string,
    rateKey: 'igstRate' | 'cgstRate' | 'sgstRate',
    amountKey: 'igstAmount' | 'cgstAmount' | 'sgstAmount',
    total: number,
  ]
  const taxes: readonly TaxRow[] = slip.isInterState
    ? [['IGST', 'igstRate', 'igstAmount', slip.igstTotal]]
    : [
        ['CGST', 'cgstRate', 'cgstAmount', slip.cgstTotal],
        ['SGST', 'sgstRate', 'sgstAmount', slip.sgstTotal],
      ]
  const totalColumns = 9 + taxes.length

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

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-16">Sl No</TableHead>
              <TableHead>Product Name</TableHead>
              <TableHead className="text-right">
                Summary Qty
              </TableHead>
              <TableHead className="text-center">Ordered</TableHead>
              <TableHead className="text-right">Order Qty</TableHead>
              <TableHead className="text-center">Received</TableHead>
              <TableHead className="text-right">
                Received Qty
              </TableHead>
              <TableHead className="text-right">Purchase Rate</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              {taxes.map(([label]) => (
                <TableHead key={label} className="text-right">{label} (% / Amount)</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((sub, idx) => {
              const isOrdered = orderedLine(sub)
              const isReceived =
                sub.po_sub_isReceived === 1 ||
                sub.po_sub_isReceived === true ||
                String(sub.po_sub_isReceived) === '1'
              const bills = sub.bill ?? []

              const item = ordered.get(sub)
              return (
                <Fragment key={sub.id ?? idx}>
                  <TableRow>
                    <TableCell className="text-xs font-medium tabular-nums text-muted-foreground">
                      {idx + 1}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">
                      {sub.product_name ||
                        `Product #${sub.po_sub_product_id}`}
                      {sub.po_sub_remarks && (
                        <p className="max-w-xs text-xs font-normal whitespace-normal text-muted-foreground">
                          {sub.po_sub_remarks}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {sub.po_sub_qnty ?? '—'}
                    </TableCell>
                    <TableCell className="text-center text-xs font-medium">
                      {isOrdered ? 'Yes' : 'No'}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-foreground">
                      {sub.po_sub_order_qnty ?? 0}
                    </TableCell>
                    <TableCell className="text-center text-xs font-medium">
                      {isReceived ? 'Yes' : 'No'}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-foreground">
                      {sub.po_sub_received_qnty ?? 0}
                    </TableCell>
                    <TableCell className="text-right">
                      {item && sub.po_sub_purchase_rate != null ? formatSlipAmount(item.rate) : '—'}
                    </TableCell>
                    <TableCell className="text-right">{item ? formatSlipAmount(item.amount) : '—'}</TableCell>
                    {taxes.map(([label, rate, amount]) => (
                      <TableCell key={label} className="text-right">
                        {item ? `${formatSlipPercent(item[rate])}% / ${formatSlipAmount(item[amount])}` : '—'}
                      </TableCell>
                    ))}
                  </TableRow>
                  {isReceived ? (
                    <TableRow className="bg-muted/25 hover:bg-muted/25">
                      <TableCell colSpan={totalColumns} className="px-4 py-3">
                        {bills.length === 0 ? (
                          <p className="text-xs text-muted-foreground">
                            No bill details added yet. Use Update Received to add bill details.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground">
                              Bill Details ({bills.length})
                            </p>
                            <div className="overflow-x-auto rounded-md border border-border bg-card">
                              <Table>
                                <TableHeader>
                                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                                    <TableHead className="text-xs">Bill No</TableHead>
                                    <TableHead className="text-xs">Bill Date</TableHead>
                                    <TableHead className="text-right text-xs">Bill Amount</TableHead>
                                    <TableHead className="text-xs">Payment Status</TableHead>
                                    <TableHead className="text-right text-xs">Actions</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {bills.map((bill) => {
                                    const billStatus = normalizeBillPaymentStatus(
                                      bill.p_po_bill_payment_status,
                                    )
                                    return (
                                      <TableRow key={bill.id}>
                                        <TableCell className="text-xs font-semibold text-foreground">
                                          {bill.p_po_bill_no || '—'}
                                        </TableCell>
                                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                                          {formatDateDDMMYYYY(bill.p_po_bill_date)}
                                        </TableCell>
                                        <TableCell className="text-right text-xs font-semibold tabular-nums text-foreground">
                                          ₹{formatSlipAmount(Number(bill.p_po_bill_amount) || 0)}
                                        </TableCell>
                                        <TableCell>
                                          <Select
                                            value={billStatus}
                                            onValueChange={(val) =>
                                              handleBillStatusChange(
                                                bill.id,
                                                normalizeBillPaymentStatus(val),
                                              )
                                            }
                                            disabled={updatingStatusId === bill.id}
                                          >
                                            <SelectTrigger
                                              className={cn(
                                                'h-7 w-[108px] rounded-full text-xs font-semibold',
                                                getPaymentStatusSelectClass(billStatus),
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
                                              onClick={() => setDeleteTarget(bill)}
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
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : null}
                </Fragment>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {lines.length > 0 && (
        <dl className="ml-auto grid max-w-sm grid-cols-2 gap-y-1 text-sm tabular-nums">
          <dt>Subtotal</dt>
          <dd className="text-right">{formatSlipAmount(slip.subTotal)}</dd>
          {slip.discountRate > 0 ? (
            <>
              <dt>{slip.discountLabel}</dt>
              <dd className="text-right">-{formatSlipAmount(slip.discountAmount)}</dd>
              <dt>Taxable Amount</dt>
              <dd className="text-right">{formatSlipAmount(slip.taxableAmount)}</dd>
            </>
          ) : null}
          {taxes.map(([label, , , total]) => (
            <div key={label} className="contents">
              <dt>{label}</dt>
              <dd className="text-right">{formatSlipAmount(total)}</dd>
            </div>
          ))}
          <dt className="border-t pt-2 font-semibold">Total</dt>
          <dd className="border-t pt-2 text-right font-semibold">₹{formatSlipAmount(slip.grandTotal)}</dd>
        </dl>
      )}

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
    </div>
  )
}
