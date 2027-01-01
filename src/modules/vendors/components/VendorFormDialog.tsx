import { useEffect, useState, type FormEvent } from 'react'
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
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import {
  GSTIN_REGEX as GST_REGEX,
  INDIAN_MOBILE_REGEX as MOBILE_REGEX,
  hasValidTextLength,
  isWholeNumberQty,
  normalizeIndianMobile as normalizeMobile,
} from '@/lib/validation'
import type { VendorRecord } from '@/types/vendor'
import { normalizeVendorStatus } from '../api/vendorApi'
import {
  useCreateVendorMutation,
  useStatesQuery,
  useUpdateVendorMutation,
  useVendorDetailQuery,
} from '../hooks/useVendors'

interface VendorFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  vendor?: VendorRecord | null
}

interface VendorFormState {
  vendor_name: string
  vendor_gst: string
  vendor_address: string
  vendor_state: string
  vendor_discount: string
  vendor_due_days: string
  vendor_contact_name: string
  vendor_contact_mobile: string
  vendor_contact_alternate_mobile: string
  vendor_status: 'Active' | 'Inactive'
}

const EMPTY_FORM: VendorFormState = {
  vendor_name: '',
  vendor_gst: '',
  vendor_address: '',
  vendor_state: '',
  vendor_discount: '',
  vendor_due_days: '',
  vendor_contact_name: '',
  vendor_contact_mobile: '',
  vendor_contact_alternate_mobile: '',
  vendor_status: 'Active',
}

function sanitizeGstInput(value: string): string {
  return value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 15)
}

function sanitizeMobileInput(value: string): string {
  const hasPlus = value.trim().startsWith('+')
  const digits = value.replace(/\D/g, '').slice(0, 12)
  return hasPlus ? `+${digits}` : digits
}

function sanitizeNumberInput(value: string): string {
  return value.replace(/\D/g, '')
}

type ValidatedVendorField =
  | 'vendor_gst'
  | 'vendor_discount'
  | 'vendor_due_days'
  | 'vendor_contact_mobile'
  | 'vendor_contact_alternate_mobile'

function validateVendorField(
  field: ValidatedVendorField,
  value: string,
): string | undefined {
  if (field === 'vendor_gst') {
    const gst = value.trim().toUpperCase().replace(/\s+/g, '')
    if (gst && !GST_REGEX.test(gst)) {
      return 'Enter a valid GST number (15 characters, e.g. 27ABCDE1234F1Z5).'
    }
    return undefined
  }

  if (field === 'vendor_discount') {
    const raw = value.trim()
    if (!raw) return undefined
    if (!isWholeNumberQty(raw)) {
      return 'Discount percentage must be a whole number.'
    }
    if (Number(raw) > 100) {
      return 'Discount percentage cannot exceed 100.'
    }
    return undefined
  }

  if (field === 'vendor_due_days') {
    const raw = value.trim()
    if (raw && !isWholeNumberQty(raw)) {
      return 'Due days must contain numbers only.'
    }
    return undefined
  }

  const mobile = normalizeMobile(value.trim())
  if (field === 'vendor_contact_mobile') {
    if (!mobile) return 'Contact mobile is required.'
    if (!MOBILE_REGEX.test(mobile)) {
      return 'Enter a valid 10-digit contact mobile number.'
    }
    return undefined
  }

  if (mobile && !MOBILE_REGEX.test(mobile)) {
    return 'Enter a valid 10-digit alternate mobile number.'
  }
  return undefined
}

function toFormState(vendor?: VendorRecord | null): VendorFormState {
  if (!vendor) return EMPTY_FORM
  return {
    vendor_name: vendor.vendor_name ?? '',
    vendor_gst: vendor.vendor_gst ?? '',
    vendor_address: vendor.vendor_address ?? '',
    vendor_state: vendor.vendor_state ?? '',
    vendor_discount:
      vendor.vendor_discount !== null && vendor.vendor_discount !== undefined
        ? String(vendor.vendor_discount)
        : '',
    vendor_due_days:
      vendor.vendor_due_days !== null && vendor.vendor_due_days !== undefined
        ? String(vendor.vendor_due_days)
        : '',
    vendor_contact_name: vendor.vendor_contact_name ?? '',
    vendor_contact_mobile: vendor.vendor_contact_mobile ?? '',
    vendor_contact_alternate_mobile:
      vendor.vendor_contact_alternate_mobile ?? '',
    vendor_status: normalizeVendorStatus(vendor.vendor_status),
  }
}

export function VendorFormDialog({
  open,
  onOpenChange,
  vendor,
}: VendorFormDialogProps) {
  const isEdit = Boolean(vendor?.id)
  const [form, setForm] = useState<VendorFormState>(() => toFormState(vendor))
  const [errors, setErrors] = useState<
    Partial<Record<ValidatedVendorField, string>>
  >({})
  const [touched, setTouched] = useState<
    Partial<Record<ValidatedVendorField, boolean>>
  >({})

  const { data: states = [], isLoading: statesLoading } = useStatesQuery()
  const { data: detail, isFetching: detailFetching } = useVendorDetailQuery(
    open && isEdit ? (vendor?.id ?? null) : null,
  )

  const createMutation = useCreateVendorMutation()
  const updateMutation = useUpdateVendorMutation()
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  useEffect(() => {
    if (!open) return
    setForm(toFormState(detail ?? vendor))
    setErrors({})
    setTouched({})
  }, [open, vendor, detail])

  const updateField = <K extends keyof VendorFormState>(
    key: K,
    value: VendorFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const handleValidatedFieldChange = (
    field: ValidatedVendorField,
    value: string,
  ) => {
    updateField(field, value)
    if (touched[field] || errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: validateVendorField(field, value) }))
    }
  }

  const handleValidatedFieldBlur = (field: ValidatedVendorField) => {
    setTouched((prev) => ({ ...prev, [field]: true }))
    setErrors((prev) => ({
      ...prev,
      [field]: validateVendorField(field, form[field]),
    }))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return

    const vendor_name = form.vendor_name.trim()
    const vendor_state = form.vendor_state.trim()
    const vendor_contact_mobile = normalizeMobile(
      form.vendor_contact_mobile.trim(),
    )
    const vendor_contact_alternate_mobile = normalizeMobile(
      form.vendor_contact_alternate_mobile.trim(),
    )
    const vendor_gst = form.vendor_gst
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '')

    if (!vendor_name) {
      toast.error('Vendor name is required.')
      return
    }
    if (!hasValidTextLength(vendor_name, 2, 100)) {
      toast.error('Vendor name must be 2–100 characters.')
      document.getElementById('vendor_name')?.focus()
      return
    }
    if (!vendor_state) {
      toast.error('Vendor state is required.')
      return
    }
    const fieldErrors: Partial<Record<ValidatedVendorField, string>> = {
      vendor_gst: validateVendorField('vendor_gst', form.vendor_gst),
      vendor_discount: validateVendorField(
        'vendor_discount',
        form.vendor_discount,
      ),
      vendor_due_days: validateVendorField(
        'vendor_due_days',
        form.vendor_due_days,
      ),
      vendor_contact_mobile: validateVendorField(
        'vendor_contact_mobile',
        form.vendor_contact_mobile,
      ),
      vendor_contact_alternate_mobile: validateVendorField(
        'vendor_contact_alternate_mobile',
        form.vendor_contact_alternate_mobile,
      ),
    }
    setErrors(fieldErrors)
    setTouched({
      vendor_gst: true,
      vendor_discount: true,
      vendor_due_days: true,
      vendor_contact_mobile: true,
      vendor_contact_alternate_mobile: true,
    })

    const firstInvalidField = (
      Object.keys(fieldErrors) as ValidatedVendorField[]
    ).find((field) => fieldErrors[field])
    if (firstInvalidField) {
      toast.error(fieldErrors[firstInvalidField])
      document.getElementById(firstInvalidField)?.focus()
      return
    }
    if (
      form.vendor_contact_name.trim() &&
      !hasValidTextLength(form.vendor_contact_name, 2, 100)
    ) {
      toast.error('Contact person name must be 2–100 characters.')
      document.getElementById('vendor_contact_name')?.focus()
      return
    }
    if (!hasValidTextLength(form.vendor_address, 0, 500)) {
      toast.error('Address must be at most 500 characters.')
      document.getElementById('vendor_address')?.focus()
      return
    }

    const basePayload = {
      vendor_name,
      vendor_gst,
      vendor_address: form.vendor_address.trim(),
      vendor_state,
      vendor_discount: form.vendor_discount.trim() || '0',
      vendor_due_days: form.vendor_due_days.trim() || '0',
      vendor_contact_name: form.vendor_contact_name.trim(),
      vendor_contact_mobile,
      vendor_contact_alternate_mobile,
    }

    try {
      if (isEdit && vendor?.id !== undefined) {
        const res = await updateMutation.mutateAsync({
          id: vendor.id,
          payload: {
            ...basePayload,
            vendor_status: form.vendor_status,
          },
        })
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to update vendor.'))
          return
        }
        toast.success(getApiMessage(res, 'Vendor updated successfully.'))
      } else {
        const res = await createMutation.mutateAsync(basePayload)
        if (!isApiSuccess(res)) {
          toast.error(getApiMessage(res, 'Failed to create vendor.'))
          return
        }
        toast.success(getApiMessage(res, 'Vendor created successfully.'))
      }
      onOpenChange(false)
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(
          error,
          isEdit ? 'Failed to update vendor.' : 'Failed to create vendor.',
        ),
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Vendor' : 'Add Vendor'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update vendor profile, contact details, and status.'
              : 'Enter vendor details to add them to your directory.'}
          </DialogDescription>
        </DialogHeader>

        {isEdit && detailFetching && !detail ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading vendor details...
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vendor_name">
                  Vendor Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="vendor_name"
                  value={form.vendor_name}
                  onChange={(e) => updateField('vendor_name', e.target.value)}
                  placeholder="Enter vendor name"
                  maxLength={100}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_gst">GST Number</Label>
                <Input
                  id="vendor_gst"
                  value={form.vendor_gst}
                  onChange={(e) =>
                    handleValidatedFieldChange(
                      'vendor_gst',
                      sanitizeGstInput(e.target.value),
                    )
                  }
                  onBlur={() => handleValidatedFieldBlur('vendor_gst')}
                  placeholder="e.g. 27ABCDE1234F1Z5"
                  maxLength={15}
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.vendor_gst)}
                  aria-describedby={
                    errors.vendor_gst ? 'vendor_gst-error' : undefined
                  }
                  className={errors.vendor_gst ? 'border-destructive' : undefined}
                />
                {errors.vendor_gst ? (
                  <p id="vendor_gst-error" className="text-xs text-destructive">
                    {errors.vendor_gst}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label>
                  State <span className="text-destructive">*</span>
                </Label>
                <SearchableSelect
                  items={states}
                  value={form.vendor_state}
                  onValueChange={(val) => updateField('vendor_state', val ?? '')}
                  placeholder={statesLoading ? 'Loading states...' : 'Select state'}
                  searchPlaceholder="Search state..."
                  emptyText="No states found"
                  disabled={statesLoading}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_discount">Discount (%)</Label>
                <Input
                  id="vendor_discount"
                  type="text"
                  inputMode="numeric"
                  value={form.vendor_discount}
                  onChange={(e) =>
                    handleValidatedFieldChange(
                      'vendor_discount',
                      sanitizeNumberInput(e.target.value),
                    )
                  }
                  onBlur={() => handleValidatedFieldBlur('vendor_discount')}
                  placeholder="0"
                  aria-invalid={Boolean(errors.vendor_discount)}
                  aria-describedby={
                    errors.vendor_discount ? 'vendor_discount-error' : undefined
                  }
                  className={
                    errors.vendor_discount ? 'border-destructive' : undefined
                  }
                />
                {errors.vendor_discount ? (
                  <p
                    id="vendor_discount-error"
                    className="text-xs text-destructive"
                  >
                    {errors.vendor_discount}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_due_days">Due Days</Label>
                <Input
                  id="vendor_due_days"
                  type="text"
                  inputMode="numeric"
                  value={form.vendor_due_days}
                  onChange={(e) =>
                    handleValidatedFieldChange(
                      'vendor_due_days',
                      sanitizeNumberInput(e.target.value),
                    )
                  }
                  onBlur={() => handleValidatedFieldBlur('vendor_due_days')}
                  placeholder="0"
                  aria-invalid={Boolean(errors.vendor_due_days)}
                  aria-describedby={
                    errors.vendor_due_days ? 'vendor_due_days-error' : undefined
                  }
                  className={
                    errors.vendor_due_days ? 'border-destructive' : undefined
                  }
                />
                {errors.vendor_due_days ? (
                  <p
                    id="vendor_due_days-error"
                    className="text-xs text-destructive"
                  >
                    {errors.vendor_due_days}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_contact_name">Contact Person</Label>
                <Input
                  id="vendor_contact_name"
                  value={form.vendor_contact_name}
                  onChange={(e) =>
                    updateField('vendor_contact_name', e.target.value)
                  }
                  placeholder="Enter contact person name"
                  maxLength={100}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_contact_mobile">
                  Contact Mobile <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="vendor_contact_mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={form.vendor_contact_mobile}
                  onChange={(e) =>
                    handleValidatedFieldChange(
                      'vendor_contact_mobile',
                      sanitizeMobileInput(e.target.value),
                    )
                  }
                  onBlur={() =>
                    handleValidatedFieldBlur('vendor_contact_mobile')
                  }
                  placeholder="Enter 10-digit mobile number"
                  required
                  aria-invalid={Boolean(errors.vendor_contact_mobile)}
                  aria-describedby={
                    errors.vendor_contact_mobile
                      ? 'vendor_contact_mobile-error'
                      : undefined
                  }
                  className={
                    errors.vendor_contact_mobile ? 'border-destructive' : undefined
                  }
                />
                {errors.vendor_contact_mobile ? (
                  <p
                    id="vendor_contact_mobile-error"
                    className="text-xs text-destructive"
                  >
                    {errors.vendor_contact_mobile}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="vendor_contact_alternate_mobile">
                  Alternate Mobile
                </Label>
                <Input
                  id="vendor_contact_alternate_mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={form.vendor_contact_alternate_mobile}
                  onChange={(e) =>
                    handleValidatedFieldChange(
                      'vendor_contact_alternate_mobile',
                      sanitizeMobileInput(e.target.value),
                    )
                  }
                  onBlur={() =>
                    handleValidatedFieldBlur(
                      'vendor_contact_alternate_mobile',
                    )
                  }
                  placeholder="Enter 10-digit mobile number"
                  aria-invalid={Boolean(errors.vendor_contact_alternate_mobile)}
                  aria-describedby={
                    errors.vendor_contact_alternate_mobile
                      ? 'vendor_contact_alternate_mobile-error'
                      : undefined
                  }
                  className={
                    errors.vendor_contact_alternate_mobile
                      ? 'border-destructive'
                      : undefined
                  }
                />
                {errors.vendor_contact_alternate_mobile ? (
                  <p
                    id="vendor_contact_alternate_mobile-error"
                    className="text-xs text-destructive"
                  >
                    {errors.vendor_contact_alternate_mobile}
                  </p>
                ) : null}
              </div>

              {isEdit ? (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select
                    value={form.vendor_status}
                    onValueChange={(val) =>
                      updateField(
                        'vendor_status',
                        val === 'Inactive' ? 'Inactive' : 'Active',
                      )
                    }
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="vendor_address">Address</Label>
                <Textarea
                  id="vendor_address"
                  value={form.vendor_address}
                  onChange={(e) =>
                    updateField('vendor_address', e.target.value)
                  }
                  placeholder="Enter full vendor address"
                  maxLength={500}
                  rows={3}
                />
              </div>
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
                disabled={isSubmitting}
                className="bg-brand-gradient gap-2 text-white hover:opacity-95"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    {isEdit ? 'Updating...' : 'Creating...'}
                  </>
                ) : isEdit ? (
                  'Save Changes'
                ) : (
                  'Create Vendor'
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
