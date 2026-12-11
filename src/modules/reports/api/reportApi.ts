import { apiClient } from '@/lib/api-client'
import { getApiMessage, isApiSuccess } from '@/lib/api-response'
import {
  downloadRowsAsExcel,
  normalizeReportRows,
  type ExcelDownloadResult,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import type { DcReportPayload, PoReportPayload } from '@/types/report'

async function fetchReportRows(
  url: string,
  payload: PoReportPayload | DcReportPayload,
  errorFallback: string,
): Promise<Record<string, unknown>[]> {
  const res = await apiClient.post<unknown>(url, payload)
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

export const reportApi = {
  downloadPoReport: async (
    payload: PoReportPayload,
  ): Promise<ExcelDownloadResult> => {
    const reportPayload: PoReportPayload = { ...payload }
    if (
      reportPayload.vendor_id === undefined ||
      reportPayload.vendor_id === '' ||
      reportPayload.vendor_id === 'all'
    ) {
      delete reportPayload.vendor_id
    }
    const rows = await fetchReportRows(
      '/po-report',
      reportPayload,
      'Failed to download PO report.',
    )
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
    const reportPayload: DcReportPayload = { ...payload }
    if (
      reportPayload.sale_id === undefined ||
      reportPayload.sale_id === '' ||
      reportPayload.sale_id === 'all'
    ) {
      delete reportPayload.sale_id
    }

    const rows = await fetchReportRows(
      '/dc-report',
      reportPayload,
      'Failed to download DC report.',
    )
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
}
