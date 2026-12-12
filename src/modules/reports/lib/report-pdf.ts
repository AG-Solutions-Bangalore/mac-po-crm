import {
  computeReportTotals,
  formatReportCellValue,
  type DerivedReportColumn,
} from '@/lib/excel-download'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import type { ReportPreviewData } from '@/types/report'

const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_700: [number, number, number] = [51, 65, 85]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_500: [number, number, number] = [100, 116, 139]
const SLATE_200: [number, number, number] = [226, 232, 240]
const SLATE_100: [number, number, number] = [241, 245, 249]
const BLUE_700: [number, number, number] = [29, 78, 216]

function sanitizeFileName(value: string): string {
  return value.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'report'
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch('/logo.png')
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('Failed to read logo'))
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/**
 * Generic landscape/portrait PDF for report tables. Columns and cell
 * formatting come from the same helpers as Excel/View, so all four
 * outputs show identical columns.
 */
export async function generateReportPdf(data: ReportPreviewData): Promise<void> {
  const { jsPDF } = await import('jspdf')

  const columns: DerivedReportColumn[] = [
    { key: '__slno', header: 'Sl No', align: 'center' },
    ...data.columns,
  ]
  if (columns.length <= 1 || data.rows.length === 0) {
    throw new Error('No records found to generate PDF.')
  }

  const landscape = columns.length > 6
  const doc = new jsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: landscape ? 'landscape' : 'portrait',
  })

  const pageWidth = landscape ? 297 : 210
  const margin = 12
  const right = pageWidth - margin
  const usableWidth = right - margin
  const pageBottom = landscape ? 190 : 282

  const logo = await loadLogoDataUrl()
  if (logo) {
    const format = logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(logo, format, margin, 10, 11, 11)
  }

  const textX = logo ? margin + 14 : margin
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_500)
  doc.text('MAC PO CRM', textX, 14.5)

  doc.setFontSize(16)
  doc.setTextColor(...SLATE_900)
  doc.text(data.sheetTitle.toUpperCase(), textX, 21.5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  const generatedOn = formatDateDDMMYYYY(new Date().toISOString())
  const metaRight = `${data.subtitle}   |   Generated on ${generatedOn}`
  doc.text(doc.splitTextToSize(metaRight, 90) as string[], right, 14.5, {
    align: 'right',
  })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...BLUE_700)
  doc.text(`${data.rows.length} record${data.rows.length === 1 ? '' : 's'}`, right, 20, {
    align: 'right',
  })

  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.4)
  doc.line(margin, 25, right, 25)

  // Column widths weighted by header + sampled cell lengths.
  const formattedRows = data.rows.map((row) =>
    data.columns.map((col) => formatReportCellValue(col.key, row[col.key])),
  )
  const weights = columns.map((col, idx) => {
    if (idx === 0) return 6
    let max = col.header.length
    for (let r = 0; r < formattedRows.length; r += 1) {
      max = Math.max(max, formattedRows[r][idx - 1]?.length ?? 0)
    }
    return Math.min(Math.max(max, 8), 34)
  })
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  const colWidths = weights.map((w) => (usableWidth * w) / totalWeight)
  const colX: number[] = []
  {
    let x = margin
    for (const w of colWidths) {
      colX.push(x)
      x += w
    }
  }

  const textInCell = (
    text: string,
    colIdx: number,
    y: number,
    align: 'left' | 'center' | 'right',
    bold: boolean,
  ) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    const tx =
      align === 'right'
        ? colX[colIdx] + colWidths[colIdx] - 2
        : align === 'center'
          ? colX[colIdx] + colWidths[colIdx] / 2
          : colX[colIdx] + 2
    doc.text(text, tx, y, { align })
  }

  const drawHeader = (headerY: number) => {
    doc.setFillColor(...SLATE_100)
    doc.setDrawColor(...SLATE_200)
    doc.rect(margin, headerY, usableWidth, 8, 'FD')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_700)
    columns.forEach((col, i) => {
      const header =
        col.header.length > 22 ? `${col.header.slice(0, 21)}…` : col.header
      textInCell(header, i, headerY + 5.3, col.align, true)
    })
  }

  let y = 29
  drawHeader(y)
  y += 8

  doc.setFontSize(8.5)
  for (let r = 0; r < formattedRows.length; r += 1) {
    const cells = [String(r + 1), ...formattedRows[r]]
    const wrapped = cells.map((cell, i) =>
      doc.splitTextToSize(cell, Math.max(colWidths[i] - 4, 8)) as string[],
    )
    const lineCount = Math.max(...wrapped.map((c) => c.length), 1)
    const rowHeight = Math.max(6.5, lineCount * 3.6 + 3)

    if (y + rowHeight > pageBottom) {
      doc.addPage()
      y = margin
      drawHeader(y)
      y += 8
    }

    doc.setTextColor(...SLATE_900)
    wrapped.forEach((lines, i) => {
      lines.forEach((line, lineIdx) => {
        textInCell(line, i, y + 4.6 + lineIdx * 3.6, columns[i].align, false)
      })
    })
    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.2)
    doc.line(margin, y + rowHeight, right, y + rowHeight)
    y += rowHeight
  }

  const totals = computeReportTotals(
    data.rows,
    data.columns.map((c) => c.key),
  )
  const totalEntries = Object.entries(totals)
  if (y + 8 <= pageBottom) {
    if (totalEntries.length > 0) {
      doc.setFillColor(...SLATE_100)
      doc.rect(margin, y, usableWidth, 8, 'F')
      doc.setDrawColor(...SLATE_200)
      doc.line(margin, y, right, y)
      doc.setFontSize(8.5)
      doc.setTextColor(...SLATE_900)
      const labelCol = Math.min(
        data.columns.findIndex((c) => totals[c.key] !== undefined),
        data.columns.length - 1,
      )
      const labelEndX =
        colX[labelCol + 1] + colWidths[labelCol + 1] - 2
      doc.setFont('helvetica', 'bold')
      doc.text('TOTAL', labelEndX, y + 5.3, { align: 'right' })
      for (const [key, sum] of totalEntries) {
        const idx = data.columns.findIndex((c) => c.key === key)
        if (idx < 0) continue
        textInCell(String(sum), idx + 1, y + 5.3, 'right', true)
      }
    } else {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8.5)
      doc.setTextColor(...SLATE_700)
      doc.text(`Total Records: ${data.rows.length}`, margin + 2, y + 8)
    }
  }

  const pageCount = doc.getNumberOfPages()
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_500)
    doc.text(`Page ${p} of ${pageCount}`, right, landscape ? 204 : 292, {
      align: 'right',
    })
  }

  const fileName = sanitizeFileName(data.fileNameBase)
  doc.setProperties({ title: fileName })
  doc.save(`${fileName}.pdf`)
}
