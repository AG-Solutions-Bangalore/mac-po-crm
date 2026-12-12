import { useState } from 'react'
import {
  ArrowLeft,
  Calendar,
  FileText,
  Loader2,
  Package,
  Pencil,
  Printer,
  UserRound,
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
import type { DcStatus } from '@/types/dc'
import { normalizeDcStatus } from './api/dcApi'
import { DcReceiptDialog } from './components/DcReceiptDialog'
import { useDcDetailQuery, useUpdateDcStatusMutation } from './hooks/useDc'

export function DcDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [slipOpen, setSlipOpen] = useState(false)

  const dcQuery = useDcDetailQuery(id)
  const statusMutation = useUpdateDcStatusMutation()
  const dc = dcQuery.data

  const currentStatus = normalizeDcStatus(dc?.dc_status ?? dc?.status)

  const handleStatusChange = async (nextStatus: DcStatus) => {
    if (!id) return
    try {
      const res = await statusMutation.mutateAsync({
        id,
        payload: { dc_status: nextStatus },
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to update DC status.'))
        return
      }
      toast.success(getApiMessage(res, `DC status updated to ${nextStatus}.`))
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to update DC status.'))
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={dc?.dc_ref || dc?.dc_no || (id ? `DC #${id}` : 'DC Details')}
        subtitle={
          dc
            ? `${dc.field_name || dc.sales_name || 'Field Team'} · ${dc.project_ref || 'Project'}`
            : 'Delivery challan details and dispatched items'
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/dc')}
              className="gap-2"
            >
              <ArrowLeft className="size-4" />
              Back to DC List
            </Button>
            {dc ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSlipOpen(true)}
                  className="gap-2"
                >
                  <Printer className="size-4" />
                  Delivery Challan
                </Button>
                <Button
                  type="button"
                  onClick={() => navigate(`/dc/${dc.id}/edit`)}
                  className="bg-brand-gradient gap-2 text-white hover:opacity-95"
                >
                  <Pencil className="size-4" />
                  Edit DC
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {dcQuery.isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading delivery challan...
          </CardContent>
        </Card>
      ) : dcQuery.isError || !dc ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm font-medium text-destructive">
              Delivery challan could not be loaded.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => dcQuery.refetch()}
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
                  DC Status
                </div>
                <Select
                  value={currentStatus}
                  onValueChange={(val) =>
                    handleStatusChange((val as DcStatus) ?? 'Pending')
                  }
                  disabled={statusMutation.isPending}
                >
                  <SelectTrigger className="h-8 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Accept">Accept</SelectItem>
                    <SelectItem value="Cancel">Cancel</SelectItem>
                    <SelectItem value="Complete">Complete</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Calendar className="size-3.5" />
                  DC Date &amp; Ref
                </div>
                <p className="font-semibold text-foreground">
                  {dc.dc_ref || dc.dc_no || `#${dc.id}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Date: {formatDateDDMMYYYY(dc.dc_date)}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <UserRound className="size-3.5" />
                  Field Team
                </div>
                <p className="font-semibold text-foreground">
                  {dc.field_name ||
                    dc.sales_name ||
                    `Member #${dc.dc_sales_id ?? '—'}`}
                </p>
                {dc.field_mobile ? (
                  <p className="text-xs text-muted-foreground">
                    {dc.field_mobile}
                  </p>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  Project: {dc.project_ref || '—'}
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
                  {dc.dc_remarks || '—'}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="border-b">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Package className="size-4 text-primary" />
                Dispatched Items
              </CardTitle>
              <CardDescription>
                Stock items included in this delivery challan
              </CardDescription>
              <CardAction>
                <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
                  {(dc.subs ?? []).length} items
                </span>
              </CardAction>
            </CardHeader>

            <CardContent>
              {(dc.subs ?? []).length === 0 ? (
                <div className="py-10 text-center text-sm text-muted-foreground">
                  No items in this delivery challan.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="w-16">Sl No</TableHead>
                        <TableHead>Product Name</TableHead>
                        <TableHead className="text-right">Quantity</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(dc.subs ?? []).map((sub, idx) => (
                        <TableRow key={sub.id ?? idx}>
                          <TableCell className="text-xs font-medium tabular-nums text-muted-foreground">
                            {idx + 1}
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {sub.product_name ||
                              `Product #${sub.dc_sub_product_id}`}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-foreground">
                            {sub.dc_sub_qnty ?? 0}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {sub.dc_sub_status || 'Pending'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <DcReceiptDialog dcId={id ?? null} open={slipOpen} onOpenChange={setSlipOpen} />
    </div>
  )
}
