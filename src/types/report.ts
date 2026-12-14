export interface PoReportPayload {
  from_date: string
  to_date: string
  /** Vendor id from activeVendors. Omit/empty for All Vendors. */
  vendor_id?: string | number
}

export interface DcReportPayload {
  from_date: string
  to_date: string
  /** Field team member id from panel-fetch-field-team. Omit for All. */
  sale_id?: string | number
}

/** Row shape returned by POST /dc-report (verified against the live API). */
export interface DcReportRow {
  sales_id?: string | number | null
  sales_name?: string | null
  dc_date?: string | null
  product_id?: string | number | null
  product_name?: string | null
  qnty?: string | number | null
  [key: string]: unknown
}

/**
 * PO report rows are generated generically from whatever columns the
 * /po-report endpoint returns (flat rows, or rows with nested `subs`
 * which are flattened before Excel generation).
 */
export type PoReportRow = Record<string, unknown>

/** POST /po-stock-monthwise-report payload. product_id is optional. */
export interface StockDetailsReportPayload {
  from_date: string
  to_date: string
  /** Product id from activeProducts. Omit/empty for All Products. */
  product_id?: string | number
}

/** Stock report rows are generated generically from /po-stock-report. */
export type StockReportRow = Record<string, unknown>

/** Stock-details (monthwise) rows, flattened before display/download. */
export type StockDetailsReportRow = Record<string, unknown>

export interface ActiveProductOption {
  id: string
  product_name: string
}

export type ReportKind = 'po' | 'dc' | 'stock' | 'stock-details'

export interface ReportColumn {
  key: string
  header: string
  align: 'left' | 'center' | 'right'
}

/** Rows + derived columns fetched once and reused for View/Excel/Print/PDF. */
export interface ReportPreviewData {
  kind: ReportKind
  /** Card/dialog title, e.g. "PO Report". */
  title: string
  /** Excel/PDF sheet title, e.g. "Purchase Order Report". */
  sheetTitle: string
  /** Filter summary, e.g. "From 01-04-2026  To  31-12-2026". */
  subtitle: string
  fileNameBase: string
  columns: ReportColumn[]
  rows: Record<string, unknown>[]
}
