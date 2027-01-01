import { useState, type FormEvent } from 'react'
import { Loader2, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { getTodayISODate, isValidISODate } from '@/lib/validation'
import type { BillPaymentStatus, PoBillRecord } from '@/types/po'
import { normalizeBillPaymentStatus } from '../api/poApi'
import { useBillDetailQuery, useUpdateBillMutation } from '../hooks/usePo'

interface BillEditDialogProps {
  bill: PoBillRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function toAmountInput(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return ''
  }
  const num = Number(value)
  return Number.isFinite(num) ? String(num) : ''
}

function BillEditForm({
  bill,
  onClose,
}: {
  bill: PoBillRecord
  onClose: () => void
}) {
  const [billNo, setBillNo] = useState(bill.p_po_bill_no ?? '')
  const [billDate, setBillDate] = useState(
    bill.p_po_bill_date ? String(bill.p_po_bill_date).slice(0, 10) : getTodayISODate(),
  )
  const [billAmount, setBillAmount] = useState(toAmountInput(bill.p_po_bill_amount))
  const [paymentStatus, setPaymentStatus] = useState<BillPaymentStatus>(
    normalizeBillPaymentStatus(bill.p_po_bill_payment_status),
  )

  const updateMutation = useUpdateBillMutation()
  const isSubmitting = updateMutation.isPending

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    const trimmedNo = billNo.trim()
    const trimmedDate = billDate.trim()
    const trimmedAmount = billAmount.trim()
    const parsedAmount = Number(trimmedAmount)

    if (!trimmedNo) {
      toast.error('Bill number is required.')
      document.getElementById('edit_p_po_bill_no')?.focus()
      return
    }
    if (!trimmedDate || !isValidISODate(trimmedDate)) {
      toast.error('Enter a valid bill date.')
      document.getElementById('edit_p_po_bill_date')?.focus()
      return
    }
    if (!trimmedAmount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      toast.error('Enter a valid bill amount greater than 0.')
      document.getElementById('edit_p_po_bill_amount')?.focus()
      return
    }

    try {
      const res = await updateMutation.mutateAsync({
        id: bill.id,
        payload: {
          p_po_bill_no: trimmedNo,
          p_po_bill_date: trimmedDate,
          p_po_bill_amount: parsedAmount,
          p_po_bill_payment_status: paymentStatus,
        },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update bill.'))
        return
      }
      toast.success(getApiMessage(res, 'Bill updated successfully.'))
      onClose()
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update bill.'))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="edit_p_po_bill_no">
            Bill No <span className="text-destructive">*</span>
          </Label>
          <Input
            id="edit_p_po_bill_no"
            value={billNo}
            onChange={(e) => setBillNo(e.target.value)}
            placeholder="Enter bill number"
            maxLength={100}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit_p_po_bill_date">
            Bill Date <span className="text-destructive">*</span>
          </Label>
          <Input
            id="edit_p_po_bill_date"
            type="date"
            value={billDate}
            max={getTodayISODate()}
            onChange={(e) => setBillDate(e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="edit_p_po_bill_amount">
            Bill Amount (₹) <span className="text-destructive">*</span>
          </Label>
          <Input
            id="edit_p_po_bill_amount"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            value={billAmount}
            onChange={(e) => setBillAmount(e.target.value)}
            placeholder="0.00"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label>Payment Status</Label>
          <Select
            value={paymentStatus}
            onValueChange={(val) =>
              setPaymentStatus(normalizeBillPaymentStatus(val))
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select payment status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="Paid">Paid</SelectItem>
              <SelectItem value="Cancel">Cancel</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting}
          className="bg-brand-gradient gap-2 text-white hover:opacity-95"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Saving...
            </>
          ) : (
            'Save Bill'
          )}
        </Button>
      </DialogFooter>
    </form>
  )
}

export function BillEditDialog({
  bill,
  open,
  onOpenChange,
}: BillEditDialogProps) {
  const billId = open ? (bill?.id ?? null) : null
  const { data: detail, isFetching } = useBillDetailQuery(billId)
  const activeBill = detail ?? bill

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="size-5 text-primary" />
            Edit Bill
          </DialogTitle>
          <DialogDescription>
            Update bill number, date, amount, and payment status.
          </DialogDescription>
        </DialogHeader>

        {isFetching && !activeBill ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Loading bill details...
          </div>
        ) : !activeBill ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Bill details could not be loaded.
          </div>
        ) : (
          <BillEditForm
            key={`${activeBill.id}-${activeBill.p_po_bill_no ?? ''}-${activeBill.p_po_bill_date ?? ''}-${activeBill.p_po_bill_amount ?? ''}-${activeBill.p_po_bill_payment_status ?? ''}`}
            bill={activeBill}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
