import { formatDateDDMMYYYY } from '@/lib/date-format'
import type { CompanyDetails, PoRecord, PoSubRecord } from '@/types/po'

export interface PurchaseSlipCompanyInfo {
  name: string
  address: string
  gstin: string
}

export interface PurchaseSlipVendorInfo {
  name: string
  address: string
  gstin: string
  contact: string
}

export interface PurchaseSlipDeliverToInfo {
  name: string
  address: string
  gstin: string
}

export interface PurchaseSlipItem {
  key: string
  index: number
  name: string
  meta: string
  remark: string
  hsnSac: string
  qty: number
  qtyDisplay: string
  rate: number
  amount: number
  cgstRate: number
  cgstAmount: number
  sgstRate: number
  sgstAmount: number
  igstRate: number
  igstAmount: number
}

export interface PurchaseSlipModel {
  poNumber: string
  poDate: string
  refNumber: string
  placeOfSupply: string
  company: PurchaseSlipCompanyInfo
  vendor: PurchaseSlipVendorInfo
  deliverTo: PurchaseSlipDeliverToInfo
  isInterState: boolean
  items: PurchaseSlipItem[]
  subTotal: number
  cgstTotal: number
  sgstTotal: number
  igstTotal: number
  grandTotal: number
  cgstLabel: string
  sgstLabel: string
  igstLabel: string
}

type Rgb = [number, number, number]

const SLATE_900: Rgb = [15, 23, 42]
const SLATE_700: Rgb = [51, 65, 85]
const SLATE_600: Rgb = [71, 85, 105]
const SLATE_500: Rgb = [100, 116, 139]
const SLATE_400: Rgb = [148, 163, 184]
const SLATE_100: Rgb = [241, 245, 249]
const SLATE_50: Rgb = [248, 250, 252]

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : 0
  }
  return 0
}

function hasValue(value: unknown): boolean {
  return value !== null && value !== undefined && String(value).trim() !== ''
}

function roundTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function formatSlipAmount(value: number): string {
  return (Number.isFinite(value) ? value : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatSlipQty(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Number.isInteger(value)) return String(value)
  return value.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export function formatSlipPercent(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return Number.isInteger(value) ? String(value) : String(roundTwo(value))
}

function formatStateName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\b[a-z]/g, (char) => char.toUpperCase())
}

function isOrderedSub(sub: PoSubRecord): boolean {
  return (
    sub.po_sub_isOrder === 1 ||
    sub.po_sub_isOrder === true ||
    String(sub.po_sub_isOrder) === '1'
  )
}

function buildTaxLabel(label: string, rates: number[]): string {
  const unique = Array.from(
    new Set(
      rates
        .filter((rate) => rate > 0)
        .map((rate) => roundTwo(rate)),
    ),
  )
  if (unique.length === 1) {
    return `${label} (${formatSlipPercent(unique[0])}%)`
  }
  return label
}

function textOrDash(value: unknown): string {
  if (value === null || value === undefined) return '—'
  const text = String(value).trim()
  return text || '—'
}

export function buildPurchaseSlipModel(
  po: PoRecord,
  company: CompanyDetails | null,
): PurchaseSlipModel {
  const orderedSubs = (po.subs ?? []).filter(isOrderedSub)

  const companyState = String(company?.company_state ?? '').trim()
  const vendorState = String(po.vendor_state ?? '').trim()
  const normalizedCompanyState = companyState.toLowerCase()
  const normalizedVendorState = vendorState.toLowerCase()

  let isInterState: boolean
  if (normalizedCompanyState && normalizedVendorState) {
    isInterState = normalizedCompanyState !== normalizedVendorState
  } else {
    isInterState = orderedSubs.some((sub) => {
      const igst = toNumber(sub.po_sub_igst)
      const cgst = toNumber(sub.po_sub_cgst)
      const sgst = toNumber(sub.po_sub_sgst)
      return igst > 0 && cgst === 0 && sgst === 0
    })
  }

  const items: PurchaseSlipItem[] = orderedSubs.map((sub, idx) => {
    const qty = toNumber(sub.po_sub_order_qnty)
    const rate = toNumber(sub.po_sub_purchase_rate)
    const amount = hasValue(sub.po_sub_purchase_amount)
      ? roundTwo(toNumber(sub.po_sub_purchase_amount))
      : roundTwo(rate * qty)

    const cgstRate = toNumber(sub.po_sub_cgst)
    const sgstRate = toNumber(sub.po_sub_sgst)
    const igstRate = toNumber(sub.po_sub_igst)
    const cgstAmount = roundTwo((amount * cgstRate) / 100)
    const sgstAmount = roundTwo((amount * sgstRate) / 100)
    const igstAmount = roundTwo((amount * igstRate) / 100)

    const brand = String(sub.product_brand_name ?? '').trim()
    const moduleName = String(sub.product_module ?? '').trim()
    const meta = [brand, moduleName].filter(Boolean).join(' · ')

    return {
      key: String(sub.id ?? `row-${idx}`),
      index: idx + 1,
      name:
        String(sub.product_name ?? '').trim() ||
        `Product #${sub.po_sub_product_id}`,
      meta,
      remark: String(sub.po_sub_remarks ?? '').trim(),
      hsnSac: textOrDash(
        sub.product_hsn_sac ?? sub.product_hsn ?? sub.hsn_sac ?? sub.hsn_code,
      ),
      qty,
      qtyDisplay: formatSlipQty(qty),
      rate,
      amount,
      cgstRate,
      cgstAmount,
      sgstRate,
      sgstAmount,
      igstRate,
      igstAmount,
    }
  })

  const subTotal = roundTwo(items.reduce((acc, item) => acc + item.amount, 0))
  const cgstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.cgstAmount, 0),
  )
  const sgstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.sgstAmount, 0),
  )
  const igstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.igstAmount, 0),
  )
  const grandTotal = roundTwo(subTotal + cgstTotal + sgstTotal + igstTotal)

  const companyName = String(company?.company_name ?? '').trim() || 'Mac PO CRM'
  const companyAddress = String(company?.company_address ?? '').trim()
  const companyGstin = String(company?.company_gst ?? '').trim()

  const vendorContactName = String(po.vendor_contact_name ?? '').trim()
  const vendorContactMobile = String(po.vendor_contact_mobile ?? '').trim()
  const vendorContact = [vendorContactName, vendorContactMobile]
    .filter(Boolean)
    .join(' · ')

  const buyerName = String(po.project?.buyer_name ?? '').trim()

  return {
    poNumber:
      String(po.po_ref ?? '').trim() ||
      (po.po_no ? `PO-${String(po.po_no)}` : `PO #${po.id}`),
    poDate: formatDateDDMMYYYY(po.po_date),
    refNumber:
      String(po.project_ref ?? '').trim() ||
      String(po.project_ref_rev ?? '').trim() ||
      '—',
    placeOfSupply: companyState ? formatStateName(companyState) : '—',
    company: {
      name: companyName,
      address: companyAddress,
      gstin: companyGstin,
    },
    vendor: {
      name: textOrDash(po.vendor_name),
      address: String(po.vendor_address ?? '').trim(),
      gstin: String(po.vendor_gst ?? '').trim(),
      contact: vendorContact,
    },
    deliverTo: {
      name: buyerName || '—',
      address: companyAddress,
      gstin: companyGstin,
    },
    isInterState,
    items,
    subTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    grandTotal,
    cgstLabel: buildTaxLabel(
      'CGST',
      items.map((item) => item.cgstRate),
    ),
    sgstLabel: buildTaxLabel(
      'SGST',
      items.map((item) => item.sgstRate),
    ),
    igstLabel: buildTaxLabel(
      'IGST',
      items.map((item) => item.igstRate),
    ),
  }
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

function sanitizeFileName(value: string): string {
  return value.replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'receipt'
}

interface InfoBlock {
  lines: string[]
  fontStyle: 'normal' | 'bold'
  fontSize: number
  lineHeight: number
  color: Rgb
}

export async function generatePurchaseSlipPdf(
  model: PurchaseSlipModel,
  fileNameBase: string,
): Promise<void> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  const margin = 12
  const pageWidth = 210
  const pageHeight = 297
  const right = pageWidth - margin
  const usableWidth = right - margin
  const pageBottom = pageHeight - 18

  const splitLines = (
    text: string,
    fontStyle: 'normal' | 'bold',
    fontSize: number,
    maxWidth: number,
  ): string[] => {
    if (!text) return []
    doc.setFont('helvetica', fontStyle)
    doc.setFontSize(fontSize)
    return doc.splitTextToSize(text, maxWidth) as string[]
  }

  const drawAlignedText = (
    text: string,
    x: number,
    y: number,
    align: 'left' | 'center' | 'right',
  ) => {
    doc.text(text, x, y, { align })
  }

  const logo = await loadLogoDataUrl()

  // ── Header: logo + company details + document title ──────────────────
  const headerTop = margin
  const hasLogo = Boolean(logo)
  const logoSize = 13
  const textX = hasLogo ? margin + 2 + logoSize + 3 : margin + 3
  const titleWidth = 68
  const companyMaxWidth = right - 3 - titleWidth - textX

  const companyNameLines = splitLines(
    model.company.name,
    'bold',
    10.5,
    companyMaxWidth,
  )
  const companyAddressLines = splitLines(
    model.company.address,
    'normal',
    8,
    companyMaxWidth,
  )
  const companyLeftHeight =
    companyNameLines.length * 4.3 +
    companyAddressLines.length * 3.5 +
    (model.company.gstin ? 4.2 : 0)
  const headerHeight = Math.max(24, companyLeftHeight + 6.5)

  doc.setLineWidth(0.3)
  doc.setDrawColor(...SLATE_400)
  doc.rect(margin, headerTop, usableWidth, headerHeight)

  if (logo) {
    const format = logo.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(logo, format, margin + 2, headerTop + 4, logoSize, logoSize)
  } else {
    doc.setFillColor(...SLATE_100)
    doc.rect(margin + 2, headerTop + 4, logoSize, logoSize, 'F')
  }

  let headerTextY = headerTop + 5.8
  doc.setTextColor(...SLATE_900)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  companyNameLines.forEach((line) => {
    doc.text(line, textX, headerTextY)
    headerTextY += 4.3
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_600)
  companyAddressLines.forEach((line) => {
    doc.text(line, textX, headerTextY)
    headerTextY += 3.5
  })

  if (model.company.gstin) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_900)
    doc.text(`GSTIN ${model.company.gstin}`, textX, headerTextY + 0.2)
  }

  doc.setFont('times', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(...SLATE_900)
  doc.text('PURCHASE', right - 3, headerTop + 10.5, { align: 'right' })
  doc.text('ORDER', right - 3, headerTop + 18, { align: 'right' })

  // ── Meta: PO number / date / ref + place of supply ───────────────────
  let y = headerTop + headerHeight
  const metaHeight = 18.5
  const metaDividerX = margin + 112

  doc.setDrawColor(...SLATE_400)
  doc.setLineWidth(0.3)
  doc.rect(margin, y, usableWidth, metaHeight)
  doc.line(metaDividerX, y, metaDividerX, y + metaHeight)

  const metaRows: Array<[string, string]> = [
    ['Purchase Order#', model.poNumber],
    ['Date', model.poDate],
    ['Ref#', model.refNumber],
  ]
  const metaLabelX = margin + 3
  const metaValueX = margin + 50
  const metaValueWidth = metaDividerX - metaValueX - 3

  doc.setFontSize(8.5)
  metaRows.forEach(([label, value], idx) => {
    const rowY = y + 5 + idx * 5.2
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(...SLATE_700)
    doc.text(label, metaLabelX, rowY)

    const lines = splitLines(`: ${value}`, 'bold', 8.5, metaValueWidth)
    doc.setTextColor(...SLATE_900)
    doc.text(lines[0] ?? '', metaValueX, rowY)
  })

  const supplyLabelX = metaDividerX + 3
  const supplyValueX = metaDividerX + 42
  const supplyValueWidth = right - 3 - supplyValueX
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_700)
  doc.text('Place Of Supply', supplyLabelX, y + 5)
  const supplyLines = splitLines(
    `: ${model.placeOfSupply}`,
    'bold',
    8.5,
    supplyValueWidth,
  )
  doc.setTextColor(...SLATE_900)
  doc.text(supplyLines[0] ?? '', supplyValueX, y + 5)

  // ── Vendor address / Deliver To ──────────────────────────────────────
  y += metaHeight
  const addressTop = y
  const halfWidth = usableWidth / 2
  const addressTextWidth = halfWidth - 6

  const vendorBlocks: InfoBlock[] = [
    {
      lines: splitLines(model.vendor.name, 'bold', 9, addressTextWidth),
      fontStyle: 'bold',
      fontSize: 9,
      lineHeight: 4.2,
      color: SLATE_900,
    },
  ]
  if (model.vendor.address) {
    vendorBlocks.push({
      lines: splitLines(
        model.vendor.address,
        'normal',
        8,
        addressTextWidth,
      ),
      fontStyle: 'normal',
      fontSize: 8,
      lineHeight: 3.6,
      color: SLATE_700,
    })
  }
  if (model.vendor.contact) {
    vendorBlocks.push({
      lines: splitLines(
        `Contact: ${model.vendor.contact}`,
        'normal',
        8,
        addressTextWidth,
      ),
      fontStyle: 'normal',
      fontSize: 8,
      lineHeight: 3.6,
      color: SLATE_700,
    })
  }
  if (model.vendor.gstin) {
    vendorBlocks.push({
      lines: splitLines(
        `GSTIN ${model.vendor.gstin}`,
        'bold',
        8,
        addressTextWidth,
      ),
      fontStyle: 'bold',
      fontSize: 8,
      lineHeight: 4,
      color: SLATE_900,
    })
  }

  const deliverBlocks: InfoBlock[] = [
    {
      lines: splitLines(model.deliverTo.name, 'bold', 9, addressTextWidth),
      fontStyle: 'bold',
      fontSize: 9,
      lineHeight: 4.2,
      color: SLATE_900,
    },
  ]
  if (model.deliverTo.address) {
    deliverBlocks.push({
      lines: splitLines(
        model.deliverTo.address,
        'normal',
        8,
        addressTextWidth,
      ),
      fontStyle: 'normal',
      fontSize: 8,
      lineHeight: 3.6,
      color: SLATE_700,
    })
  }
  if (model.deliverTo.gstin) {
    deliverBlocks.push({
      lines: splitLines(
        `GSTIN ${model.deliverTo.gstin}`,
        'bold',
        8,
        addressTextWidth,
      ),
      fontStyle: 'bold',
      fontSize: 8,
      lineHeight: 4,
      color: SLATE_900,
    })
  }

  const blocksHeight = (blocks: InfoBlock[]) =>
    blocks.reduce(
      (acc, block) => acc + block.lines.length * block.lineHeight,
      0,
    )
  const addressHeaderHeight = 6.5
  const addressContentHeight = Math.max(
    blocksHeight(vendorBlocks),
    blocksHeight(deliverBlocks),
  )
  const addressHeight = addressHeaderHeight + addressContentHeight + 4.5

  doc.setDrawColor(...SLATE_400)
  doc.setLineWidth(0.3)
  doc.rect(margin, addressTop, usableWidth, addressHeight)
  doc.line(
    margin,
    addressTop + addressHeaderHeight,
    right,
    addressTop + addressHeaderHeight,
  )
  doc.line(
    margin + halfWidth,
    addressTop,
    margin + halfWidth,
    addressTop + addressHeight,
  )

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(...SLATE_900)
  doc.text('Vendor Address', margin + 3, addressTop + 4.4)
  doc.text('Deliver To', margin + halfWidth + 3, addressTop + 4.4)

  const drawBlocks = (blocks: InfoBlock[], x: number) => {
    let blockY = addressTop + addressHeaderHeight + 4.2
    blocks.forEach((block) => {
      doc.setFont('helvetica', block.fontStyle)
      doc.setFontSize(block.fontSize)
      doc.setTextColor(...block.color)
      block.lines.forEach((line) => {
        doc.text(line, x, blockY)
        blockY += block.lineHeight
      })
    })
  }
  drawBlocks(vendorBlocks, margin + 3)
  drawBlocks(deliverBlocks, margin + halfWidth + 3)

  // ── Items table ──────────────────────────────────────────────────────
  y = addressTop + addressHeight
  const headerHeight2 = 11
  const intraWidths = [6, 54, 15, 14, 20, 13, 13, 13, 13, 25]
  const interWidths = [6, 64, 17, 15, 22, 18.5, 18.5, 25]
  const widths = model.isInterState ? interWidths : intraWidths

  const buildPositions = (colWidths: number[]): number[] => {
    const positions: number[] = [margin]
    let x = margin
    for (const width of colWidths) {
      x += width
      positions.push(x)
    }
    return positions
  }
  const positions = buildPositions(widths)

  const drawItemsHeader = (topY: number): number => {
    doc.setFillColor(...SLATE_50)
    doc.setDrawColor(...SLATE_400)
    doc.setLineWidth(0.3)
    doc.rect(margin, topY, usableWidth, headerHeight2, 'FD')

    const fullBoundaryIdx = model.isInterState
      ? [0, 1, 2, 3, 4, 5, 7, 8]
      : [0, 1, 2, 3, 4, 5, 7, 9, 10]

    fullBoundaryIdx.forEach((idx) => {
      if (idx === 0 || idx === positions.length - 1) return
      doc.line(positions[idx], topY, positions[idx], topY + headerHeight2)
    })

    if (model.isInterState) {
      // IGST spans columns 5..6 (positions[5] to positions[7])
      const groupStart = positions[5]
      const groupEnd = positions[7]
      const groupMid = positions[6]
      doc.setFillColor(...SLATE_50)
      doc.rect(groupStart, topY, groupEnd - groupStart, headerHeight2, 'FD')
      doc.line(groupStart, topY + 5.5, groupEnd, topY + 5.5)
      doc.line(
        groupMid,
        topY + 5.5,
        groupMid,
        topY + headerHeight2,
      )
    } else {
      // CGST spans columns 5..6, SGST spans 7..8
      const groups: Array<[number, number, number]> = [
        [positions[5], positions[6], positions[7]],
        [positions[7], positions[8], positions[9]],
      ]
      groups.forEach(([start, mid, end]) => {
        doc.setFillColor(...SLATE_50)
        doc.rect(start, topY, end - start, headerHeight2, 'FD')
        doc.line(start, topY + 5.5, end, topY + 5.5)
        doc.line(mid, topY + 5.5, mid, topY + headerHeight2)
      })
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...SLATE_900)

    const centerText = (
      text: string,
      startIdx: number,
      endIdx: number,
      baseline: number,
    ) => {
      const cx = (positions[startIdx] + positions[endIdx]) / 2
      doc.text(text, cx, baseline, { align: 'center' })
    }

    if (model.isInterState) {
      centerText('#', 0, 1, topY + 6.9)
      centerText('Item & Description', 1, 2, topY + 6.9)
      centerText('HSN/SAC', 2, 3, topY + 6.9)
      centerText('Qty', 3, 4, topY + 6.9)
      centerText('Rate', 4, 5, topY + 6.9)
      centerText('Amount', 7, 8, topY + 6.9)

      centerText('IGST', 5, 7, topY + 4)
      centerText('%', 5, 6, topY + 9.4)
      centerText('Amt', 6, 7, topY + 9.4)
    } else {
      centerText('#', 0, 1, topY + 6.9)
      centerText('Item & Description', 1, 2, topY + 6.9)
      centerText('HSN/SAC', 2, 3, topY + 6.9)
      centerText('Qty', 3, 4, topY + 6.9)
      centerText('Rate', 4, 5, topY + 6.9)
      centerText('Amount', 9, 10, topY + 6.9)

      centerText('CGST', 5, 7, topY + 4)
      centerText('%', 5, 6, topY + 9.4)
      centerText('Amt', 6, 7, topY + 9.4)
      centerText('SGST', 7, 9, topY + 4)
      centerText('%', 7, 8, topY + 9.4)
      centerText('Amt', 8, 9, topY + 9.4)
    }
    doc.setDrawColor(...SLATE_400)
    doc.setLineWidth(0.3)
    doc.rect(margin, topY, usableWidth, headerHeight2)
    return headerHeight2
  }

  y += drawItemsHeader(y)

  if (model.items.length === 0) {
    const emptyHeight = 10
    doc.setDrawColor(...SLATE_400)
    doc.setLineWidth(0.3)
    doc.rect(margin, y, usableWidth, emptyHeight)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_500)
    doc.text('No ordered items found.', margin + usableWidth / 2, y + 6, {
      align: 'center',
    })
    y += emptyHeight
  }

  const itemColX = positions[1]
  const itemColWidth = widths[1]
  const nameLineHeight = 3.8
  const subLineHeight = 3.1

  const computeRowMetrics = (item: PurchaseSlipItem) => {
    const nameLines = splitLines(item.name, 'normal', 8.5, itemColWidth - 4)
    const subLines: string[] = []
    if (item.meta) {
      subLines.push(
        ...splitLines(item.meta, 'normal', 6.8, itemColWidth - 4),
      )
    }
    if (item.remark) {
      subLines.push(
        ...splitLines(
          `Remark: ${item.remark}`,
          'normal',
          6.8,
          itemColWidth - 4,
        ),
      )
    }
    const contentHeight =
      nameLines.length * nameLineHeight + subLines.length * subLineHeight
    const rowHeight = Math.max(7.6, contentHeight + 3)
    return { nameLines, subLines, rowHeight }
  }

  const drawDataRow = (item: PurchaseSlipItem, rowTop: number) => {
    const { nameLines, subLines, rowHeight } = computeRowMetrics(item)

    doc.setDrawColor(...SLATE_400)
    doc.setLineWidth(0.25)
    widths.forEach((width, idx) => {
      doc.rect(positions[idx], rowTop, width, rowHeight)
    })

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_700)
    drawAlignedText(
      String(item.index),
      (positions[0] + positions[1]) / 2,
      rowTop + 4.6,
      'center',
    )

    // Item & description
    let textY = rowTop + 4.4
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_900)
    nameLines.forEach((line) => {
      doc.text(line, itemColX + 2, textY)
      textY += nameLineHeight
    })
    if (subLines.length > 0) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(6.8)
      doc.setTextColor(...SLATE_500)
      subLines.forEach((line) => {
        doc.text(line, itemColX + 2, textY - 0.6)
        textY += subLineHeight
      })
    }

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...SLATE_700)
    const codeWidth = widths[2] - 2
    const code = item.hsnSac === '—' ? '-' : item.hsnSac
    const codeSize = 8.5 * codeWidth / Math.max(codeWidth, doc.getTextWidth(code))
    doc.setFontSize(codeSize)
    drawAlignedText(code, positions[2] + 1, rowTop + 4.6, 'left')
    doc.setFontSize(8.5)
    drawAlignedText(item.qtyDisplay, positions[4] - 1.8, rowTop + 4.6, 'right')
    drawAlignedText(
      formatSlipAmount(item.rate),
      positions[5] - 1.8,
      rowTop + 4.6,
      'right',
    )

    if (model.isInterState) {
      drawAlignedText(
        `${formatSlipPercent(item.igstRate)}%`,
        positions[6] - 1.2,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        formatSlipAmount(item.igstAmount),
        positions[7] - 1.8,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        formatSlipAmount(item.amount),
        positions[8] - 1.8,
        rowTop + 4.6,
        'right',
      )
    } else {
      drawAlignedText(
        `${formatSlipPercent(item.cgstRate)}%`,
        positions[6] - 1.2,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        formatSlipAmount(item.cgstAmount),
        positions[7] - 1.8,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        `${formatSlipPercent(item.sgstRate)}%`,
        positions[8] - 1.2,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        formatSlipAmount(item.sgstAmount),
        positions[9] - 1.8,
        rowTop + 4.6,
        'right',
      )
      drawAlignedText(
        formatSlipAmount(item.amount),
        positions[10] - 1.8,
        rowTop + 4.6,
        'right',
      )
    }

    doc.setTextColor(...SLATE_900)
    return rowHeight
  }

  for (const item of model.items) {
    const { rowHeight } = computeRowMetrics(item)
    if (y + rowHeight > pageBottom) {
      doc.addPage()
      y = margin
      y += drawItemsHeader(y)
    }
    y += drawDataRow(item, y)
  }

  // ── Summary box (right half) ─────────────────────────────────────────
  const summaryRows: Array<{ label: string; value: string; bold?: boolean }> =
    model.isInterState
      ? [
          { label: 'Sub Total', value: formatSlipAmount(model.subTotal) },
          {
            label: model.igstLabel,
            value: formatSlipAmount(model.igstTotal),
          },
          {
            label: 'Total (INR)',
            value: formatSlipAmount(model.grandTotal),
            bold: true,
          },
        ]
      : [
          { label: 'Sub Total', value: formatSlipAmount(model.subTotal) },
          {
            label: model.cgstLabel,
            value: formatSlipAmount(model.cgstTotal),
          },
          {
            label: model.sgstLabel,
            value: formatSlipAmount(model.sgstTotal),
          },
          {
            label: 'Total (INR)',
            value: formatSlipAmount(model.grandTotal),
            bold: true,
          },
        ]

  const summaryLineHeight = 4.6
  const summaryHeight = summaryRows.length * summaryLineHeight + 4
  if (y + summaryHeight > pageBottom) {
    doc.addPage()
    y = margin
  }

  const summaryDividerX = margin + usableWidth / 2
  doc.setDrawColor(...SLATE_400)
  doc.setLineWidth(0.3)
  doc.rect(margin, y, usableWidth, summaryHeight)
  doc.line(summaryDividerX, y, summaryDividerX, y + summaryHeight)

  summaryRows.forEach((row, idx) => {
    const rowBaseline = y + 2 + idx * summaryLineHeight + 3.2
    if (row.bold) {
      doc.line(
        summaryDividerX,
        y + 2 + idx * summaryLineHeight,
        right,
        y + 2 + idx * summaryLineHeight,
      )
    }
    doc.setFont('helvetica', row.bold ? 'bold' : 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(...(row.bold ? SLATE_900 : SLATE_700))
    doc.text(row.label, right - 32, rowBaseline, { align: 'right' })
    doc.setTextColor(...SLATE_900)
    doc.text(row.value, right - 3, rowBaseline, { align: 'right' })
  })
  y += summaryHeight

  // ── Signature ────────────────────────────────────────────────────────
  y += 14
  if (y > pageBottom + 2) {
    doc.addPage()
    y = margin + 14
  }
  doc.setDrawColor(...SLATE_400)
  doc.setLineWidth(0.3)
  doc.line(right - 52, y, right, y)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...SLATE_500)
  doc.text('Authorised Signature', right, y + 4.2, { align: 'right' })

  const fileName = sanitizeFileName(fileNameBase)
  doc.setProperties({ title: fileName })
  doc.save(`${fileName}.pdf`)
}
