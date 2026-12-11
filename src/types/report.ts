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
