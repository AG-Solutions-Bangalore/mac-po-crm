import { useRef, useState } from 'react'
import { ArrowLeft, FileDown, Loader2, Printer } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { generateReceiptPdf } from '@/lib/receipt-pdf'
import { useDcDetailQuery } from './hooks/useDc'

export function DcChallanPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const slipRef = useRef<HTMLDivElement>(null)
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const { data: dc, isLoading } = useDcDetailQuery(id ?? null)

  const handlePrint = useReactToPrint({
    contentRef: slipRef,
    documentTitle: dc?.dc_ref ? `Delivery-Challan-${dc.dc_ref}` : 'Delivery-Challan',
    pageStyle: '@page { margin: 12mm; }',
  })

  const subs = dc?.subs ?? []
  const totalQty = subs.reduce(
    (acc, item) => acc + (Number(item.dc_sub_qnty) || 0),
    0,
  )
  const fieldTeamName =
    dc?.field_name || dc?.sales_name || `Member #${dc?.dc_sales_id ?? '—'}`

  const handleDownloadPdf = async () => {
    if (!dc || isGeneratingPdf) return
    setIsGeneratingPdf(true)
    try {
      await generateReceiptPdf({
        fileNameBase: dc.dc_ref
          ? `Delivery-Challan-${dc.dc_ref}`
          : `Delivery-Challan-${dc.id}`,
        heading: 'DELIVERY CHALLAN',
        reference: dc.dc_ref || dc.dc_no || `DC #${dc.id}`,
        dateLabel: `Date: ${formatDateDDMMYYYY(dc.dc_date)}`,
        statusLabel: `Status: ${dc.dc_status || dc.status || 'Pending'}`,
        metaSections: [
          {
            title: 'Field Team Details',
            lines: [
              fieldTeamName,
              ...(dc.field_mobile || dc.sales_mobile
                ? [`Mobile: ${dc.field_mobile || dc.sales_mobile}`]
                : []),
              `Project: ${dc.project_ref || '—'}`,
            ],
          },
          {
            title: 'DC Reference',
            lines: [
              `Project Ref: ${dc.project_ref || '—'}`,
              ...(dc.year ? [`Financial Year: ${dc.year}`] : []),
              `Remarks: ${dc.dc_remarks || '—'}`,
            ],
          },
        ],
        columns: [
          { header: 'Sl No', fraction: 0.1 },
          { header: 'Product Name', fraction: 0.5 },
          { header: 'Quantity', align: 'right', fraction: 0.2 },
          { header: 'Status', fraction: 0.2 },
        ],
        rows: subs.map((sub, idx) => [
          idx + 1,
          sub.product_name || `Product #${sub.dc_sub_product_id}`,
          sub.dc_sub_qnty ?? 0,
          sub.dc_sub_status || 'Pending',
        ]),
        totalRow: {
          label: 'Total Quantity',
          spanColumns: 2,
          cells: { 2: totalQty },
        },
      })
    } catch {
      toast.error('Failed to download delivery challan PDF. Please try again.')
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  const actionsDisabled = isLoading || !dc || isGeneratingPdf

  return (
    <div className="space-y-5">
      {/* Top bar — icon-only actions */}
      <div className="flex items-center justify-between gap-3 print:hidden">
        <div className="flex min-w-0 items-center gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => navigate(id ? `/dc/${id}` : '/dc')}
            aria-label="Back to delivery challan"
            title="Back"
            className="size-10 shrink-0 rounded-full bg-card"
          >
            <ArrowLeft className="size-[18px]" />
          </Button>
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight">
              Delivery Challan
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              {dc?.dc_ref || dc?.dc_no || (id ? `DC #${id}` : '')}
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
            aria-label="Print delivery challan"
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
          Loading delivery challan...
        </div>
      ) : !dc ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Delivery challan details could not be loaded.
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
                  DELIVERY CHALLAN
                </h2>
              </div>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold text-slate-900">
                {dc.dc_ref || dc.dc_no || `DC #${dc.id}`}
              </p>
              <p className="mt-0.5 text-slate-600">
                Date: {formatDateDDMMYYYY(dc.dc_date)}
              </p>
              <p className="mt-0.5 text-slate-600">
                Status: {dc.dc_status || dc.status || 'Pending'}
              </p>
            </div>
          </div>

          {/* Field Team & Project Meta */}
          <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="font-semibold tracking-wide text-slate-500 uppercase">
                Field Team Details
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {fieldTeamName}
              </p>
              {dc.field_mobile || dc.sales_mobile ? (
                <p className="mt-0.5 text-slate-600">
                  Mobile: {dc.field_mobile || dc.sales_mobile}
                </p>
              ) : null}
              <p className="mt-0.5 text-slate-600">
                Project: {dc.project_ref || '—'}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3">
              <p className="font-semibold tracking-wide text-slate-500 uppercase">
                DC Reference
              </p>
              <p className="mt-1 text-sm font-semibold text-slate-900">
                Project Ref: {dc.project_ref || '—'}
              </p>
              {dc.year ? (
                <p className="mt-0.5 text-slate-600">
                  Financial Year: {dc.year}
                </p>
              ) : null}
              <p className="mt-0.5 text-slate-600">
                Remarks: {dc.dc_remarks || '—'}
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
                    Quantity
                  </th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {subs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-6 text-center text-slate-500"
                    >
                      No items in this delivery challan.
                    </td>
                  </tr>
                ) : (
                  subs.map((sub, idx) => (
                    <tr key={sub.id ?? idx}>
                      <td className="px-3 py-2 tabular-nums text-slate-600">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-2 font-medium whitespace-nowrap text-slate-900">
                        {sub.product_name ||
                          `Product #${sub.dc_sub_product_id}`}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums text-slate-900">
                        {sub.dc_sub_qnty ?? 0}
                      </td>
                      <td className="px-3 py-2 text-slate-600">
                        {sub.dc_sub_status || 'Pending'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {subs.length > 0 ? (
                <tfoot>
                  <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
                    <td colSpan={2} className="px-3 py-2 text-right">
                      Total Quantity
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {totalQty}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>

          {/* Signature */}
          <div className="mt-10 flex justify-end">
            <div className="w-48 text-center text-xs text-slate-500">
              <div className="border-t border-slate-300 pt-1.5">
                Authorised Signature
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
