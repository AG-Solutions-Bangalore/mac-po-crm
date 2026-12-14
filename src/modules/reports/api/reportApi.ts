import { apiClient } from '@/lib/api-client'
import { getApiMessage, isApiSuccess } from '@/lib/api-response'
import {
  downloadRowsAsExcel,
  normalizeReportRows,
  type ExcelDownloadResult,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import type {
  ActiveProductOption,
  DcReportPayload,
  PoReportPayload,
  StockDetailsReportPayload,
} from '@/types/report'

async function fetchReportRows(
  url: string,
  payload: PoReportPayload | DcReportPayload | StockDetailsReportPayload | undefined,
  errorFallback: string,
): Promise<Record<string, unknown>[]> {
  const res = payload
    ? await apiClient.post<unknown>(url, payload)
    : await apiClient.get<unknown>(url)
  const rows = normalizeReportRows(res.data)

  if (rows.length === 0) {
    const data = res.data
    const hasDataArray =
      data !== null &&
      typeof data === 'object' &&
      Array.isArray((data as Record<string, unknown>).data)

    if (!hasDataArray && data !== null && typeof data === 'object') {
      const record = data as Record<string, unknown>
      const hasErrorMessage =
        typeof record.message === 'string' || typeof record.msg === 'string'
      if (hasErrorMessage && !isApiSuccess(record)) {
        throw new Error(getApiMessage(record, errorFallback))
      }
    }
  }

  return rows
}

/**
 * Monthwise stock rows may arrive nested per product (parent row holding a
 * months array). Flatten any array-of-records property by repeating the
 * parent fields — same idea as `subs` flattening in normalizeReportRows.
 */
function flattenMonthwiseRows(
  rows: Record<string, unknown>[],
): Record<string, unknown>[] {
  const flattened: Record<string, unknown>[] = []

  for (const row of rows) {
    const nestedKey = Object.keys(row).find(
      (key) =>
        key !== 'subs' &&
        Array.isArray(row[key]) &&
        (row[key] as unknown[]).every(
          (item) => item !== null && typeof item === 'object',
        ) &&
        (row[key] as unknown[]).length > 0,
    )
    if (!nestedKey) {
      flattened.push(row)
      continue
    }
    const { [nestedKey]: nested, ...parent } = row
    for (const item of nested as Record<string, unknown>[]) {
      flattened.push({ ...parent, ...item })
    }
  }

  return flattened
}

function extractActiveProducts(payload: unknown): ActiveProductOption[] {
  let list: unknown[] = []
  if (Array.isArray(payload)) {
    list = payload
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    if (Array.isArray(obj.data)) {
      list = obj.data
    } else if (obj.data && typeof obj.data === 'object') {
      const nested = Object.values(obj.data as Record<string, unknown>).find(
        (value) => Array.isArray(value),
      )
      if (Array.isArray(nested)) list = nested
    } else {
      const found = Object.values(obj).find((value) => Array.isArray(value))
      if (Array.isArray(found)) list = found
    }
  }

  const options: ActiveProductOption[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const record = item as Record<string, unknown>
    const rawId = record.id ?? record.product_id
    const rawName = record.product_name ?? record.name
    if (rawId === undefined || rawId === null || rawId === '') continue
    const moduleName = record.product_module ? ` (${String(record.product_module)})` : ''
    options.push({
      id: String(rawId),
      product_name: `${String(rawName ?? `Product #${rawId}`)}${moduleName}`,
    })
  }
  return options
}

async function fetchPoRows(
  payload: PoReportPayload,
): Promise<Record<string, unknown>[]> {
  const reportPayload: PoReportPayload = { ...payload }
  if (
    reportPayload.vendor_id === undefined ||
    reportPayload.vendor_id === '' ||
    reportPayload.vendor_id === 'all'
  ) {
    delete reportPayload.vendor_id
  }
  return fetchReportRows('/po-report', reportPayload, 'Failed to download PO report.')
}

async function fetchDcRows(
  payload: DcReportPayload,
): Promise<Record<string, unknown>[]> {
  const reportPayload: DcReportPayload = { ...payload }
  if (
    reportPayload.sale_id === undefined ||
    reportPayload.sale_id === '' ||
    reportPayload.sale_id === 'all'
  ) {
    delete reportPayload.sale_id
  }
  return fetchReportRows('/dc-report', reportPayload, 'Failed to download DC report.')
}

async function fetchStockRows(): Promise<Record<string, unknown>[]> {
  return fetchReportRows('/po-stock-report', undefined, 'Failed to fetch stock report.')
}

async function fetchStockDetailsRows(
  payload: StockDetailsReportPayload,
): Promise<Record<string, unknown>[]> {
  const reportPayload: StockDetailsReportPayload = { ...payload }
  if (
    reportPayload.product_id === undefined ||
    reportPayload.product_id === '' ||
    reportPayload.product_id === 'all'
  ) {
    delete reportPayload.product_id
  }
  const rows = await fetchReportRows(
    '/po-stock-monthwise-report',
    reportPayload,
    'Failed to fetch stock details report.',
  )
  return flattenMonthwiseRows(rows)
}

export const reportApi = {
  fetchPoReportRows: fetchPoRows,
  fetchDcReportRows: fetchDcRows,
  fetchStockReportRows: fetchStockRows,
  fetchStockDetailsReportRows: fetchStockDetailsRows,

  getActiveProducts: async (): Promise<ActiveProductOption[]> => {
    const res = await apiClient.get<unknown>('/activeProducts')
    return extractActiveProducts(res.data)
  },

  downloadPoReport: async (
    payload: PoReportPayload,
  ): Promise<ExcelDownloadResult> => {
    const rows = await fetchPoRows(payload)
    if (rows.length === 0) {
      throw new Error('No PO records found for the selected dates.')
    }
    return downloadRowsAsExcel({
      fileNameBase: `PO-Report-${payload.from_date}_to_${payload.to_date}`,
      sheetName: 'PO Report',
      rows,
      title: 'Purchase Order Report',
      subtitle: `From ${formatDateDDMMYYYY(payload.from_date)}  To  ${formatDateDDMMYYYY(payload.to_date)}`,
    })
  },

  downloadDcReport: async (
    payload: DcReportPayload,
  ): Promise<ExcelDownloadResult> => {
    const rows = await fetchDcRows(payload)
    if (rows.length === 0) {
      throw new Error('No DC records found for the selected dates.')
    }
    return downloadRowsAsExcel({
      fileNameBase: `DC-Report-${payload.from_date}_to_${payload.to_date}`,
      sheetName: 'DC Report',
      rows,
      title: 'Delivery Challan Report',
      subtitle: `From ${formatDateDDMMYYYY(payload.from_date)}  To  ${formatDateDDMMYYYY(payload.to_date)}`,
    })
  },

  downloadStockReport: async (): Promise<ExcelDownloadResult> => {
    const rows = await fetchStockRows()
    if (rows.length === 0) {
      throw new Error('No stock records found.')
    }
    return downloadRowsAsExcel({
      fileNameBase: `PO-Stock-Report-${new Date().toISOString().slice(0, 10)}`,
      sheetName: 'Stock Report',
      rows,
      title: 'PO Stock Report',
      subtitle: 'Current stock balance',
    })
  },

  downloadStockDetailsReport: async (
    payload: StockDetailsReportPayload,
  ): Promise<ExcelDownloadResult> => {
    const rows = await fetchStockDetailsRows(payload)
    if (rows.length === 0) {
      throw new Error('No stock detail records found for the selected dates.')
    }
    return downloadRowsAsExcel({
      fileNameBase: `Stock-Details-Monthwise-${payload.from_date}_to_${payload.to_date}`,
      sheetName: 'Stock Details',
      rows,
      title: 'PO Stock Monthwise Report',
      subtitle: `From ${formatDateDDMMYYYY(payload.from_date)}  To  ${formatDateDDMMYYYY(payload.to_date)}`,
    })
  },
}
