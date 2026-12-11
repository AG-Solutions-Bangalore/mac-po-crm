export interface ReceiptPdfMetaSection {
  title: string
  lines: string[]
}

export interface ReceiptPdfColumn {
  header: string
  align?: 'left' | 'center' | 'right'
  fraction?: number
}

export interface ReceiptPdfInput {
  fileNameBase: string
  heading: string
  reference: string
  dateLabel: string
  statusLabel?: string
  metaSections: ReceiptPdfMetaSection[]
  columns: ReceiptPdfColumn[]
  rows: Array<Array<string | number>>
  totalRow?: {
    label: string
    spanColumns: number
    cells: Record<number, string | number>
  }
}

const SLATE_900: [number, number, number] = [15, 23, 42]
const SLATE_700: [number, number, number] = [51, 65, 85]
const SLATE_600: [number, number, number] = [71, 85, 105]
const SLATE_500: [number, number, number] = [100, 116, 139]
const SLATE_200: [number, number, number] = [226, 232, 240]
const SLATE_100: [number, number, number] = [241, 245, 249]
const SLATE_50: [number, number, number] = [248, 250, 252]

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

function sanitizeFileName(value: string): string {
  return value.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'receipt'
}

export async function generateReceiptPdf(input: ReceiptPdfInput): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  const margin = 14
  const pageWidth = 210
  const right = pageWidth - margin
  const usableWidth = right - margin

  // Header
  const logo = await loadLogoDataUrl()
  if (logo) {
    const format = logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(logo, format, margin, 12, 12, 12)
  } else {
    doc.setFillColor(...SLATE_100)
    doc.setDrawColor(...SLATE_200)
    doc.roundedRect(margin, 12, 12, 12, 2, 2, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(...SLATE_900)
    doc.text('M', margin + 6, 20, { align: 'center' })
  }

  const textX = margin + 15
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_500)
  doc.text('MAC PO CRM', textX, 16.5)

  doc.setFontSize(16)
  doc.setTextColor(...SLATE_900)
  doc.text(input.heading, textX, 23.5)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...SLATE_900)
  doc.text(input.reference, right, 16.5, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...SLATE_600)
  doc.text(input.dateLabel, right, 21.5, { align: 'right' })
  if (input.statusLabel) {
    doc.text(input.statusLabel, right, 26, { align: 'right' })
  }

  // Divider
  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.4)
  doc.line(margin, 29, right, 29)

  // Meta sections (two boxes side by side)
  let y = 33
  if (input.metaSections.length > 0) {
    const gap = 4
    const boxWidth = (usableWidth - gap * (input.metaSections.length - 1)) / input.metaSections.length
    const wrappedSections = input.metaSections.map((section) => ({
      section,
      lines: section.lines.flatMap(
        (line) => doc.splitTextToSize(line, boxWidth - 6) as string[],
      ),
    }))
    const maxLines = Math.max(...wrappedSections.map((s) => s.lines.length))
    const boxHeight = 9 + maxLines * 4.6

    wrappedSections.forEach(({ section, lines }, idx) => {
      const x = margin + idx * (boxWidth + gap)
      doc.setFillColor(...SLATE_50)
      doc.setDrawColor(...SLATE_200)
      doc.setLineWidth(0.3)
      doc.roundedRect(x, y, boxWidth, boxHeight, 2, 2, 'FD')

      doc.setFont('helvetica', 'bold')
      doc.setFontSize(7.5)
      doc.setTextColor(...SLATE_500)
      doc.text(section.title.toUpperCase(), x + 3, y + 5.5)

      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(...SLATE_700)
      lines.forEach((part, partIdx) => {
        doc.text(part, x + 3, y + 11 + partIdx * 4.6)
      })
    })

    y += boxHeight + 6
  }

  // Table geometry
  const totalFraction = input.columns.reduce((acc, c) => acc + (c.fraction ?? 1), 0)
  const colWidths = input.columns.map((c) => usableWidth * ((c.fraction ?? 1) / totalFraction))
  const colX: number[] = []
  {
    let x = margin
    for (const w of colWidths) {
      colX.push(x)
      x += w
    }
  }

  const drawHeader = (headerY: number) => {
    doc.setFillColor(...SLATE_100)
    doc.setDrawColor(...SLATE_200)
    doc.rect(margin, headerY, usableWidth, 8, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_700)
    input.columns.forEach((col, i) => {
      const align = col.align ?? 'left'
      const tx = align === 'right' ? colX[i] + colWidths[i] - 2 : align === 'center' ? colX[i] + colWidths[i] / 2 : colX[i] + 2
      doc.text(col.header, tx, headerY + 5.3, { align })
    })
  }

  const drawRow = (row: Array<string | number>, rowY: number): number => {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...SLATE_900)

    const wrappedCells: string[][] = row.map((cell, i) =>
      doc.splitTextToSize(String(cell ?? ''), Math.max(colWidths[i] - 4, 8)),
    )
    const lineCount = Math.max(...wrappedCells.map((c) => c.length), 1)
    const rowHeight = Math.max(7, lineCount * 4 + 3)

    wrappedCells.forEach((lines, i) => {
      const align = input.columns[i]?.align ?? 'left'
      const tx = align === 'right' ? colX[i] + colWidths[i] - 2 : align === 'center' ? colX[i] + colWidths[i] / 2 : colX[i] + 2
      lines.forEach((line, lineIdx) => {
        doc.text(line, tx, rowY + 4.8 + lineIdx * 4, { align })
      })
    })

    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.2)
    doc.line(margin, rowY + rowHeight, right, rowY + rowHeight)
    return rowHeight
  }

  const pageBottom = 282
  drawHeader(y)
  y += 8

  doc.setDrawColor(...SLATE_200)
  doc.setLineWidth(0.2)
  doc.rect(margin, y - 8, usableWidth, 8 + 0, 'S')

  for (const row of input.rows) {
    // Estimate height for pagination
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    const wrappedCells = row.map((cell, i) =>
      doc.splitTextToSize(String(cell ?? ''), Math.max(colWidths[i] - 4, 8)),
    )
    const lineCount = Math.max(...wrappedCells.map((c) => c.length), 1)
    const rowHeight = Math.max(7, lineCount * 4 + 3)

    if (y + rowHeight > pageBottom) {
      doc.addPage()
      y = margin
      drawHeader(y)
      y += 8
    }
    y += drawRow(row, y)
  }

  // Total row
  if (input.totalRow && input.rows.length > 0) {
    doc.setFillColor(...SLATE_50)
    doc.rect(margin, y, usableWidth, 8, 'F')
    doc.setDrawColor(...SLATE_200)
    doc.line(margin, y, right, y)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    doc.setTextColor(...SLATE_900)

    const spanEndX = colX[input.totalRow.spanColumns - 1] + colWidths[input.totalRow.spanColumns - 1]
    doc.text(input.totalRow.label, spanEndX - 2, y + 5.3, { align: 'right' })

    Object.entries(input.totalRow.cells).forEach(([idxStr, value]) => {
      const i = Number(idxStr)
      if (!colWidths[i]) return
      const align = input.columns[i]?.align ?? 'left'
      const tx = align === 'right' ? colX[i] + colWidths[i] - 2 : align === 'center' ? colX[i] + colWidths[i] / 2 : colX[i] + 2
      doc.text(String(value), tx, y + 5.3, { align })
    })

    y += 8
  }

  // Signature
  y += 16
  if (y < 272) {
    doc.setDrawColor(...SLATE_200)
    doc.setLineWidth(0.3)
    doc.line(right - 56, y, right, y)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_500)
    doc.text('Authorised Signature', right, y + 4.5, { align: 'right' })
  }

  const fileName = sanitizeFileName(input.fileNameBase)
  doc.setProperties({ title: fileName })
  doc.save(`${fileName}.pdf`)
}
