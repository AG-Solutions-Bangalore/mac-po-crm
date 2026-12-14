import { formatDateDDMMYYYY } from '@/lib/date-format'

export interface ExcelColumn {
  header: string
  key: string
}

export interface ExcelDownloadResult {
  fileName: string
  rowCount: number
}

const HEADER_LABELS: Record<string, string> = {
  id: 'ID',
  po_id: 'PO ID',
  dc_id: 'DC ID',
  po_no: 'PO No',
  po_ref: 'PO Ref',
  po_date: 'PO Date',
  po_status: 'PO Status',
  po_remarks: 'PO Remarks',
  po_vendor_id: 'Vendor ID',
  vendor_id: 'Vendor ID',
  vendor_name: 'Vendor Name',
  vendor_state: 'Vendor State',
  vendor_contact_name: 'Vendor Contact Name',
  vendor_contact_mobile: 'Vendor Contact Mobile',
  vendor_gst: 'Vendor GST',
  dc_no: 'DC No',
  dc_ref: 'DC Ref',
  dc_date: 'DC Date',
  dc_status: 'DC Status',
  dc_remarks: 'DC Remarks',
  dc_sales_id: 'Sales ID',
  sales_id: 'Sales ID',
  sales_name: 'Sales Name',
  field_name: 'Field Name',
  field_mobile: 'Field Mobile',
  project_ref: 'Project Ref',
  project_ref_rev: 'Project Ref Rev',
  project_name: 'Project Name',
  quotation_ref: 'Quotation Ref',
  product_id: 'Product ID',
  dc_sub_product_id: 'Product ID',
  po_sub_product_id: 'Product ID',
  product_name: 'Product Name',
  qnty: 'Quantity',
  qty: 'Quantity',
  dc_sub_qnty: 'Quantity',
  po_sub_qnty: 'Qty',
  po_sub_order_qnty: 'Order Qty',
  po_sub_received_qnty: 'Received Qty',
  total_order_qnty: 'Total Order Qty',
  total_received_qnty: 'Total Received Qty',
  po_sub_status: 'Item Status',
  dc_sub_status: 'Item Status',
  status: 'Status',
  year: 'Financial Year',
  po_amount: 'PO Amount',
  total_amount: 'Total Amount',
  amount: 'Amount',
  remarks: 'Remarks',
  mobile: 'Mobile',
  email: 'Email',
  name: 'Name',
  balance: 'Balance',
  stock_balance: 'Stock Balance',
  opening_balance: 'Opening Balance',
  closing_balance: 'Closing Balance',
  opening_stock: 'Opening Stock',
  closing_stock: 'Closing Stock',
  received_qty: 'Received Qty',
  issued_qty: 'Issued Qty',
  received: 'Received',
  issued: 'Issued',
  month: 'Month',
  month_name: 'Month',
  stock: 'Stock',
  order_qnty: 'Order Qty',
  sale_qnty: 'Sale Qty',
  purchase_qnty: 'Purchase Qty',
}

const HEADER_WORDS: Record<string, string> = {
  id: 'ID',
  dc: 'DC',
  po: 'PO',
  gst: 'GST',
  qnty: 'Quantity',
  qty: 'Qty',
}

export function humanizeHeader(key: string): string {
  const known = HEADER_LABELS[key.toLowerCase()]
  if (known) return known
  return key
    .split('_')
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase()
      return HEADER_WORDS[lower] ?? lower.charAt(0).toUpperCase() + lower.slice(1)
    })
    .join(' ')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

/**
 * Normalizes report API payloads into flat rows.
 * Handles `{ data: [...] }`, bare arrays, paginated `{ data: { data: [...] } }`,
 * and rows with nested `subs` (flattened by repeating the parent fields).
 */
export function normalizeReportRows(payload: unknown): Record<string, unknown>[] {
  let list: unknown[] = []

  if (Array.isArray(payload)) {
    list = payload
  } else if (isRecord(payload)) {
    const data = payload.data
    if (Array.isArray(data)) {
      list = data
    } else if (isRecord(data)) {
      const nested = Object.values(data).find((value) => Array.isArray(value))
      if (Array.isArray(nested)) list = nested
    }
  }

  const rows: Record<string, unknown>[] = []

  for (const item of list) {
    if (!isRecord(item)) continue
    const { subs, ...rest } = item as Record<string, unknown> & { subs?: unknown }
    if (!Array.isArray(subs) || subs.length === 0) {
      rows.push(rest)
      continue
    }
    for (const sub of subs) {
      if (!isRecord(sub)) {
        rows.push(rest)
        continue
      }
      const parent: Record<string, unknown> = { ...rest }
      if ('id' in parent && 'id' in sub) {
        const parentIdKey =
          'po_ref' in parent ? 'po_id' : 'dc_ref' in parent ? 'dc_id' : 'parent_id'
        parent[parentIdKey] = parent.id
        delete parent.id
      }
      rows.push({ ...parent, ...sub })
    }
  }

  return rows
}

function toExcelValue(key: string, value: unknown): string | number | boolean | Date | null {
  if (value === null || value === undefined) return null
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (value instanceof Date) return value
  if (typeof value === 'object') return JSON.stringify(value)

  const text = String(value).trim()
  if (!text) return null

  if (/date/i.test(key) && /^\d{4}-\d{2}-\d{2}/.test(text)) {
    const date = new Date(text)
    if (!Number.isNaN(date.getTime())) return date
  }

  if (!/mobile|phone|gst|ref|email/i.test(key) && /^-?\d+(\.\d+)?$/.test(text)) {
    const num = Number(text)
    if (Number.isFinite(num)) return num
  }

  return value as string
}

export type ReportColumnAlign = 'left' | 'center' | 'right'

export interface DerivedReportColumn {
  key: string
  header: string
  align: ReportColumnAlign
}

/**
 * Derives the same columns (and alignment heuristic) used by
 * downloadRowsAsExcel, so View/Print/PDF match the Excel columns exactly.
 */
export function deriveReportColumns(
  rows: Record<string, unknown>[],
): DerivedReportColumn[] {
  const keys: string[] = []
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (key !== 'subs' && !keys.includes(key)) keys.push(key)
    }
  }

  return keys.map((key) => {
    const values = rows
      .map((row) => toExcelValue(key, row[key]))
      .filter((v) => v !== null && v !== undefined)
    let align: ReportColumnAlign = 'left'
    if (values.length > 0 && values.every((v) => v instanceof Date)) {
      align = 'center'
    } else if (values.length > 0 && values.every((v) => typeof v === 'number')) {
      align = 'right'
    } else if (/status|_id$|^id$|_no$|date/i.test(key)) {
      align = 'center'
    }
    return { key, header: humanizeHeader(key), align }
  })
}

/** Formats one cell for View/Print/PDF exactly as it appears in Excel. */
export function formatReportCellValue(key: string, value: unknown): string {
  const converted = toExcelValue(key, value)
  if (converted === null || converted === undefined || converted === '') {
    return '—'
  }
  if (converted instanceof Date) {
    return formatDateDDMMYYYY(converted.toISOString())
  }
  return String(converted)
}

/**
 * Totals for quantity/amount columns (same rule as the Excel TOTAL row):
 * only qnty/qty/amount columns where at least one value is numeric.
 */
export function computeReportTotals(
  rows: Record<string, unknown>[],
  keys: string[],
): Record<string, number> {
  const totals: Record<string, number> = {}
  for (const key of keys) {
    if (!/qnty|qty|amount|balance/i.test(key)) continue
    let sum = 0
    let hasNumeric = false
    for (const row of rows) {
      const value = toExcelValue(key, row[key])
      if (typeof value === 'number') {
        sum += value
        hasNumeric = true
      }
    }
    if (hasNumeric) totals[key] = sum
  }
  return totals
}

function columnLetter(columnNumber: number): string {
  let n = columnNumber
  let letters = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    letters = String.fromCharCode(65 + rem) + letters
    n = Math.floor((n - 1) / 26)
  }
  return letters || 'A'
}

function sanitizeFileName(value: string): string {
  return value.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'report'
}

export async function downloadRowsAsExcel(options: {
  fileNameBase: string
  sheetName: string
  rows: Record<string, unknown>[]
  columns?: ExcelColumn[]
  title?: string
  subtitle?: string
}): Promise<ExcelDownloadResult> {
  const { rows } = options
  if (rows.length === 0) {
    throw new Error('No records found for the selected dates.')
  }

  const ExcelJS = (await import('exceljs')).default

  const keys: string[] = []
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (key !== 'subs' && !keys.includes(key)) keys.push(key)
    }
  }

  const columns: ExcelColumn[] =
    options.columns ??
    keys.map((key) => ({ header: humanizeHeader(key), key }))

  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Mac PO CRM'
  workbook.created = new Date()

  // Convert all rows up front so alignment / formats / totals can be inferred.
  const convertedRows = rows.map((row) => {
    const mapped: Record<string, ReturnType<typeof toExcelValue>> = {}
    for (const col of columns) {
      mapped[col.key] = toExcelValue(col.key, row[col.key])
    }
    return mapped
  })

  type Align = 'left' | 'center' | 'right'
  const columnAlignments: Align[] = columns.map((col) => {
    const values = convertedRows.map((r) => r[col.key])
    const present = values.filter((v) => v !== null && v !== undefined)
    if (present.length > 0 && present.every((v) => v instanceof Date)) return 'center'
    if (present.length > 0 && present.every((v) => typeof v === 'number')) return 'right'
    if (/status|_id$|^id$|_no$|date/i.test(col.key)) return 'center'
    return 'left'
  })

  const sumIndexes = columns
    .map((col, i) => ({ col, i }))
    .filter(({ col }) => /qnty|qty|amount|balance/i.test(col.key))
    .filter(({ i }) =>
      convertedRows.some((r) => typeof r[columns[i].key] === 'number'),
    )
    .map(({ i }) => i)

  const generatedOn = formatDateDDMMYYYY(new Date().toISOString())
  const title = options.title ?? options.sheetName
  const subtitle = options.subtitle
    ? `${options.subtitle}   |   Generated on ${generatedOn}`
    : `Generated on ${generatedOn}`

  const colCount = columns.length
  const headerRowNum = 4
  const firstDataRowNum = headerRowNum + 1
  const lastDataRowNum = firstDataRowNum + convertedRows.length - 1
  const totalRowNum = lastDataRowNum + 1

  const thinBorder = {
    top: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
  }
  const solidFill = (argb: string) =>
    ({ type: 'pattern', pattern: 'solid', fgColor: { argb } }) as const

  const worksheet = workbook.addWorksheet(options.sheetName, {
    views: [
      {
        state: 'frozen',
        ySplit: headerRowNum,
        topLeftCell: `A${headerRowNum + 1}`,
      },
    ],
    properties: { tabColor: { argb: 'FF1E40AF' } },
  })

  worksheet.columns = columns.map((col) => {
    let maxLength = col.header.length
    for (const row of rows) {
      const val = row[col.key]
      if (val !== null && val !== undefined) {
        maxLength = Math.max(maxLength, String(val).length)
      }
    }
    return {
      key: col.key,
      width: Math.min(Math.max(maxLength + 2, 12), 42),
    }
  })
  // --- Title row (merged, dark blue) ---
  for (let c = 1; c <= colCount; c++) {
    const cell = worksheet.getCell(1, c)
    cell.fill = solidFill('FF1E3A8A')
    cell.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'left' }
  }
  worksheet.mergeCells(1, 1, 1, colCount)
  worksheet.getCell(1, 1).value = title.toUpperCase()
  worksheet.getRow(1).height = 30

  // --- Subtitle row (merged, light blue) ---
  for (let c = 1; c <= colCount; c++) {
    const cell = worksheet.getCell(2, c)
    cell.fill = solidFill('FFDBEAFE')
    cell.font = { size: 10, italic: true, color: { argb: 'FF1E40AF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'left' }
  }
  worksheet.mergeCells(2, 1, 2, colCount)
  worksheet.getCell(2, 1).value = subtitle
  worksheet.getRow(2).height = 20

  // --- Spacer row ---
  worksheet.getRow(3).height = 8

  // --- Column header row (blue) ---
  const headerRow = worksheet.getRow(headerRowNum)
  headerRow.height = 24
  columns.forEach((col, idx) => {
    const cell = worksheet.getCell(headerRowNum, idx + 1)
    cell.value = col.header
    cell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } }
    cell.fill = solidFill('FF2563EB')
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = thinBorder
  })

  // --- Data rows (banded) ---
  convertedRows.forEach((mapped, rowIdx) => {
    const added = worksheet.addRow(mapped)
    added.height = 18
    const bg = rowIdx % 2 === 0 ? 'FFFFFFFF' : 'FFF1F5F9'
    for (let c = 1; c <= colCount; c++) {
      const cell = worksheet.getCell(added.number, c)
      cell.fill = solidFill(bg)
      cell.font = { size: 10, color: { argb: 'FF0F172A' } }
      cell.alignment = {
        vertical: 'middle',
        horizontal: columnAlignments[c - 1],
        wrapText: true,
      }
      cell.border = thinBorder
    }
  })

  // --- Total row ---
  for (let c = 1; c <= colCount; c++) {
    const cell = worksheet.getCell(totalRowNum, c)
    cell.fill = solidFill('FFDBEAFE')
    cell.font = { bold: true, size: 10, color: { argb: 'FF1E3A8A' } }
    cell.border = {
      top: { style: 'medium' as const, color: { argb: 'FF2563EB' } },
      left: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin' as const, color: { argb: 'FFCBD5E1' } },
    }
  }
  worksheet.getRow(totalRowNum).height = 20
  if (sumIndexes.length > 0) {
    const firstSumCol = sumIndexes[0] // 0-based
    if (firstSumCol > 0) {
      worksheet.mergeCells(totalRowNum, 1, totalRowNum, firstSumCol)
    }
    const labelCell = worksheet.getCell(totalRowNum, 1)
    labelCell.value = 'TOTAL'
    labelCell.alignment = { vertical: 'middle', horizontal: 'right' }
    for (const i of sumIndexes) {
      const key = columns[i].key
      const sum = convertedRows.reduce((acc, r) => {
        const v = r[key]
        return acc + (typeof v === 'number' ? v : 0)
      }, 0)
      const cell = worksheet.getCell(totalRowNum, i + 1)
      cell.value = sum
      cell.alignment = { vertical: 'middle', horizontal: 'right' }
    }
  } else {
    const labelCell = worksheet.getCell(totalRowNum, 1)
    labelCell.value = `Total Records: ${rows.length}`
    labelCell.alignment = { vertical: 'middle', horizontal: 'left' }
  }

  // --- Number formats per column ---
  columns.forEach((col, idx) => {
    const values = convertedRows.map((r) => r[col.key])
    const present = values.filter((v) => v !== null && v !== undefined)
    const column = worksheet.getColumn(idx + 1)
    if (present.length > 0 && present.every((v) => v instanceof Date)) {
      column.numFmt = 'dd-mm-yyyy'
    } else if (present.length > 0 && present.every((v) => typeof v === 'number')) {
      const hasDecimal = present.some((v) => typeof v === 'number' && !Number.isInteger(v))
      if (/amount/i.test(col.key)) {
        column.numFmt = hasDecimal ? '₹#,##0.00' : '₹#,##0'
      } else {
        column.numFmt = hasDecimal ? '#,##0.00' : '#,##0'
      }
    }
  })

  if (colCount > 0) {
    worksheet.autoFilter = {
      from: { row: headerRowNum, column: 1 },
      to: { row: lastDataRowNum, column: colCount },
    }
  }

  // --- Print setup ---
  const totalWidth = worksheet.columns.reduce(
    (acc, c) => acc + (typeof c.width === 'number' ? c.width : 12),
    0,
  )
  worksheet.pageSetup = {
    paperSize: 9, // A4
    orientation: totalWidth > 110 ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    printTitlesRow: `${headerRowNum}:${headerRowNum}`,
    printArea: `A1:${columnLetter(colCount)}${totalRowNum}`,
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })

  const fileName = `${sanitizeFileName(options.fileNameBase)}.xlsx`
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)

  return { fileName, rowCount: rows.length }
}
