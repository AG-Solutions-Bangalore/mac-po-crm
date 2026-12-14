import { useState, type RefObject } from 'react'
import { Eye, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  computeReportTotals,
  formatReportCellValue,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { cn } from '@/lib/utils'
import type { ReportPreviewData } from '@/types/report'

interface StockDetailsReportListProps {
  data: ReportPreviewData
  /** Print container captured by react-to-print for the Print action. */
  printRef: RefObject<HTMLDivElement | null>
  /** Preview section scrolled into view by the View action. */
  sectionRef: RefObject<HTMLDivElement | null>
  onHide: () => void
}

/**
 * Row ids that are never shown in the Stock Details list.
 * Excel/PDF exports keep all columns.
 */
const HIDDEN_KEYS = new Set(['product_id'])

/**
 * Stock Details' own list component — kept independent from the PO / DC /
 * Stock lists on purpose, so a change here never affects the other
 * reports.
 */
export function StockDetailsReportList({
  data,
  printRef,
  sectionRef,
  onHide,
}: StockDetailsReportListProps) {
  const [generatedOn] = useState(() =>
    formatDateDDMMYYYY(new Date().toISOString()),
  )

  const columns = data.columns.filter((col) => !HIDDEN_KEYS.has(col.key))
  const totals: Record<string, number> = computeReportTotals(
    data.rows,
    columns.map((col) => col.key),
  )
  const firstTotalIdx = columns.findIndex(
    (col) => totals[col.key] !== undefined,
  )

  return (
    <section ref={sectionRef} className="scroll-mt-2 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <Eye className="size-4 shrink-0 text-primary" />
          <span>
            <span className="font-semibold text-foreground">
              Stock Details — Preview
            </span>{' '}
            · {data.subtitle} · {data.rows.length} record
            {data.rows.length === 1 ? '' : 's'}
          </span>
        </p>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Hide preview"
          title="Hide preview"
          onClick={onHide}
          className="size-8 rounded-full"
        >
          <X className="size-4" />
        </Button>
      </div>

      <div
        ref={printRef}
        className="rounded-2xl border border-border bg-card p-3.5 shadow-xs sm:p-5 print:border-none print:bg-white print:p-6 print:text-slate-900 print:shadow-none"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3 print:border-slate-200">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Mac PO CRM"
              className="size-9 rounded-lg border border-border bg-white object-contain p-0.5"
            />
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                Mac PO CRM
              </p>
              <h2 className="text-base font-bold tracking-tight">
                PO STOCK MONTHWISE REPORT
              </h2>
            </div>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>{data.subtitle}</p>
            <p className="mt-0.5">Generated on {generatedOn}</p>
          </div>
        </div>

        {data.rows.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No records found for the selected filters.
          </p>
        ) : (
          <div className="mt-4 max-h-[60dvh] overflow-auto rounded-xl border border-border print:max-h-none print:overflow-visible">
            <table className="w-full border-collapse text-left text-sm print:text-xs">
              <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted print:[&_th]:bg-slate-100">
                <tr className="border-b border-border text-muted-foreground print:border-slate-200 print:text-slate-700">
                  <th className="px-3 py-2.5 text-center text-[11px] font-semibold tracking-wider uppercase sm:px-4">
                    Sl No
                  </th>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn(
                        'px-3 py-2.5 text-[11px] font-semibold tracking-wider whitespace-nowrap uppercase sm:px-4',
                        col.align === 'center' && 'text-center',
                        col.align === 'right' && 'text-right',
                      )}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40 print:border-slate-200 print:hover:bg-transparent"
                  >
                    <td className="px-3 py-2.5 text-center tabular-nums text-muted-foreground sm:px-4 print:text-slate-500">
                      {idx + 1}
                    </td>
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-3 py-2.5 whitespace-nowrap sm:px-4',
                          col.align === 'center' && 'text-center',
                          col.align === 'right' && 'text-right tabular-nums',
                        )}
                      >
                        {formatReportCellValue(col.key, row[col.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {firstTotalIdx >= 0 ? (
                <tfoot>
                  <tr className="border-t border-border bg-muted/55 font-semibold print:border-slate-300 print:bg-slate-50">
                    <td
                      className="px-3 py-2.5 text-right sm:px-4"
                      colSpan={firstTotalIdx + 1}
                    >
                      TOTAL
                    </td>
                    {columns.slice(firstTotalIdx).map((col) => (
                      <td
                        key={col.key}
                        className="px-3 py-2.5 text-right tabular-nums sm:px-4"
                      >
                        {totals[col.key] !== undefined ? totals[col.key] : ''}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              ) : (
                <tfoot>
                  <tr className="border-t border-border bg-muted/55 font-semibold print:border-slate-300 print:bg-slate-50">
                    <td
                      colSpan={columns.length + 1}
                      className="px-3 py-2.5 sm:px-4"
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
    </section>
  )
}
