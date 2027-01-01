import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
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
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import type { ProductRecord } from '@/types/product'
import { useUpdateProductRateMutation } from '../hooks/useProducts'

interface ProductRateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: ProductRecord | null
}

function toRateInput(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return ''
  }
  const rate = Number(value)
  if (!Number.isFinite(rate) || rate <= 0) return ''
  return String(rate)
}

function formatRate(value: unknown): string {
  const rate = Number(value)
  if (!Number.isFinite(rate) || rate <= 0) return 'Not set'
  return `₹${rate.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

export function ProductRateDialog({
  open,
  onOpenChange,
  product,
}: ProductRateDialogProps) {
  const [rate, setRate] = useState(() =>
    toRateInput(product?.product_purchase_price),
  )
  const updateMutation = useUpdateProductRateMutation()
  const isSubmitting = updateMutation.isPending
  const hasRate = Boolean(
    product &&
      Number.isFinite(Number(product.product_purchase_price)) &&
      Number(product.product_purchase_price) > 0,
  )

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting || !product) return

    const raw = rate.trim()
    if (raw === '') {
      toast.error('Purchase rate is required.')
      document.getElementById('product_purchase_rate')?.focus()
      return
    }
    const parsed = Number(raw)
    if (!Number.isFinite(parsed) || parsed < 0) {
      toast.error('Enter a valid purchase rate (0 or greater).')
      document.getElementById('product_purchase_rate')?.focus()
      return
    }
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) {
      toast.error('Purchase rate can have at most 2 decimal places.')
      document.getElementById('product_purchase_rate')?.focus()
      return
    }

    try {
      const res = await updateMutation.mutateAsync({
        product,
        purchaseRate: parsed,
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update product rate.'))
        return
      }
      toast.success(getApiMessage(res, 'Product rate updated successfully.'))
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update product rate.'))
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isSubmitting && onOpenChange(next)}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{hasRate ? 'Edit Product Rate' : 'Add Product Rate'}</DialogTitle>
          <DialogDescription>
            Update the purchase rate used as the default rate in purchase orders.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/40 px-3 py-2.5">
            <p className="text-sm font-medium text-foreground">
              {product?.product_name || `Product #${product?.id ?? ''}`}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[product?.category_name, product?.brand_name, product?.product_module]
                .filter(Boolean)
                .join(' · ') || 'Product'}
            </p>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Current purchase rate:{' '}
              <span className="font-medium text-foreground">
                {formatRate(product?.product_purchase_price)}
              </span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="product_purchase_rate">
              Purchase Rate (₹) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="product_purchase_rate"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              placeholder="Enter purchase rate"
              autoFocus
              required
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !product}
              className="bg-brand-gradient gap-2 text-white hover:opacity-95"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Rate'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
