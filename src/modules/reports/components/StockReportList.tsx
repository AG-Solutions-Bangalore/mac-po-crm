import { cn } from '@/lib/utils'
import {
  computeReportTotals,
  formatReportCellValue,
  type DerivedReportColumn,
} from '@/lib/excel-download'
import type { RefObject } from 'react'

interface StockReportListProps {
  rows: Record<string, unknown>[]
  columns: DerivedReportColumn[]
  subtitle: string
  generatedOn: string
  /** Print container captured by react-to-print for the Print action. */
  printRef: RefObject<HTMLDivElement | null>
}

/**
 * Row ids that are never shown in the Stock report list.
 * Excel/PDF exports keep all columns.
 */
const HIDDEN_KEYS = new Set(['product_id'])

/**
 * Stock Report's own list component — kept independent from the PO / DC /
 * Stock Details lists on purpose, so a change here never affects the
 * other reports.
 */
export function StockReportList({
  rows,
  columns: allColumns,
  subtitle,
  generatedOn,
  printRef,
}: StockReportListProps) {
  const columns = allColumns.filter((col) => !HIDDEN_KEYS.has(col.key))
  const totals: Record<string, number> = computeReportTotals(
    rows,
    columns.map((col) => col.key),
  )
  const firstTotalIdx = columns.findIndex(
    (col) => totals[col.key] !== undefined,
  )

  return (
    <div
      ref={printRef}
      className="max-h-[55dvh] overflow-auto rounded-xl border border-border print:max-h-none print:overflow-visible print:rounded-none print:border-none print:p-2"
    >
      <div className="hidden border-b border-slate-200 pb-3 print:mb-3 print:block">
        <h2 className="text-base font-bold tracking-tight text-slate-900">
          PO STOCK REPORT
        </h2>
        <p className="text-xs text-slate-600">
          {subtitle} · Generated on {generatedOn}
        </p>
      </div>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted">
          <tr className="border-b border-border text-muted-foreground">
            <th className="px-4 py-3 text-center text-[11px] font-semibold tracking-wider uppercase">
              Sl No
            </th>
            {columns.map((col) => (
              <th
                key={col.key}
                className={cn(
                  'px-4 py-3 text-[11px] font-semibold tracking-wider whitespace-nowrap uppercase',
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
          {rows.map((row, idx) => (
            <tr
              key={idx}
              className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40"
            >
              <td className="px-4 py-3 text-center tabular-nums text-muted-foreground">
                {idx + 1}
              </td>
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={cn(
                    'px-4 py-3 whitespace-nowrap',
                    col.key === 'product_name' && 'font-medium text-foreground',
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
            <tr className="border-t border-border bg-muted/55 font-semibold">
              <td
                className="px-4 py-3 text-right"
                colSpan={firstTotalIdx + 1}
              >
                TOTAL
              </td>
              {columns.slice(firstTotalIdx).map((col) => (
                <td
                  key={col.key}
                  className="px-4 py-3 text-right tabular-nums"
                >
                  {totals[col.key] !== undefined ? totals[col.key] : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  )
}
