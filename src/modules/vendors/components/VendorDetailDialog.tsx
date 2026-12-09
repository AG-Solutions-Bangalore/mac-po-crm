import {
  Building2,
  FileText,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  UserRound,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { VendorRecord } from '@/types/vendor'
import { useVendorDetailQuery } from '../hooks/useVendors'
import { VendorStatusBadge } from './VendorStatusBadge'

interface VendorDetailDialogProps {
  vendorId: string | number | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (vendor: VendorRecord) => void
}

export function VendorDetailDialog({
  vendorId,
  open,
  onOpenChange,
  onEdit,
}: VendorDetailDialogProps) {
  const { data: vendor, isLoading } = useVendorDetailQuery(
    open ? vendorId : null,
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-primary" />
            Vendor Details
          </DialogTitle>
          <DialogDescription>
            Complete supplier profile and contact information.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
            <Loader2 className="mr-2 size-4 animate-spin" />
            Loading vendor details...
          </div>
        ) : !vendor ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Vendor details could not be loaded.
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3 rounded-xl border border-border bg-muted/40 p-4">
              <div>
                <h3 className="text-base font-semibold text-foreground">
                  {vendor.vendor_name}
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  GST: {vendor.vendor_gst || 'Not provided'}
                </p>
              </div>
              <VendorStatusBadge status={vendor.vendor_status} />
            </div>

            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <UserRound className="size-3.5" />
                  Contact Person
                </div>
                <p className="mt-1 font-medium text-foreground">
                  {vendor.vendor_contact_name || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <MapPin className="size-3.5" />
                  State
                </div>
                <p className="mt-1 font-medium text-foreground">
                  {vendor.vendor_state || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Phone className="size-3.5" />
                  Mobile Number
                </div>
                <p className="mt-1 font-medium text-foreground">
                  {vendor.vendor_contact_mobile || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-border p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Phone className="size-3.5" />
                  Alternate Mobile
                </div>
                <p className="mt-1 font-medium text-foreground">
                  {vendor.vendor_contact_alternate_mobile || '—'}
                </p>
              </div>

              <div className="rounded-xl border border-border p-3 sm:col-span-2">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <FileText className="size-3.5" />
                  Address
                </div>
                <p className="mt-1 whitespace-pre-line text-foreground">
                  {vendor.vendor_address || '—'}
                </p>
              </div>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          {vendor ? (
            <Button
              type="button"
              onClick={() => {
                onOpenChange(false)
                onEdit(vendor)
              }}
              className="bg-brand-gradient gap-2 text-white hover:opacity-95"
            >
              <Pencil className="size-4" />
              Edit Vendor
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
