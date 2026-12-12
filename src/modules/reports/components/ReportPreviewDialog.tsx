import { useEffect, useRef, useState } from 'react'
import { Eye, FileDown, FileSpreadsheet, Loader2, Printer } from 'lucide-react'
import { useReactToPrint } from 'react-to-print'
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
import {
  computeReportTotals,
  downloadRowsAsExcel,
  formatReportCellValue,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { cn } from '@/lib/utils'
import type { ReportPreviewData } from '@/types/report'
import { generateReportPdf } from '../lib/report-pdf'

interface ReportPreviewDialogProps {
  data: ReportPreviewData | null
  open: boolean
  onOpenChange: (open: boolean) => void
  /** When true (Print button on the card), print once after opening. */
  autoPrint?: boolean
  onAutoPrintHandled?: () => void
}

const CELL_ALIGN = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
} as const

export function ReportPreviewDialog({
  data,
  open,
  onOpenChange,
  autoPrint = false,
  onAutoPrintHandled,
}: ReportPreviewDialogProps) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false)
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false)
  const autoPrintHandledRef = useRef(false)

  const handlePrint = useReactToPrint({
    contentRef: sheetRef,
    documentTitle: data ? data.fileNameBase : 'Report',
  })

  useEffect(() => {
    if (!open || !autoPrint || !data || data.rows.length === 0) return
    if (autoPrintHandledRef.current) return
    autoPrintHandledRef.current = true
    const timer = window.setTimeout(() => {
      handlePrint()
      onAutoPrintHandled?.()
    }, 350)
    return () => {
      window.clearTimeout(timer)
      autoPrintHandledRef.current = false
    }
    // handlePrint identity changes per render; run once per open/data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoPrint, data])

  const [generatedOn] = useState(() =>
    formatDateDDMMYYYY(new Date().toISOString()),
  )

  const totals = data
    ? computeReportTotals(data.rows, data.columns.map((c) => c.key))
    : {}
  const totalKeys = Object.keys(totals)
  const firstTotalIdx = data
    ? data.columns.findIndex((c) => totals[c.key] !== undefined)
    : -1
  const busy = isDownloadingExcel || isGeneratingPdf
  const empty = !data || data.rows.length === 0

  const handleDownloadExcel = async () => {
    if (!data || busy) return
    setIsDownloadingExcel(true)
    try {
      const result = await downloadRowsAsExcel({
        fileNameBase: data.fileNameBase,
        sheetName: data.sheetTitle,
        rows: data.rows,
        columns: data.columns.map((c) => ({ header: c.header, key: c.key })),
        title: data.sheetTitle,
        subtitle: data.subtitle,
      })
      toast.success(
        `${data.title} downloaded (${result.fileName}) — ${result.rowCount} record${result.rowCount === 1 ? '' : 's'}.`,
      )
    } catch {
      toast.error(`Failed to download ${data.title} Excel. Please try again.`)
    } finally {
      setIsDownloadingExcel(false)
    }
  }

  const handleDownloadPdf = async () => {
    if (!data || busy) return
    setIsGeneratingPdf(true)
    try {
      await generateReportPdf(data)
      toast.success(`${data.title} PDF downloaded.`)
    } catch {
      toast.error(`Failed to download ${data.title} PDF. Please try again.`)
    } finally {
      setIsGeneratingPdf(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] flex-col overflow-hidden sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="size-5 text-primary" />
            {data ? `${data.title} — Preview` : 'Report Preview'}
          </DialogTitle>
          <DialogDescription>
            {data
              ? `${data.subtitle} · ${data.rows.length} record${data.rows.length === 1 ? '' : 's'}`
              : 'No report loaded.'}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-auto">
          <div
            ref={sheetRef}
            className="rounded-xl border border-slate-200 bg-white p-3.5 text-slate-900 shadow-xs print:border-none print:p-6 print:shadow-none sm:p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3">
                <img
                  src="/logo.png"
                  alt="Mac PO CRM"
                  className="size-9 rounded-lg border border-slate-200 bg-white object-contain p-0.5"
                />
                <div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase">
                    Mac PO CRM
                  </p>
                  <h2 className="text-base font-bold tracking-tight text-slate-900">
                    {data ? data.sheetTitle.toUpperCase() : 'REPORT'}
                  </h2>
                </div>
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>{data ? data.subtitle : ''}</p>
                <p className="mt-0.5 text-slate-500">
                  Generated on {generatedOn}
                </p>
              </div>
            </div>

            {empty ? (
              <p className="py-10 text-center text-sm text-slate-500">
                No records found for the selected filters.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-slate-700">
                      <th className="px-3 py-2 text-center font-semibold whitespace-nowrap">
                        Sl No
                      </th>
                      {data.columns.map((col) => (
                        <th
                          key={col.key}
                          className={cn(
                            'px-3 py-2 font-semibold whitespace-nowrap',
                            CELL_ALIGN[col.align],
                          )}
                        >
                          {col.header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.rows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 text-center tabular-nums text-slate-500">
                          {idx + 1}
                        </td>
                        {data.columns.map((col) => (
                          <td
                            key={col.key}
                            className={cn(
                              'px-3 py-2 whitespace-nowrap text-slate-700',
                              CELL_ALIGN[col.align],
                              col.align === 'right' && 'tabular-nums',
                            )}
                          >
                            {formatReportCellValue(col.key, row[col.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {totalKeys.length > 0 ? (
                    <tfoot>
                      <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
                        <td
                          className="px-3 py-2 text-right"
                          colSpan={firstTotalIdx + 1}
                        >
                          TOTAL
                        </td>
                        {data.columns
                          .slice(firstTotalIdx)
                          .map((col) => (
                            <td
                              key={col.key}
                              className="px-3 py-2 text-right tabular-nums"
                            >
                              {totals[col.key] !== undefined
                                ? totals[col.key]
                                : ''}
                            </td>
                          ))}
                      </tr>
                    </tfoot>
                  ) : (
                    <tfoot>
                      <tr className="border-t border-slate-300 bg-slate-50 font-semibold text-slate-900">
                        <td
                          colSpan={data.columns.length + 1}
                          className="px-3 py-2 text-left"
                        >
                          Total Records: {data.rows.length}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="shrink-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleDownloadExcel()}
            disabled={empty || busy}
            className="gap-2"
          >
            {isDownloadingExcel ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )}
            {isDownloadingExcel ? 'Preparing Excel...' : 'Download Excel'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleDownloadPdf()}
            disabled={empty || busy}
            className="gap-2"
          >
            {isGeneratingPdf ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileDown className="size-4" />
            )}
            {isGeneratingPdf ? 'Preparing PDF...' : 'Download PDF'}
          </Button>
          <Button
            type="button"
            onClick={() => handlePrint()}
            disabled={empty || busy}
            className="bg-brand-gradient gap-2 text-white hover:opacity-95"
          >
            <Printer className="size-4" />
            Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
