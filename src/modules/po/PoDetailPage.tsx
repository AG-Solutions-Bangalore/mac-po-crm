import { useState } from 'react'
import {
  ArrowLeft,
  Building2,
  Calendar,
  FileText,
  Loader2,
  Package,
  PackageCheck,
  Pencil,
  Printer,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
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
import type { PoStatus } from '@/types/po'
import {
  areAllOrderQuantitiesReceived,
  normalizePoStatus,
} from './api/poApi'
import { PoPurchaseSlipDialog } from './components/PoPurchaseSlipDialog'
import { PoReceiveDialog } from './components/PoReceiveDialog'
import { usePoDetailQuery, useUpdatePoStatusMutation } from './hooks/usePo'

export function PoDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [receiveOpen, setReceiveOpen] = useState(false)
  const [slipOpen, setSlipOpen] = useState(false)

  const poQuery = usePoDetailQuery(id)
  const statusMutation = useUpdatePoStatusMutation()
  const po = poQuery.data

  const currentStatus = normalizePoStatus(po?.po_status ?? po?.status)
  const canMarkReceived = areAllOrderQuantitiesReceived(po?.subs ?? [])

  const handleStatusChange = async (nextStatus: PoStatus) => {
    if (!id) return
    if (nextStatus === 'Received' && !canMarkReceived) {
      toast.error(
        'All ordered quantities must be received before marking PO as Received.',
      )
      return
    }
    try {
      const res = await statusMutation.mutateAsync({
        id,
        payload: { po_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update PO status.'))
        return
      }
      toast.success(getApiMessage(res, `PO status updated to ${nextStatus}.`))
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update PO status.'))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={po?.po_ref || po?.po_no || (id ? `PO #${id}` : 'PO Details')}
        subtitle={
          po
            ? `${po.vendor_name || 'Vendor'} · ${po.project_ref || 'Project'}`
            : 'Purchase order details and received items'
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/po')}
              className="gap-2"
            >
              <ArrowLeft className="size-4" />
              Back to PO List
            </Button>
            {po ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSlipOpen(true)}
                  className="gap-2"
                >
                  <Printer className="size-4" />
                  Purchase Slip
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setReceiveOpen(true)}
                  className="gap-2"
                >
                  <PackageCheck className="size-4" />
                  Update Received
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate(`/po/${po.id}/edit`)}
                  className="bg-brand-gradient gap-2 text-white hover:opacity-95"
                >
                  <Pencil className="size-4" />
                  Edit PO
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {poQuery.isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading purchase order...
          </CardContent>
        </Card>
      ) : poQuery.isError || !po ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm font-medium text-destructive">
              Purchase order could not be loaded.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => poQuery.refetch()}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Card size="sm">
              <CardContent className="space-y-1.5">
                <div className="text-xs font-medium text-muted-foreground">
                  PO Status
                </div>
                <Select
                  value={currentStatus}
                  onValueChange={(val) =>
                    handleStatusChange((val as PoStatus) ?? 'Pending')
                  }
                  disabled={statusMutation.isPending}
                >
                  <SelectTrigger className="h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Received" disabled={!canMarkReceived}>
                      Received
                    </SelectItem>
                    <SelectItem value="Cancel">Cancel</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Calendar className="size-3.5" />
                  PO Date &amp; Ref
                </div>
                <p className="font-semibold text-foreground">
                  {po.po_ref || po.po_no || `#${po.id}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Date: {formatDateDDMMYYYY(po.po_date)}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Building2 className="size-3.5" />
                  Vendor
                </div>
                <p className="font-semibold text-foreground">
                  {po.vendor_name || `Vendor #${po.po_vendor_id ?? po.vendor_id ?? '—'}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Project: {po.project_ref || '—'}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <FileText className="size-3.5" />
                  Remarks
                </div>
                <p className="text-sm text-foreground">
                  {po.po_remarks || '—'}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Package className="size-4 text-primary" />
                Purchase Order Items
              </CardTitle>
              <CardDescription>
                Ordered and received quantities for this PO
              </CardDescription>
              <CardAction>
                <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
                  {(po.subs ?? []).length} items
                </span>
              </CardAction>
            </CardHeader>

            <CardContent>
              {(po.subs ?? []).length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No items in this purchase order.
                </div>
              ) : (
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
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(po.subs ?? []).map((sub, idx) => {
                        const isOrdered =
                          sub.po_sub_isOrder === 1 ||
                          sub.po_sub_isOrder === true ||
                          String(sub.po_sub_isOrder) === '1'
                        const isReceived =
                          sub.po_sub_isReceived === 1 ||
                          sub.po_sub_isReceived === true ||
                          String(sub.po_sub_isReceived) === '1'

                        return (
                          <TableRow key={sub.id ?? idx}>
                            <TableCell className="text-xs font-medium tabular-nums text-muted-foreground">
                              {idx + 1}
                            </TableCell>
                            <TableCell className="font-medium text-foreground">
                              {sub.product_name ||
                                `Product #${sub.po_sub_product_id}`}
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
                            <TableCell className="text-xs text-muted-foreground">
                              {sub.po_sub_status || 'Pending'}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <PoReceiveDialog
        poId={id ?? null}
        open={receiveOpen}
        onOpenChange={setReceiveOpen}
      />

      <PoPurchaseSlipDialog
        poId={id ?? null}
        open={slipOpen}
        onOpenChange={setSlipOpen}
      />
    </div>
  )
}
