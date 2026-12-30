import { useMemo, useRef, useState } from 'react'
import { ArrowLeft, FileDown, Loader2, Printer } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useReactToPrint } from 'react-to-print'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  buildPurchaseSlipModel,
  formatSlipAmount,
  formatSlipPercent,
  generatePurchaseSlipPdf,
} from '@/lib/purchase-slip-pdf'
import { useCompanyDetailsQuery, usePoDetailQuery } from './hooks/usePo'

export function PoPurchaseSlipPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const slipRef = useRef<HTMLDivElement>(null)
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const { data: po, isLoading: isPoLoading } = usePoDetailQuery(id ?? null)
  const companyQuery = useCompanyDetailsQuery()

  const slip = useMemo(
    () => (po ? buildPurchaseSlipModel(po, companyQuery.data ?? null) : null),
    [po, companyQuery.data],
  )

  const isLoading = isPoLoading || companyQuery.isLoading

  const handlePrint = useReactToPrint({
    contentRef: slipRef,
    documentTitle: po?.po_ref ? `Purchase-Slip-${po.po_ref}` : 'Purchase-Slip',
    pageStyle: '@page { margin: 12mm; }',
  })

  const handleDownloadPdf = async () => {
    if (!slip || !po || isGeneratingPdf) return
    setIsGeneratingPdf(true)
    try {
      await generatePurchaseSlipPdf(
        slip,
        po.po_ref ? `Purchase-Slip-${po.po_ref}` : `Purchase-Slip-${po.id}`,
      )
    } catch {
      toast.error('Failed to download purchase slip PDF. Please try again.')
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  const actionsDisabled = isLoading || !slip || isGeneratingPdf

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
      ) : !slip ? (
        <div className="py-16 text-center text-sm text-muted-foreground">
          Purchase order details could not be loaded.
        </div>
      ) : (
        <div
          ref={slipRef}
          className="mx-auto w-full max-w-[860px] rounded-xl border border-slate-400 bg-white text-[11px] leading-5 text-slate-800 shadow-xs print:max-w-none print:rounded-none print:shadow-none"
        >
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <img
                src="/logo.png"
                alt="Company logo"
                className="h-14 w-auto max-w-[120px] shrink-0 object-contain"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-tight text-slate-900">
                  {slip.company.name}
                </p>
                {slip.company.address ? (
                  <p className="mt-0.5 max-w-[360px] text-[11px] leading-4.5 whitespace-pre-line text-slate-600">
                    {slip.company.address}
                  </p>
                ) : null}
                {slip.company.gstin ? (
                  <p className="mt-0.5 font-bold text-slate-900">
                    GSTIN {slip.company.gstin}
                  </p>
                ) : null}
              </div>
            </div>
            <h2 className="ml-auto text-right font-serif text-2xl leading-tight font-bold tracking-wide text-slate-900 uppercase sm:text-3xl">
              Purchase
              <br />
              Order
            </h2>
          </div>

          {/* PO meta */}
          <div className="grid grid-cols-1 border-t border-slate-400 sm:grid-cols-[1.4fr_1fr]">
            <div className="space-y-1 px-4 py-3 sm:border-r sm:border-slate-400">
              <div className="grid grid-cols-[128px_1fr] gap-2">
                <span className="font-semibold text-slate-700">
                  Purchase Order#
                </span>
                <span className="font-semibold text-slate-900">
                  : {slip.poNumber}
                </span>
              </div>
              <div className="grid grid-cols-[128px_1fr] gap-2">
                <span className="font-semibold text-slate-700">Date</span>
                <span className="font-semibold text-slate-900">
                  : {slip.poDate}
                </span>
              </div>
              <div className="grid grid-cols-[128px_1fr] gap-2">
                <span className="font-semibold text-slate-700">Ref#</span>
                <span className="font-semibold text-slate-900">
                  : {slip.refNumber}
                </span>
              </div>
            </div>
            <div className="border-t border-slate-400 px-4 py-3 sm:border-t-0 sm:border-l sm:border-slate-400">
              <div className="grid grid-cols-[110px_1fr] gap-2">
                <span className="font-semibold text-slate-700">
                  Place Of Supply
                </span>
                <span className="font-semibold text-slate-900">
                  : {slip.placeOfSupply}
                </span>
              </div>
            </div>
          </div>

          {/* Vendor address / Deliver To */}
          <div className="grid grid-cols-1 border-t border-slate-400 sm:grid-cols-2">
            <div className="sm:border-r sm:border-slate-400">
              <div className="border-b border-slate-400 px-4 py-1.5 text-[11px] font-bold tracking-wide text-slate-900 uppercase">
                Vendor Address
              </div>
              <div className="space-y-0.5 px-4 py-2.5">
                <p className="font-semibold text-slate-900">
                  {slip.vendor.name}
                </p>
                {slip.vendor.address ? (
                  <p className="whitespace-pre-line text-slate-700">
                    {slip.vendor.address}
                  </p>
                ) : null}
                {slip.vendor.contact ? (
                  <p className="text-slate-700">Contact: {slip.vendor.contact}</p>
                ) : null}
                {slip.vendor.gstin ? (
                  <p className="font-bold text-slate-900">
                    GSTIN {slip.vendor.gstin}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="border-t border-slate-400 sm:border-t-0 sm:border-l sm:border-slate-400">
              <div className="border-b border-slate-400 px-4 py-1.5 text-[11px] font-bold tracking-wide text-slate-900 uppercase">
                Deliver To
              </div>
              <div className="space-y-0.5 px-4 py-2.5">
                <p className="font-semibold text-slate-900">
                  {slip.deliverTo.name}
                </p>
                {slip.deliverTo.address ? (
                  <p className="whitespace-pre-line text-slate-700">
                    {slip.deliverTo.address}
                  </p>
                ) : null}
                {slip.deliverTo.gstin ? (
                  <p className="font-bold text-slate-900">
                    GSTIN {slip.deliverTo.gstin}
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {/* Items table */}
          <div className="overflow-x-auto border-t border-slate-400">
            <table className="w-full min-w-[640px] border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-50 text-slate-900">
                  <th
                    rowSpan={2}
                    className="w-8 border-r border-b border-slate-400 px-2 py-1.5 text-center font-bold"
                  >
                    #
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-b border-slate-400 px-2 py-1.5 text-left font-bold"
                  >
                    Item &amp; Description
                  </th>
                  <th
                    rowSpan={2}
                    className="w-20 border-r border-b border-slate-400 px-2 py-1.5 text-left font-bold"
                  >
                    HSN/SAC
                  </th>
                  <th
                    rowSpan={2}
                    className="w-16 border-r border-b border-slate-400 px-2 py-1.5 text-right font-bold"
                  >
                    Qty
                  </th>
                  <th
                    rowSpan={2}
                    className="w-24 border-r border-b border-slate-400 px-2 py-1.5 text-right font-bold"
                  >
                    Rate
                  </th>
                  {slip.isInterState ? (
                    <th
                      colSpan={2}
                      className="border-r border-b border-slate-400 px-2 py-1 text-center font-bold"
                    >
                      IGST
                    </th>
                  ) : (
                    <>
                      <th
                        colSpan={2}
                        className="border-r border-b border-slate-400 px-2 py-1 text-center font-bold"
                      >
                        CGST
                      </th>
                      <th
                        colSpan={2}
                        className="border-r border-b border-slate-400 px-2 py-1 text-center font-bold"
                      >
                        SGST
                      </th>
                    </>
                  )}
                  <th
                    rowSpan={2}
                    className="w-24 border-b border-slate-400 px-2 py-1.5 text-right font-bold"
                  >
                    Amount
                  </th>
                </tr>
                <tr className="bg-slate-50 text-slate-900">
                  {slip.isInterState ? (
                    <>
                      <th className="w-16 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        %
                      </th>
                      <th className="w-20 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        Amt
                      </th>
                    </>
                  ) : (
                    <>
                      <th className="w-14 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        %
                      </th>
                      <th className="w-20 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        Amt
                      </th>
                      <th className="w-14 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        %
                      </th>
                      <th className="w-20 border-r border-b border-slate-400 px-2 py-1 text-right font-bold">
                        Amt
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {slip.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={slip.isInterState ? 8 : 10}
                      className="border-b border-slate-400 px-3 py-6 text-center text-slate-500"
                    >
                      No ordered items found.
                    </td>
                  </tr>
                ) : (
                  slip.items.map((item) => (
                    <tr key={item.key} className="align-top">
                      <td className="border-r border-b border-slate-400 px-2 py-2 text-center tabular-nums text-slate-600">
                        {item.index}
                      </td>
                      <td className="border-r border-b border-slate-400 px-2 py-2">
                        <p className="font-medium text-slate-900">
                          {item.name}
                        </p>
                        {item.meta ? (
                          <p className="text-[10px] text-slate-500">
                            {item.meta}
                          </p>
                        ) : null}
                        {item.remark ? (
                          <p className="text-[10px] text-slate-500">
                            Remark: {item.remark}
                          </p>
                        ) : null}
                      </td>
                      <td className="border-r border-b border-slate-400 px-2 py-2 text-slate-700">
                        {item.hsnSac}
                      </td>
                      <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                        {item.qtyDisplay}
                      </td>
                      <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                        {formatSlipAmount(item.rate)}
                      </td>
                      {slip.isInterState ? (
                        <>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipPercent(item.igstRate)}%
                          </td>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipAmount(item.igstAmount)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipPercent(item.cgstRate)}%
                          </td>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipAmount(item.cgstAmount)}
                          </td>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipPercent(item.sgstRate)}%
                          </td>
                          <td className="border-r border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipAmount(item.sgstAmount)}
                          </td>
                        </>
                      )}
                      <td className="border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-900">
                        {formatSlipAmount(item.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex">
            <div className="hidden flex-1 sm:block" />
            <div className="w-full px-4 py-3 sm:w-1/2 sm:border-l sm:border-slate-400">
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-slate-700">Sub Total</span>
                  <span className="tabular-nums text-slate-900">
                    {formatSlipAmount(slip.subTotal)}
                  </span>
                </div>
                {slip.isInterState ? (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-700">{slip.igstLabel}</span>
                    <span className="tabular-nums text-slate-900">
                      {formatSlipAmount(slip.igstTotal)}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-700">{slip.cgstLabel}</span>
                      <span className="tabular-nums text-slate-900">
                        {formatSlipAmount(slip.cgstTotal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-slate-700">{slip.sgstLabel}</span>
                      <span className="tabular-nums text-slate-900">
                        {formatSlipAmount(slip.sgstTotal)}
                      </span>
                    </div>
                  </>
                )}
                <div className="flex items-center justify-between gap-4 border-t border-slate-300 pt-1.5 text-sm font-bold">
                  <span>Total</span>
                  <span className="tabular-nums">
                    ₹{formatSlipAmount(slip.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Signature */}
          <div className="flex justify-end px-4 pt-10 pb-4 sm:px-8">
            <div className="w-52 border-t border-slate-400 pt-1 text-center text-[11px] text-slate-500">
              Authorised Signature
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
