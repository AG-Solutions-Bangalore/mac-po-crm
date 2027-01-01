import { useMemo, useState, type FormEvent } from 'react'
import { Loader2, PackageCheck } from 'lucide-react'
import { toast } from 'sonner'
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
import { isWholeNumberQty } from '@/lib/validation'
import type { PoSubRecord } from '@/types/po'
import {
  usePoDetailQuery,
  useUpdatePoReceivedMutation,
} from '../hooks/usePo'

interface ReceiveRow {
  id: number | string
  product_name: string
  order_qnty: number
  po_sub_isReceived: boolean
  po_sub_received_qnty: string
}

interface PoReceiveDialogProps {
  poId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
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
      }
    })
}

function PoReceiveForm({
  poId,
  initialRows,
  onClose,
}: {
  poId: string | number
  initialRows: ReceiveRow[]
  onClose: () => void
}) {
  const [rows, setRows] = useState<ReceiveRow[]>(initialRows)
  const receiveMutation = useUpdatePoReceivedMutation()

  const updateRow = (id: number | string, patch: Partial<ReceiveRow>) => {
    setRows((prev) =>
      prev.map((row) =>
        String(row.id) === String(id) ? { ...row, ...patch } : row,
      ),
    )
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
    }

    try {
      const res = await receiveMutation.mutateAsync({
        id: poId,
        payload: {
          subs: rows.map((row) => ({
            id: row.id,
            po_sub_isReceived: row.po_sub_isReceived ? 1 : 0,
            po_sub_received_qnty: Number(row.po_sub_received_qnty) || 0,
          })),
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
    <form onSubmit={handleSubmit} className="space-y-4">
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
              {rows.map((row) => (
                <TableRow key={row.id}>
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
              ))}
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PackageCheck className="size-5 text-primary" />
            Update PO Received
          </DialogTitle>
          <DialogDescription>
            {po?.po_ref
              ? `Mark received items and enter received quantities for ${po.po_ref}.`
              : 'Mark received items and enter received quantities.'}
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
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
