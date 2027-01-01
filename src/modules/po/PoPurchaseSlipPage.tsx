import { /* Fragment, */ useMemo, useState } from 'react'
import { ArrowLeft, FileDown, Loader2, Printer } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  buildPurchaseSlipModel,
  formatSlipAmount,
  // formatSlipPercent,
  generatePurchaseSlipPdf,
} from '@/lib/purchase-slip-pdf'
import { useCompanyDetailsQuery, usePoDetailQuery, usePoProductsQuery } from './hooks/usePo'

export function PoPurchaseSlipPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const { data: po, isLoading: isPoLoading } = usePoDetailQuery(id ?? null)
  const companyQuery = useCompanyDetailsQuery()

  const productsQuery = usePoProductsQuery()
  const slip = useMemo(
    () => (po ? buildPurchaseSlipModel(po, companyQuery.data ?? null, productsQuery.data) : null),
    [po, companyQuery.data, productsQuery.data],
  )

  const isLoading = isPoLoading || companyQuery.isLoading || productsQuery.isLoading

  const handlePdf = async (action: 'download' | 'print') => {
    if (!slip || !po || isGeneratingPdf) return

    const printTab = action === 'print' ? window.open('about:blank', '_blank') : null
    if (action === 'print' && !printTab) {
      toast.error('Allow pop-ups to print, or download the PDF and print it.')
      return
    }
    if (printTab) {
      printTab.opener = null
      printTab.document.title = 'Purchase Slip'
      printTab.document.body.textContent = 'Preparing purchase slip…'
    }

    setIsGeneratingPdf(true)
    try {
      const { doc, fileName } = await generatePurchaseSlipPdf(
        slip,
        po.po_ref ? `Purchase-Slip-${po.po_ref}` : `Purchase-Slip-${po.id}`,
      )

      if (!printTab) {
        doc.save(fileName)
        return
      }
      if (printTab.closed) return

      doc.autoPrint()
      const url = URL.createObjectURL(doc.output('blob'))
      try {
        printTab.location.replace(url)
      } catch (error) {
        URL.revokeObjectURL(url)
        throw error
      }
      const cleanup = window.setInterval(() => {
        if (!printTab.closed) return
        URL.revokeObjectURL(url)
        window.clearInterval(cleanup)
      }, 1000)
    } catch {
      printTab?.close()
      toast.error(`Failed to ${action} the purchase slip. Please try again.`)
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
            onClick={() => void handlePdf('download')}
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
            onClick={() => void handlePdf('print')}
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
        <div className="mx-auto w-full max-w-[860px] border border-slate-400 bg-white text-[11px] leading-5 text-slate-800 shadow-xs print:max-w-none print:shadow-none">
          {/* Header — logo | company details | document title */}
          <div className="grid grid-cols-[72px_minmax(0,1fr)] sm:grid-cols-[104px_minmax(0,1fr)_auto]">
            <div className="flex items-center justify-center border-r border-slate-400 p-3">
              <img
                src="/logo.png"
                alt="Company logo"
                className="h-14 w-auto max-w-full object-contain"
              />
            </div>
            <div className="min-w-0 px-3 py-3 sm:px-4">
              <p className="text-[15px] leading-5 font-bold tracking-tight text-slate-900">
                {slip.company.name}
              </p>
              {slip.company.address ? (
                <p className="mt-1 text-[11px] leading-4 whitespace-pre-line text-slate-600">
                  {slip.company.address}
                </p>
              ) : null}
              {slip.company.gstin ? (
                <p className="mt-1 font-bold text-slate-900">
                  GSTIN {slip.company.gstin}
                </p>
              ) : null}
            </div>
            <div className="col-span-2 flex items-center justify-end border-t border-slate-400 px-4 py-3 sm:col-span-1 sm:border-t-0 sm:border-l sm:border-slate-400">
              <h2 className="shrink-0 text-right font-serif text-[28px] leading-[1.05] font-bold tracking-tight whitespace-nowrap text-slate-900 uppercase sm:text-[30px]">
                Purchase
                <br />
                Order
              </h2>
            </div>
          </div>

          {/* PO meta */}
          <div className="grid grid-cols-1 border-t border-slate-400 sm:grid-cols-[1.45fr_1fr]">
            <div className="space-y-1 px-3 py-3 sm:border-r sm:border-slate-400 sm:px-4">
              <div className="grid grid-cols-[132px_1fr] gap-2">
                <span className="text-slate-700">Purchase Order#</span>
                <span className="font-semibold text-slate-900">
                  : {slip.poNumber}
                </span>
              </div>
              <div className="grid grid-cols-[132px_1fr] gap-2">
                <span className="text-slate-700">Date</span>
                <span className="font-semibold text-slate-900">
                  : {slip.poDate}
                </span>
              </div>
              <div className="grid grid-cols-[132px_1fr] gap-2">
                <span className="text-slate-700">Ref#</span>
                <span className="font-semibold text-slate-900">
                  : {slip.refNumber}
                </span>
              </div>
            </div>
            <div className="border-t border-slate-400 px-3 py-3 sm:border-t-0 sm:px-4">
              <div className="grid grid-cols-[105px_1fr] gap-2">
                <span className="text-slate-700">Place Of Supply</span>
                <span className="font-semibold text-slate-900">
                  : {slip.placeOfSupply}
                </span>
              </div>
            </div>
          </div>

          {/* Vendor address / Deliver To */}
          <div className="grid grid-cols-1 border-t border-slate-400 sm:grid-cols-2">
            <div className="sm:border-r sm:border-slate-400">
              <div className="border-b border-slate-400 bg-slate-100 px-3.5 py-1.5 text-[11px] font-bold text-slate-900 sm:px-4">
                Vendor Address
              </div>
              <div className="min-h-[104px] space-y-0.5 px-3.5 py-2.5 sm:px-4">
                <p className="text-[13px] leading-5 font-bold text-blue-800">
                  {slip.vendor.name}
                </p>
                {slip.vendor.address ? (
                  <p className="whitespace-pre-line text-slate-700">
                    {slip.vendor.address}
                  </p>
                ) : null}
                {slip.vendor.contact ? (
                  <p className="text-slate-600">
                    Contact: {slip.vendor.contact}
                  </p>
                ) : null}
                {slip.vendor.gstin ? (
                  <p className="font-bold text-slate-900">
                    GSTIN {slip.vendor.gstin}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="border-t border-slate-400 sm:border-t-0">
              <div className="border-b border-slate-400 bg-slate-100 px-3.5 py-1.5 text-[11px] font-bold text-slate-900 sm:px-4">
                Deliver To
              </div>
              <div className="min-h-[104px] space-y-0.5 px-3.5 py-2.5 sm:px-4">
                <p className="text-[13px] leading-5 font-bold text-slate-900">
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
            <table className="w-full min-w-[820px] border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 text-slate-900">
                  <th
                    rowSpan={2}
                    className="w-9 border-r border-b border-slate-400 px-2 py-2 text-center font-bold"
                  >
                    #
                  </th>
                  <th
                    rowSpan={2}
                    className="border-r border-b border-slate-400 px-2.5 py-2 text-left font-bold"
                  >
                    Item &amp; Description
                  </th>
                  <th
                    rowSpan={2}
                    className="w-20 border-r border-b border-slate-400 px-2 py-2 text-center font-bold"
                  >
                    HSN/SAC
                  </th>
                  <th
                    rowSpan={2}
                    className="w-16 border-r border-b border-slate-400 px-2 py-2 text-right font-bold"
                  >
                    Qty
                  </th>
                  <th
                    rowSpan={2}
                    className="w-20 border-r border-b border-slate-400 px-2 py-2 text-right font-bold"
                  >
                    Rate
                  </th>
                  {/* {['CGST', 'SGST', 'IGST'].map((tax) => (
                    <th
                      key={tax}
                      colSpan={2}
                      className="border-r border-b border-slate-400 px-2 py-1.5 text-center font-bold"
                    >
                      {tax}
                    </th>
                  ))} */}
                  <th
                    rowSpan={2}
                    className="w-24 border-b border-slate-400 px-2 py-2 text-right font-bold"
                  >
                    Amount
                  </th>
                </tr>
                {/* <tr className="bg-slate-100 text-slate-900">
                  {['CGST', 'SGST', 'IGST'].map((tax) => (
                    <Fragment key={tax}>
                      <th className="w-11 border-r border-b border-slate-400 px-1 py-1 text-center font-bold">%</th>
                      <th className="w-14 border-r border-b border-slate-400 px-1 py-1 text-center font-bold">Amt</th>
                    </Fragment>
                  ))}
                </tr> */}
              </thead>
              <tbody>
                {slip.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6 /* 12 with CGST, SGST, IGST columns */}
                      className="border-b border-slate-400 px-3 py-6 text-center text-slate-500"
                    >
                      No ordered items found.
                    </td>
                  </tr>
                ) : (
                  slip.items.map((item) => (
                    <tr key={item.key} className="align-top">
                      <td className="border-r border-b border-slate-400 px-2 py-2 text-center tabular-nums text-slate-700">
                        {item.index}
                      </td>
                      <td className="border-r border-b border-slate-400 px-2.5 py-2">
                        <p className="font-semibold text-slate-900">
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
                      {/* {[
                        ['CGST', item.cgstRate, item.cgstAmount],
                        ['SGST', item.sgstRate, item.sgstAmount],
                        ['IGST', item.igstRate, item.igstAmount],
                      ].map(([label, rate, amount]) => (
                        <Fragment key={label}>
                          <td className="border-r border-b border-slate-400 px-1 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipPercent(Number(rate))}%
                          </td>
                          <td className="border-r border-b border-slate-400 px-1 py-2 text-right tabular-nums text-slate-700">
                            {formatSlipAmount(Number(amount))}
                          </td>
                        </Fragment>
                      ))} */}
                      <td className="border-b border-slate-400 px-2 py-2 text-right tabular-nums text-slate-900">
                        {formatSlipAmount(item.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Totals — inside the grid, right side */}
          <div className="grid grid-cols-1 border-t border-slate-400 sm:grid-cols-[59%_1fr]">
            <div className="hidden min-h-[116px] sm:block sm:border-r sm:border-slate-400" />
            <div className="px-4 py-3">
              <div className="space-y-1">
                <div className="flex items-baseline justify-between gap-4">
                  <span className="flex-1 text-right text-slate-700">
                    Sub Total
                  </span>
                  <span className="w-24 text-right tabular-nums text-slate-900">
                    {formatSlipAmount(slip.subTotal)}
                  </span>
                </div>
                {slip.discountRate > 0 ? (
                  <>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="flex-1 text-right text-slate-700">
                        {slip.discountLabel}
                      </span>
                      <span className="w-24 text-right tabular-nums text-slate-900">
                        -{formatSlipAmount(slip.discountAmount)}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="flex-1 text-right text-slate-700">
                        Taxable Amount
                      </span>
                      <span className="w-24 text-right tabular-nums text-slate-900">
                        {formatSlipAmount(slip.taxableAmount)}
                      </span>
                    </div>
                  </>
                ) : null}
                {[
                  [slip.cgstLabel, slip.cgstTotal],
                  [slip.sgstLabel, slip.sgstTotal],
                  [slip.igstLabel, slip.igstTotal],
                ].map(([label, total]) => (
                  <div key={label} className="flex items-baseline justify-between gap-4">
                    <span className="flex-1 text-right text-slate-700">{label}</span>
                    <span className="w-24 text-right tabular-nums text-slate-900">
                      {formatSlipAmount(Number(total))}
                    </span>
                  </div>
                ))}
                <div className="flex items-baseline justify-between gap-4 border-t border-slate-300 pt-1.5 text-xs font-bold text-slate-900">
                  <span className="flex-1 text-right">Total</span>
                  <span className="w-24 text-right tabular-nums">
                    ₹{formatSlipAmount(slip.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Signature */}
          <div className="flex justify-end border-t border-slate-400 px-4 pt-12 pb-4 sm:px-6">
            <div className="w-56 border-t border-slate-400 pt-1.5 text-right text-[11px] text-slate-500">
              Authorised Signatory
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
