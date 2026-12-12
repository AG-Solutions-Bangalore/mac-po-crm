import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  BarChart3,
  Boxes,
  ClipboardList,
  Eye,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Package,
  Printer,
  Truck,
  Warehouse,
} from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import {
  computeReportTotals,
  deriveReportColumns,
  downloadRowsAsExcel,
  formatReportCellValue,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { isValidISODate } from '@/lib/validation'
import { getApiErrorMessage } from '@/lib/api-response'
import { cn } from '@/lib/utils'
import { useFieldTeamQuery } from '@/modules/dc'
import { useActiveVendorsQuery } from '@/modules/po'
import { reportApi } from './api/reportApi'
import { useActiveProductsQuery } from './hooks/useReports'
import { ReportPreviewDialog } from './components/ReportPreviewDialog'
import { generateReportPdf } from './lib/report-pdf'
import type { ReportKind, ReportPreviewData } from '@/types/report'

type ReportAction = 'view' | 'excel' | 'print' | 'pdf'

const REPORT_META: Record<
  ReportKind,
  { title: string; sheetTitle: string; icon: typeof ClipboardList }
> = {
  po: { title: 'PO Report', sheetTitle: 'Purchase Order Report', icon: ClipboardList },
  dc: { title: 'DC Report', sheetTitle: 'Delivery Challan Report', icon: Truck },
  stock: { title: 'Stock Report', sheetTitle: 'PO Stock Report', icon: Boxes },
  'stock-details': {
    title: 'Stock Details',
    sheetTitle: 'PO Stock Monthwise Report',
    icon: Warehouse,
  },
}

function kindFromPath(pathname: string): ReportKind {
  if (pathname.startsWith('/reports/dc')) return 'dc'
  if (pathname.startsWith('/reports/stock-details')) return 'stock-details'
  if (pathname.startsWith('/reports/stock')) return 'stock'
  return 'po'
}

function getReportErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof Error &&
    error.message &&
    !error.message.startsWith('Request failed')
  ) {
    return error.message
  }
  return getApiErrorMessage(error, fallback)
}

function toLocalISODate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getTodayISO(): string {
  return toLocalISODate(new Date())
}

/** First day of the current month — default From Date for reports. */
function getMonthStartISO(): string {
  const now = new Date()
  return toLocalISODate(new Date(now.getFullYear(), now.getMonth(), 1))
}

function validateDates(fromDate: string, toDate: string): boolean {
  if (!fromDate || !toDate) {
    toast.error('Please select both From Date and To Date.')
    return false
  }
  if (!isValidISODate(fromDate) || !isValidISODate(toDate)) {
    toast.error('Please select valid dates.')
    return false
  }
  const today = getTodayISO()
  if (fromDate > today || toDate > today) {
    toast.error('Future dates are not allowed. Please select up to today.')
    return false
  }
  if (toDate < fromDate) {
    toast.error('To Date cannot be before From Date.')
    return false
  }
  return true
}

function ReportCardShell({
  icon,
  tint,
  title,
  description,
  children,
}: {
  icon: ReactNode
  tint: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card className="bento-shadow flex h-full flex-col">
      <CardHeader className="shrink-0 border-b">
        <div className="flex items-start gap-3">
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-2xl', tint)}>
            {icon}
          </span>
          <div>
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-4 overflow-y-auto pt-5">
        {children}
      </CardContent>
    </Card>
  )
}

/** From/To date fields as grid children — pair with the optional
 *  filter inside one `md:grid-cols-3` row so all inputs sit in a
 *  single row on larger screens (stacked on mobile). */
function DateFields({
  idPrefix,
  fromDate,
  toDate,
  onFromChange,
  onToChange,
}: {
  idPrefix: string
  fromDate: string
  toDate: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
}) {
  return (
    <>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={`${idPrefix}-from-date`}>
          From Date <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-from-date`}
          type="date"
          value={fromDate}
          max={getTodayISO()}
          onChange={(e) => onFromChange(e.target.value)}
          required
        />
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor={`${idPrefix}-to-date`}>
          To Date <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-to-date`}
          type="date"
          value={toDate}
          max={getTodayISO()}
          onChange={(e) => onToChange(e.target.value)}
          required
        />
      </div>
    </>
  )
}

function ReportActionButtons({
  pending,
  onAction,
}: {
  pending: ReportAction | null
  onAction: (action: ReportAction) => void
}) {
  const busy = pending !== null
  return (
    <div className="flex flex-wrap gap-2 pt-1">
      <Button
        type="button"
        variant="outline"
        onClick={() => onAction('view')}
        disabled={busy}
        className="h-10 gap-2 rounded-full"
      >
        {pending === 'view' ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Eye className="size-4" />
        )}
        View
      </Button>
      <Button
        type="button"
        onClick={() => onAction('excel')}
        disabled={busy}
        className="bg-brand-gradient h-10 gap-2 rounded-full px-5 text-white shadow-md shadow-primary/20 hover:opacity-95"
      >
        {pending === 'excel' ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="size-4" />
        )}
        Download Excel
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => onAction('print')}
        disabled={busy}
        className="h-10 gap-2 rounded-full"
      >
        {pending === 'print' ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Printer className="size-4" />
        )}
        Print
      </Button>
      <Button
        type="button"
        variant="outline"
        onClick={() => onAction('pdf')}
        disabled={busy}
        className="h-10 gap-2 rounded-full"
      >
        {pending === 'pdf' ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <FileDown className="size-4" />
        )}
        Download PDF
      </Button>
    </div>
  )
}

export function ReportsPage() {
  const { pathname } = useLocation()
  const kind = kindFromPath(pathname)

  // PO filters — default: current month start → today (user can change)
  const [poFromDate, setPoFromDate] = useState(getMonthStartISO)
  const [poToDate, setPoToDate] = useState(getTodayISO)
  const [poVendorId, setPoVendorId] = useState('all')
  // DC filters
  const [dcFromDate, setDcFromDate] = useState(getMonthStartISO)
  const [dcToDate, setDcToDate] = useState(getTodayISO)
  const [dcSaleId, setDcSaleId] = useState('all')
  // Stock-details filters
  const [sdFromDate, setSdFromDate] = useState(getMonthStartISO)
  const [sdToDate, setSdToDate] = useState(getTodayISO)
  const [sdProductId, setSdProductId] = useState('all')

  const [pendingAction, setPendingAction] = useState<{
    kind: ReportKind
    action: ReportAction
  } | null>(null)
  const pendingFor = (reportKind: ReportKind) =>
    pendingAction?.kind === reportKind ? pendingAction.action : null
  const [previewData, setPreviewData] = useState<ReportPreviewData | null>(null)
  const [previewCacheKey, setPreviewCacheKey] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [autoPrint, setAutoPrint] = useState(false)
  // Stock list is loaded inline on the page (GET /po-stock-report).
  const [stockLoading, setStockLoading] = useState(false)
  const [stockError, setStockError] = useState('')
  const stockLoadedRef = useRef(false)

  const { data: fieldTeam = [] } = useFieldTeamQuery()
  const { data: vendors = [], isLoading: vendorsLoading } =
    useActiveVendorsQuery()
  const { data: products = [], isLoading: productsLoading } =
    useActiveProductsQuery(kind === 'stock-details')

  const vendorOptions = useMemo(
    () => [
      { value: 'all', label: 'All Vendors' },
      ...vendors.map((vendor) => ({
        value: String(vendor.id),
        label: vendor.vendor_state
          ? `${vendor.vendor_name} (${vendor.vendor_state})`
          : vendor.vendor_name,
      })),
    ],
    [vendors],
  )

  const fieldTeamOptions = useMemo(
    () => [
      { value: 'all', label: 'All Field Team' },
      ...fieldTeam.map((member) => ({
        value: String(member.id),
        label: member.mobile ? `${member.name} (${member.mobile})` : member.name,
      })),
    ],
    [fieldTeam],
  )

  const productOptions = useMemo(
    () => [
      { value: 'all', label: 'All Products' },
      ...products.map((product) => ({
        value: product.id,
        label: product.product_name,
      })),
    ],
    [products],
  )

  const cacheKeyFor = (reportKind: ReportKind): string => {
    switch (reportKind) {
      case 'po':
        return JSON.stringify({ k: reportKind, poFromDate, poToDate, poVendorId })
      case 'dc':
        return JSON.stringify({ k: reportKind, dcFromDate, dcToDate, dcSaleId })
      case 'stock':
        return JSON.stringify({ k: reportKind })
      case 'stock-details':
        return JSON.stringify({ k: reportKind, sdFromDate, sdToDate, sdProductId })
    }
  }

  const fetchRowsFor = async (
    reportKind: ReportKind,
  ): Promise<Record<string, unknown>[]> => {
    switch (reportKind) {
      case 'po':
        return reportApi.fetchPoReportRows({
          from_date: poFromDate,
          to_date: poToDate,
          ...(poVendorId && poVendorId !== 'all' ? { vendor_id: poVendorId } : {}),
        })
      case 'dc':
        return reportApi.fetchDcReportRows({
          from_date: dcFromDate,
          to_date: dcToDate,
          ...(dcSaleId && dcSaleId !== 'all' ? { sale_id: dcSaleId } : {}),
        })
      case 'stock':
        return reportApi.fetchStockReportRows()
      case 'stock-details':
        return reportApi.fetchStockDetailsReportRows({
          from_date: sdFromDate,
          to_date: sdToDate,
          ...(sdProductId && sdProductId !== 'all'
            ? { product_id: sdProductId }
            : {}),
        })
    }
  }

  const subtitleFor = (reportKind: ReportKind): string => {
    switch (reportKind) {
      case 'po':
      case 'dc':
        return `From ${formatDateDDMMYYYY(
          reportKind === 'po' ? poFromDate : dcFromDate,
        )}  To  ${formatDateDDMMYYYY(reportKind === 'po' ? poToDate : dcToDate)}`
      case 'stock':
        return 'Current stock balance'
      case 'stock-details': {
        const product = products.find((p) => p.id === sdProductId)
        return `From ${formatDateDDMMYYYY(sdFromDate)}  To  ${formatDateDDMMYYYY(sdToDate)}${
          product ? `  ·  ${product.product_name}` : ''
        }`
      }
    }
  }

  const fileNameBaseFor = (reportKind: ReportKind): string => {
    switch (reportKind) {
      case 'po':
        return `PO-Report-${poFromDate}_to_${poToDate}`
      case 'dc':
        return `DC-Report-${dcFromDate}_to_${dcToDate}`
      case 'stock':
        return `PO-Stock-Report-${new Date().toISOString().slice(0, 10)}`
      case 'stock-details':
        return `Stock-Details-Monthwise-${sdFromDate}_to_${sdToDate}`
    }
  }

  const validateFor = (reportKind: ReportKind): boolean => {
    if (reportKind === 'po') return validateDates(poFromDate, poToDate)
    if (reportKind === 'dc') return validateDates(dcFromDate, dcToDate)
    if (reportKind === 'stock-details')
      return validateDates(sdFromDate, sdToDate)
    return true
  }

  /** Fetches rows once per filter set and caches them for all 4 actions. */
  const ensureData = async (
    reportKind: ReportKind,
  ): Promise<ReportPreviewData> => {
    const key = cacheKeyFor(reportKind)
    if (previewData && previewData.kind === reportKind && previewCacheKey === key) {
      return previewData
    }
    const rows = await fetchRowsFor(reportKind)
    const data: ReportPreviewData = {
      kind: reportKind,
      title: REPORT_META[reportKind].title,
      sheetTitle: REPORT_META[reportKind].sheetTitle,
      subtitle: subtitleFor(reportKind),
      fileNameBase: fileNameBaseFor(reportKind),
      columns: deriveReportColumns(rows),
      rows,
    }
    setPreviewData(data)
    setPreviewCacheKey(key)
    return data
  }

  /** Stock has no filters, so its list is fetched and shown inline. */
  const loadStock = () => {
    stockLoadedRef.current = true
    setStockLoading(true)
    setStockError('')
    ensureData('stock')
      .catch((error: unknown) => {
        stockLoadedRef.current = false
        setStockError(
          getReportErrorMessage(error, 'Failed to load stock report.'),
        )
      })
      .finally(() => setStockLoading(false))
  }

  useEffect(() => {
    if (kind === 'stock' && !stockLoadedRef.current) {
      loadStock()
    }
    // Runs once when entering the Stock report; buttons reuse the cache.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])

  const stockRows =
    previewData?.kind === 'stock' ? previewData.rows : []
  // Product ID is not shown in the on-page list (exports keep all columns).
  const stockColumns = (
    previewData?.kind === 'stock' ? previewData.columns : []
  ).filter((c) => c.key !== 'product_id')
  const stockTotals = computeReportTotals(
    stockRows,
    stockColumns.map((c) => c.key),
  )
  const stockFirstTotalIdx = stockColumns.findIndex(
    (c) => stockTotals[c.key] !== undefined,
  )

  const handleAction = async (reportKind: ReportKind, action: ReportAction) => {
    if (pendingAction) return
    if (!validateFor(reportKind)) return

    const meta = REPORT_META[reportKind]
    setPendingAction({ kind: reportKind, action })
    try {
      const data = await ensureData(reportKind)

      if (action === 'view') {
        setPreviewOpen(true)
      } else if (action === 'print') {
        if (data.rows.length === 0) {
          toast.error(`No ${meta.title} records found to print.`)
          return
        }
        setAutoPrint(true)
        setPreviewOpen(true)
      } else if (action === 'excel') {
        if (data.rows.length === 0) {
          toast.error(
            reportKind === 'stock'
              ? 'No stock records found.'
              : 'No records found for the selected dates.',
          )
          return
        }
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
      } else if (action === 'pdf') {
        if (data.rows.length === 0) {
          toast.error(
            reportKind === 'stock'
              ? 'No stock records found.'
              : 'No records found for the selected dates.',
          )
          return
        }
        await generateReportPdf(data)
        toast.success(`${data.title} PDF downloaded.`)
      }
    } catch (error: unknown) {
      toast.error(
        getReportErrorMessage(error, `Failed to load ${meta.title}.`),
      )
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <div className="flex h-full flex-col gap-5">
      <PageHeader
        title="Reports"
        subtitle="View, download, print purchase order, delivery challan and stock reports."
      />

      <div className="min-h-0 flex-1">
        {kind === 'po' && (
          <ReportCardShell
            icon={<ClipboardList className="size-5" />}
            tint="bg-brand-soft text-primary"
            title="PO Report"
            description="Purchase orders between the selected dates. Vendor is optional."
          >
            <div className="grid grid-cols-3 items-start gap-2.5 sm:gap-4">
              <DateFields
                idPrefix="po-report"
                fromDate={poFromDate}
                toDate={poToDate}
                onFromChange={setPoFromDate}
                onToChange={setPoToDate}
              />
              <div className="min-w-0 space-y-1.5">
                <Label>Vendor</Label>
                <SearchableSelect
                  items={vendorOptions}
                  value={poVendorId}
                  onValueChange={(val) => setPoVendorId(val ?? 'all')}
                  placeholder={vendorsLoading ? 'Loading vendors...' : 'All Vendors'}
                  searchPlaceholder="Search vendors..."
                  emptyText="No vendors found"
                  disabled={vendorsLoading}
                />
              </div>
            </div>
            <ReportActionButtons
              pending={pendingFor('po')}
              onAction={(a) => void handleAction('po', a)}
            />
          </ReportCardShell>
        )}

        {kind === 'dc' && (
          <ReportCardShell
            icon={<Truck className="size-5" />}
            tint="bg-status-ongoing-bg text-status-ongoing"
            title="DC Report"
            description="Delivery challans between the selected dates. Field Team is optional."
          >
            <div className="grid grid-cols-3 items-start gap-2.5 sm:gap-4">
              <DateFields
                idPrefix="dc-report"
                fromDate={dcFromDate}
                toDate={dcToDate}
                onFromChange={setDcFromDate}
                onToChange={setDcToDate}
              />
              <div className="min-w-0 space-y-1.5">
                <Label>Field Team</Label>
                <SearchableSelect
                  items={fieldTeamOptions}
                  value={dcSaleId}
                  onValueChange={(val) => setDcSaleId(val ?? 'all')}
                  placeholder="All Field Team"
                  searchPlaceholder="Search field team..."
                  emptyText="No field team members found"
                />
              </div>
            </div>
            <ReportActionButtons
              pending={pendingFor('dc')}
              onAction={(a) => void handleAction('dc', a)}
            />
          </ReportCardShell>
        )}

        {kind === 'stock' && (
          <ReportCardShell
            icon={<Package className="size-5" />}
            tint="bg-status-approved-bg text-status-approved"
            title="Stock Report"
            description="Current PO stock balance for every product — ordered, sold and available quantity."
          >
          

            {stockLoading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-border px-4 py-10 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin text-primary" />
                Loading stock...
              </div>
            ) : stockError ? (
              <div className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-5 text-center">
                <p className="text-sm text-destructive">{stockError}</p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={loadStock}
                  className="h-9 rounded-full"
                >
                  Retry
                </Button>
              </div>
            ) : stockRows.length === 0 ? (
              <p className="rounded-xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
                No stock records found.
              </p>
            ) : (
              <div className="max-h-[55dvh] overflow-auto rounded-xl border border-border">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-muted">
                    <tr className="border-b border-border text-muted-foreground">
                      <th className="px-4 py-3 text-center text-[11px] font-semibold tracking-wider uppercase">
                        Sl No
                      </th>
                      {stockColumns.map((col) => (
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
                    {stockRows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-border/60 transition-colors last:border-0 hover:bg-muted/40"
                      >
                        <td className="px-4 py-3 text-center tabular-nums text-muted-foreground">
                          {idx + 1}
                        </td>
                        {stockColumns.map((col) => (
                          <td
                            key={col.key}
                            className={cn(
                              'px-4 py-3 whitespace-nowrap',
                              col.key === 'product_name' &&
                                'font-medium text-foreground',
                              col.align === 'center' && 'text-center',
                              col.align === 'right' &&
                                'text-right tabular-nums',
                            )}
                          >
                            {formatReportCellValue(col.key, row[col.key])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  {stockFirstTotalIdx >= 0 ? (
                    <tfoot>
                      <tr className="border-t border-border bg-muted/55 font-semibold">
                        <td
                          className="px-4 py-3 text-right"
                          colSpan={stockFirstTotalIdx + 1}
                        >
                          TOTAL
                        </td>
                        {stockColumns.slice(stockFirstTotalIdx).map((col) => (
                          <td
                            key={col.key}
                            className="px-4 py-3 text-right tabular-nums"
                          >
                            {stockTotals[col.key] !== undefined
                              ? stockTotals[col.key]
                              : ''}
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  ) : null}
                </table>
              </div>
            )}

            <ReportActionButtons
              pending={pendingFor('stock') ?? (stockLoading ? 'view' : null)}
              onAction={(a) => void handleAction('stock', a)}
            />
          </ReportCardShell>
        )}

        {kind === 'stock-details' && (
          <ReportCardShell
            icon={<Warehouse className="size-5" />}
            tint="bg-status-completed-bg text-status-completed"
            title="Stock Details"
            description="Monthwise stock movement between the selected dates — opening balance, purchases, sales and closing balance. Product is optional."
          >
            <div className="grid grid-cols-3 items-start gap-2.5 sm:gap-4">
              <DateFields
                idPrefix="stock-details-report"
                fromDate={sdFromDate}
                toDate={sdToDate}
                onFromChange={setSdFromDate}
                onToChange={setSdToDate}
              />
              <div className="min-w-0 space-y-1.5">
                <Label>Product</Label>
                <SearchableSelect
                  items={productOptions}
                  value={sdProductId}
                  onValueChange={(val) => setSdProductId(val ?? 'all')}
                  placeholder={productsLoading ? 'Loading products...' : 'All Products'}
                  searchPlaceholder="Search products..."
                  emptyText="No products found"
                  disabled={productsLoading}
                />
              </div>
            </div>
            <ReportActionButtons
              pending={pendingFor('stock-details')}
              onAction={(a) => void handleAction('stock-details', a)}
            />
          </ReportCardShell>
        )}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <BarChart3 className="size-3.5" />
        From Date and To Date are required for PO, DC and Stock Details
        reports. Stock always shows the current balance.
      </p>

      <ReportPreviewDialog
        data={previewData}
        open={previewOpen}
        autoPrint={autoPrint}
        onAutoPrintHandled={() => setAutoPrint(false)}
        onOpenChange={(open) => {
          setPreviewOpen(open)
          if (!open) setAutoPrint(false)
        }}
      />
    </div>
  )
}
