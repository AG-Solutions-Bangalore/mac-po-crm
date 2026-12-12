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
const SLATE_50: [number, number, number] = [248, 250, 252]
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

/** PDF-only number formatting: Indian digit grouping, ₹ for amounts. */
function formatPdfCell(key: string, value: unknown): string {
  const text = formatReportCellValue(key, value)
  if (/mobile|phone|gst|ref|email|_id$|^id$/i.test(key)) return text
  if (/^-?\d+(\.\d+)?$/.test(text)) {
    const num = Number(text)
    const formatted = num.toLocaleString('en-IN', {
      minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
      maximumFractionDigits: 2,
    })
    return /amount/i.test(key) ? `₹${formatted}` : formatted
  }
  return text
}

/**
 * Generic report PDF (landscape for wide tables, portrait otherwise).
 * Columns, wrapping and totals match the on-page preview and Excel:
 * - widths adapt to content (sqrt-scaled so long names don't crush
 *   numeric columns), font size adapts to column count
 * - long words are hard-wrapped, headers wrap instead of truncating
 * - header repeats on every page, zebra rows, totals always printed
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
  const pageHeight = landscape ? 210 : 297
  const margin = 12
  const right = pageWidth - margin
  const usableWidth = right - margin
  const pageBottom = pageHeight - 18

  // Adaptive type size so wide tables stay readable and fit the page.
  const bodySize = columns.length <= 6 ? 9 : columns.length <= 9 ? 8 : 7.5
  const lineHeight = bodySize * 0.42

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

  // Right meta (stacked, clear of the title)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...BLUE_700)
  doc.text(
    `${data.rows.length} record${data.rows.length === 1 ? '' : 's'}`,
    right,
    16.5,
    { align: 'right' },
  )
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text(
    `Generated on ${formatDateDDMMYYYY(new Date().toISOString())}`,
    right,
    21.5,
    { align: 'right' },
  )

  // Filter subtitle on its own line (no overlap with the title)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text(data.subtitle, margin, 27)

  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.4)
  doc.line(margin, 29.5, right, 29.5)

  // ---- Wrap helper (hard-wraps words longer than the cell) ----
  const wrapText = (text: string, maxWidthMm: number, bold: boolean): string[] => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(bodySize - 0.5)
    const lines: string[] = []
    let line = ''
    const pushWord = (word: string) => {
      // Hard-wrap a single over-long word character by character.
      let chunk = ''
      for (const ch of word) {
        if (chunk && doc.getTextWidth(chunk + ch) > maxWidthMm) {
          lines.push(chunk)
          chunk = ch
        } else {
          chunk += ch
        }
      }
      if (chunk) {
        if (line) lines.push(line)
        line = chunk
      }
    }
    for (const word of text.split(/\s+/).filter(Boolean)) {
      if (doc.getTextWidth(word) > maxWidthMm) {
        if (line) {
          lines.push(line)
          line = ''
        }
        pushWord(word)
        continue
      }
      const candidate = line ? `${line} ${word}` : word
      if (doc.getTextWidth(candidate) <= maxWidthMm) {
        line = candidate
      } else {
        lines.push(line)
        line = word
      }
    }
    if (line) lines.push(line)
    return lines.length > 0 ? lines : ['']
  }

  // ---- Column widths: sqrt-scaled content weights, min-width floor ----
  const formattedRows = data.rows.map((row) =>
    data.columns.map((col) => formatPdfCell(col.key, row[col.key])),
  )
  const weights = columns.map((col, idx) => {
    if (idx === 0) return 2.2
    let max = col.header.length
    for (let r = 0; r < formattedRows.length; r += 1) {
      max = Math.max(max, formattedRows[r][idx - 1]?.length ?? 0)
    }
    // sqrt compresses extremes: long names don't crush qty columns.
    return Math.sqrt(Math.min(Math.max(max, 8), 40))
  })
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  let colWidths = weights.map((w) => (usableWidth * w) / totalWeight)
  // Floor: every column gets at least ~6.5% of the usable width.
  const minWidth = usableWidth * 0.065
  if (colWidths.some((w) => w < minWidth)) {
    colWidths = colWidths.map((w) => Math.max(w, minWidth))
    const scaled = colWidths.reduce((a, b) => a + b, 0)
    colWidths = colWidths.map((w) => (w / scaled) * usableWidth)
  }
  const colX: number[] = []
  {
    let x = margin
    for (const w of colWidths) {
      colX.push(x)
      x += w
    }
  }

  const textInCell = (
    lines: string[],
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
    lines.forEach((line, lineIdx) => {
      doc.text(line, tx, y + lineIdx * lineHeight, { align })
    })
  }

  const drawHeader = (headerY: number): number => {
    const wrappedHeaders = columns.map((col, i) =>
      wrapText(col.header, Math.max(colWidths[i] - 4, 8), true),
    )
    const headerLines = Math.max(...wrappedHeaders.map((c) => c.length), 1)
    const headerHeight = Math.max(8, headerLines * lineHeight + 3.5)
    doc.setFillColor(...SLATE_100)
    doc.setDrawColor(...SLATE_200)
    doc.rect(margin, headerY, usableWidth, headerHeight, 'FD')
    doc.setFontSize(bodySize - 0.5)
    doc.setTextColor(...SLATE_700)
    wrappedHeaders.forEach((lines, i) => {
      textInCell(lines, i, headerY + 5, columns[i].align, true)
    })
    return headerHeight
  }

  let y = 33
  y += drawHeader(y) + 1

  doc.setFontSize(bodySize)
  for (let r = 0; r < formattedRows.length; r += 1) {
    const cells = [String(r + 1), ...formattedRows[r]]
    const wrapped = cells.map((cell, i) =>
      wrapText(cell, Math.max(colWidths[i] - 4, 8), false),
    )
    const lineCount = Math.max(...wrapped.map((c) => c.length), 1)
    const rowHeight = Math.max(6.5, lineCount * lineHeight + 3)

    if (y + rowHeight > pageBottom) {
      doc.addPage()
      y = margin
      y += drawHeader(y) + 1
    }

    if (r % 2 === 1) {
      doc.setFillColor(...SLATE_50)
      doc.rect(margin, y, usableWidth, rowHeight, 'F')
    }

    doc.setTextColor(...SLATE_900)
    wrapped.forEach((lines, i) => {
      textInCell(lines, i, y + 4.6, columns[i].align, false)
    })
    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.2)
    doc.line(margin, y + rowHeight, right, y + rowHeight)
    y += rowHeight
  }

  // ---- Totals row (always printed — moves to a new page if needed) ----
  const totals = computeReportTotals(
    data.rows,
    data.columns.map((c) => c.key),
  )
  const totalEntries = Object.entries(totals)
  const totalsHeight = 8
  if (y + totalsHeight > pageBottom) {
    doc.addPage()
    y = margin
    y += drawHeader(y) + 1
  }

  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.2)
  doc.line(margin, y, right, y)
  if (totalEntries.length > 0) {
    doc.setFillColor(...SLATE_100)
    doc.rect(margin, y, usableWidth, totalsHeight, 'F')
    doc.setFontSize(bodySize)
    doc.setTextColor(...SLATE_900)
    const firstTotalDataIdx = data.columns.findIndex(
      (c) => totals[c.key] !== undefined,
    )
    // Label ends where the first total column begins (no overlap).
    const labelEndX =
      firstTotalDataIdx >= 0
        ? colX[firstTotalDataIdx + 1] - 2
        : right - 2
    doc.setFont('helvetica', 'bold')
    doc.text('TOTAL', labelEndX, y + 5.3, { align: 'right' })
    for (const [key, sum] of totalEntries) {
      const idx = data.columns.findIndex((c) => c.key === key)
      if (idx < 0) continue
      textInCell([formatPdfCell(key, sum)], idx + 1, y + 5.3, 'right', true)
    }
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(bodySize)
    doc.setTextColor(...SLATE_700)
    doc.text(`Total Records: ${data.rows.length}`, margin + 2, y + 5.5)
  }
  y += totalsHeight

  // Footer: page numbers on every page
  const pageCount = doc.getNumberOfPages()
  for (let p = 1; p <= pageCount; p += 1) {
    doc.setPage(p)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_500)
    doc.text('Mac PO CRM', margin, pageHeight - 8)
    doc.text(`Page ${p} of ${pageCount}`, right, pageHeight - 8, {
      align: 'right',
    })
  }

  const fileName = sanitizeFileName(data.fileNameBase)
  doc.setProperties({ title: fileName })
  doc.save(`${fileName}.pdf`)
}
