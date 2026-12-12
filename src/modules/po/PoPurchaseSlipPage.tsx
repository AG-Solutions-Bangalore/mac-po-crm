import { useRef, useState } from 'react'
import { ArrowLeft, FileDown, Loader2, Printer } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { generateReceiptPdf } from '@/lib/receipt-pdf'
import { usePoDetailQuery } from './hooks/usePo'

export function PoPurchaseSlipPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const slipRef = useRef<HTMLDivElement>(null)
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const { data: po, isLoading } = usePoDetailQuery(id ?? null)

  const handlePrint = useReactToPrint({
    contentRef: slipRef,
    documentTitle: po?.po_ref ? `Purchase-Slip-${po.po_ref}` : 'Purchase-Slip',
    pageStyle: '@page { margin: 12mm; }',
  })

  const orderedSubs = (po?.subs ?? []).filter(
    (s) =>
      s.po_sub_isOrder === 1 ||
      s.po_sub_isOrder === true ||
      String(s.po_sub_isOrder) === '1',
  )

  const totalOrderQty = orderedSubs.reduce(
    (acc, item) => acc + (Number(item.po_sub_order_qnty) || 0),
    0,
  )

  const handleDownloadPdf = async () => {
    if (!po || isGeneratingPdf) return
    setIsGeneratingPdf(true)
    try {
      await generateReceiptPdf({
        fileNameBase: po.po_ref
          ? `Purchase-Slip-${po.po_ref}`
          : `Purchase-Slip-${po.id}`,
        heading: 'PURCHASE SLIP',
        reference: po.po_ref || po.po_no || `PO #${po.id}`,
        dateLabel: `Date: ${formatDateDDMMYYYY(po.po_date)}`,
        statusLabel: `Status: ${po.po_status || po.status || 'Pending'}`,
        metaSections: [
          {
            title: 'Vendor Details',
            lines: [
              po.vendor_name || '—',
              ...(po.vendor_contact_name
                ? [
                    `Contact: ${String(po.vendor_contact_name)}${po.vendor_contact_mobile ? ` (${String(po.vendor_contact_mobile)})` : ''}`,
                  ]
                : []),
              ...(po.vendor_gst ? [`GST: ${String(po.vendor_gst)}`] : []),
              ...(po.vendor_state ? [`State: ${String(po.vendor_state)}`] : []),
            ],
          },
          {
            title: 'Order Reference',
            lines: [
              `Project Ref: ${po.project_ref || '—'}`,
              ...(po.year ? [`Financial Year: ${po.year}`] : []),
              `Remarks: ${po.po_remarks || '—'}`,
            ],
          },
        ],
        columns: [
          { header: 'Sl No', fraction: 0.08 },
          { header: 'Product Name', fraction: 0.42 },
          { header: 'Order Qty', align: 'right', fraction: 0.17 },
          { header: 'Received Qty', align: 'right', fraction: 0.17 },
          { header: 'Status', fraction: 0.16 },
        ],
        rows: orderedSubs.map((sub, idx) => [
          idx + 1,
          sub.product_name || `Product #${sub.po_sub_product_id}`,
          sub.po_sub_order_qnty ?? 0,
          sub.po_sub_received_qnty ?? 0,
          sub.po_sub_status || 'Pending',
        ]),
        totalRow: {
          label: 'Total Ordered Quantity',
          spanColumns: 2,
          cells: { 2: totalOrderQty },
        },
      })
    } catch {
      toast.error('Failed to download purchase slip PDF. Please try again.')
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  const actionsDisabled = isLoading || !po || isGeneratingPdf

  return (
    <div className="space-y-5">
      {/* Top bar — icon-only actions */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => navigate(id ? `/po/${id}` : '/po')}
            aria-label="Back to purchase order"
            title="Back"
            className="size-10 shrink-0 rounded-full bg-card"
          >
            <ArrowLeft className="size-[18px]" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight">
              Purchase Slip
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {po?.po_ref || po?.po_no || (id ? `PO #${id}` : '')}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void handleDownloadPdf()}
            disabled={actionsDisabled}
            aria-label="Download PDF"
            title="Download PDF"
            className="size-10 rounded-full bg-card"
          >
            {isGeneratingPdf ? (
              <Loader2 className="size-[18px] animate-spin" />
            ) : (
              <FileDown className="size-[18px]" />
            )}
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={() => handlePrint()}
            disabled={actionsDisabled}
            aria-label="Print purchase slip"
            title="Print"
            className="bg-brand-gradient size-10 rounded-full text-white shadow-md shadow-primary/20 hover:opacity-95"
          >
            <Printer className="size-[18px]" />
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin text-primary" />
          Loading purchase slip...
        </div>
      ) : !po ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Purchase order details could not be loaded.
        </div>
      ) : (
        <div
          ref={slipRef}
          className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xs print:border-none print:p-8 print:shadow-none sm:p-6"
        >
          {/* Slip Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <img
                src="/logo.png"
                alt="Mac PO CRM"
                className="size-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
              />
              <div>
                <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  Mac PO CRM
                </p>
                <h2 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
                  PURCHASE SLIP
                </h2>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold text-slate-900">
                {po.po_ref || po.po_no || `PO #${po.id}`}
              </p>
              <p className="mt-0.5 text-slate-600">
                Date: {formatDateDDMMYYYY(po.po_date)}
              </p>
              <p className="mt-0.5 text-slate-600">
                Status: {po.po_status || po.status || 'Pending'}
              </p>
            </div>
          </div>

          {/* Vendor & Project Meta */}
          <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="font-semibold tracking-wide text-slate-500 uppercase">
                Vendor Details
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {po.vendor_name || '—'}
              </p>
              {po.vendor_contact_name ? (
                <p className="mt-0.5 text-slate-600">
                  Contact: {String(po.vendor_contact_name)}
                  {po.vendor_contact_mobile
                    ? ` (${String(po.vendor_contact_mobile)})`
                    : ''}
                </p>
              ) : null}
              {po.vendor_gst ? (
                <p className="mt-0.5 text-slate-600">
                  GST: {String(po.vendor_gst)}
                </p>
              ) : null}
              {po.vendor_state ? (
                <p className="mt-0.5 text-slate-600">
                  State: {String(po.vendor_state)}
                </p>
              ) : null}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="font-semibold tracking-wide text-slate-500 uppercase">
                Order Reference
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                Project Ref: {po.project_ref || '—'}
              </p>
              {po.year ? (
                <p className="mt-0.5 text-slate-600">
                  Financial Year: {po.year}
                </p>
              ) : null}
              <p className="mt-1 text-slate-600">
                Remarks: {po.po_remarks || '—'}
              </p>
            </div>
          </div>

          {/* Items Table */}
          <div className="mt-5 overflow-x-auto rounded-lg border border-slate-200">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-slate-700">
                  <th className="px-3 py-2 font-semibold">Sl No</th>
                  <th className="px-3 py-2 font-semibold">Product Name</th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Order Qty
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Received Qty
                  </th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {orderedSubs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-slate-500"
                    >
                      No ordered items found.
                    </td>
                  </tr>
                ) : (
                  orderedSubs.map((sub, idx) => (
                    <tr key={sub.id ?? idx}>
                      <td className="px-3 py-2 tabular-nums text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 font-medium whitespace-nowrap text-slate-900">
                        {sub.product_name ||
                          `Product #${sub.po_sub_product_id}`}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                        {sub.po_sub_order_qnty ?? 0}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                        {sub.po_sub_received_qnty ?? 0}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {sub.po_sub_status || 'Pending'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {orderedSubs.length > 0 ? (
                <tfoot>
                  <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={2} className="px-3 py-2 text-right">
                      Total Ordered Quantity
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {totalOrderQty}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
