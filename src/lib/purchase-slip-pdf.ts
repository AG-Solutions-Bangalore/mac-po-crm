import { formatDateDDMMYYYY } from '@/lib/date-format'
import type { CompanyDetails, PoProductCatalogItem, PoRecord, PoSubRecord } from '@/types/po'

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
  discountRate: number
  discountAmount: number
  discountLabel: string
  taxableAmount: number
  cgstTotal: number
  sgstTotal: number
  igstTotal: number
  grandTotal: number
  cgstLabel: string
  sgstLabel: string
  igstLabel: string
}

type Rgb = [number, number, number]
type FontStyle = 'normal' | 'bold'
type TextAlign = 'left' | 'center' | 'right'

const INK: Rgb = [17, 24, 39]
const TEXT: Rgb = [31, 41, 55]
const MUTED: Rgb = [75, 85, 99]
const SUBTLE: Rgb = [100, 116, 139]
const BORDER: Rgb = [148, 163, 184]
const INNER_BORDER: Rgb = [203, 213, 225]
const BAND: Rgb = [238, 242, 246]
const VENDOR_BLUE: Rgb = [30, 64, 175]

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
  products: PoProductCatalogItem[] = [],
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

  const rawDiscountRate = toNumber(po.po_vendor_discount)
  const discountRate = rawDiscountRate > 0 ? Math.min(rawDiscountRate, 100) : 0
  const discountLabel =
    discountRate > 0
      ? `Discount (${formatSlipPercent(discountRate)}%)`
      : 'Discount'

  const productsById = new Map(products.map((product) => [String(product.id), product]))
  const items: PurchaseSlipItem[] = orderedSubs.map((sub, idx) => {
    const qty = toNumber(sub.po_sub_order_qnty)
    const rate = toNumber(sub.po_sub_purchase_rate)
    const amount = hasValue(sub.po_sub_purchase_amount)
      ? roundTwo(toNumber(sub.po_sub_purchase_amount))
      : roundTwo(rate * qty)
    const taxableLineAmount =
      discountRate > 0 ? roundTwo(amount * (1 - discountRate / 100)) : amount

    const product = productsById.get(String(sub.po_sub_product_id))
    const hasSavedTax = [sub.po_sub_cgst, sub.po_sub_sgst, sub.po_sub_igst].some(hasValue)
    const gst = !hasSavedTax && normalizedCompanyState && normalizedVendorState
      ? toNumber(product?.product_tax)
      : 0
    const cgstRate = hasSavedTax ? toNumber(sub.po_sub_cgst) : isInterState ? 0 : gst / 2
    const sgstRate = hasSavedTax ? toNumber(sub.po_sub_sgst) : isInterState ? 0 : gst / 2
    const igstRate = hasSavedTax ? toNumber(sub.po_sub_igst) : isInterState ? gst : 0
    const cgstAmount = roundTwo((taxableLineAmount * cgstRate) / 100)
    const sgstAmount = roundTwo((taxableLineAmount * sgstRate) / 100)
    const igstAmount = roundTwo((taxableLineAmount * igstRate) / 100)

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
        sub.product_code ?? sub.product_hsn_sac ?? sub.product_hsn ?? sub.hsn_sac ?? sub.hsn_code,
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
  const discountAmount =
    discountRate > 0 ? roundTwo((subTotal * discountRate) / 100) : 0
  const taxableAmount = roundTwo(subTotal - discountAmount)
  const cgstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.cgstAmount, 0),
  )
  const sgstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.sgstAmount, 0),
  )
  const igstTotal = roundTwo(
    items.reduce((acc, item) => acc + item.igstAmount, 0),
  )
  const grandTotal = roundTwo(taxableAmount + cgstTotal + sgstTotal + igstTotal)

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
    discountRate,
    discountAmount,
    discountLabel,
    taxableAmount,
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

async function loadAssetDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('Failed to read asset'))
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

async function readImageSize(
  dataUrl: string,
): Promise<{ width: number; height: number } | null> {
  try {
    return await new Promise((resolve) => {
      const img = new Image()
      img.onload = () =>
        resolve({
          width: img.naturalWidth || 1,
          height: img.naturalHeight || 1,
        })
      img.onerror = () => resolve(null)
      img.src = dataUrl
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
  fontStyle: FontStyle
  fontSize: number
  lineHeight: number
  color: Rgb
}

export async function generatePurchaseSlipPdf(
  model: PurchaseSlipModel,
  fileNameBase: string,
) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  const [logoDataUrl, regularFontDataUrl, boldFontDataUrl] = await Promise.all([
    loadAssetDataUrl('/logo.png'),
    loadAssetDataUrl('/fonts/purchase-slip-regular.ttf'),
    loadAssetDataUrl('/fonts/purchase-slip-bold.ttf'),
  ])
  const logoMeta = logoDataUrl ? await readImageSize(logoDataUrl) : null

  let bodyFont = 'helvetica'
  let supportsRupee = false
  const regularFontBase64 = regularFontDataUrl?.split(',')[1]
  const boldFontBase64 = boldFontDataUrl?.split(',')[1]
  if (regularFontBase64 && boldFontBase64) {
    doc.addFileToVFS('PurchaseSlip-Regular.ttf', regularFontBase64)
    doc.addFont('PurchaseSlip-Regular.ttf', 'SlipSans', 'normal')
    doc.addFileToVFS('PurchaseSlip-Bold.ttf', boldFontBase64)
    doc.addFont('PurchaseSlip-Bold.ttf', 'SlipSans', 'bold')
    bodyFont = 'SlipSans'
    supportsRupee = true
  }
  const currencyPrefix = supportsRupee ? '₹' : 'INR '

  const PAGE_WIDTH = 210
  const PAGE_HEIGHT = 297
  const MARGIN = 10
  const CONTENT_X = MARGIN
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2
  const RIGHT = PAGE_WIDTH - MARGIN
  const PAGE_BOTTOM = PAGE_HEIGHT - MARGIN
  const SIGNATURE_LINE_Y = PAGE_BOTTOM - 19
  const SIGNATURE_TEXT_BASELINE = SIGNATURE_LINE_Y + 4.6
  const FOOTER_BASELINE = PAGE_BOTTOM - 4

  const setFont = (
    style: FontStyle,
    size: number,
    color: Rgb = INK,
  ): void => {
    doc.setFont(bodyFont, style)
    doc.setFontSize(size)
    doc.setTextColor(...color)
  }

  const splitLines = (
    text: string,
    style: FontStyle,
    size: number,
    maxWidth: number,
  ): string[] => {
    if (!text) return []
    doc.setFont(bodyFont, style)
    doc.setFontSize(size)
    return doc.splitTextToSize(text, maxWidth) as string[]
  }

  const drawHLine = (
    x1: number,
    x2: number,
    lineY: number,
    lineWidth = 0.25,
    color: Rgb = BORDER,
  ): void => {
    doc.setDrawColor(...color)
    doc.setLineWidth(lineWidth)
    doc.line(x1, lineY, x2, lineY)
  }

  const drawVLine = (
    x: number,
    y1: number,
    y2: number,
    lineWidth = 0.25,
    color: Rgb = BORDER,
  ): void => {
    doc.setDrawColor(...color)
    doc.setLineWidth(lineWidth)
    doc.line(x, y1, x, y2)
  }

  const drawFittedText = (
    text: string,
    x: number,
    baseline: number,
    options: {
      style: FontStyle
      size: number
      color: Rgb
      align: TextAlign
      maxWidth: number
      minSize?: number
    },
  ): void => {
    setFont(options.style, options.size, options.color)
    const width = doc.getTextWidth(text)
    if (width > options.maxWidth && width > 0) {
      const nextSize = Math.max(
        options.minSize ?? 5.4,
        options.size * (options.maxWidth / width),
      )
      doc.setFontSize(nextSize)
    }
    doc.text(text, x, baseline, { align: options.align })
  }

  // ── Header: logo | company details | document title ──────────────────
  const headerTop = MARGIN
  const logoColWidth = 30
  const titleColWidth = 64
  const companyX = CONTENT_X + logoColWidth
  const titleX = RIGHT - titleColWidth
  const companyWidth = titleX - companyX
  const companyTextX = companyX + 4
  const companyMaxWidth = companyWidth - 8

  const companyNameLines = splitLines(
    model.company.name,
    'bold',
    12.5,
    companyMaxWidth,
  )
  const companyAddressLines = splitLines(
    model.company.address,
    'normal',
    8.8,
    companyMaxWidth,
  )
  const companyNameLineHeight = 5.4
  const companyAddressLineHeight = 4.0
  const companyGstinHeight = 4.6
  const companyContentHeight =
    companyNameLines.length * companyNameLineHeight +
    (companyAddressLines.length > 0
      ? 1.4 + companyAddressLines.length * companyAddressLineHeight
      : 0) +
    (model.company.gstin ? 1.0 + companyGstinHeight : 0)
  const headerHeight = Math.max(30, companyContentHeight + 8)
  const headerBottom = headerTop + headerHeight

  drawVLine(companyX, headerTop, headerBottom, 0.3)
  drawVLine(titleX, headerTop, headerBottom, 0.3)
  drawHLine(CONTENT_X, RIGHT, headerBottom, 0.3)

  if (logoDataUrl) {
    const maxLogoWidth = 24
    const maxLogoHeight = 17
    const aspect = logoMeta ? logoMeta.width / logoMeta.height : 1
    let drawWidth = maxLogoWidth
    let drawHeight = drawWidth / aspect
    if (drawHeight > maxLogoHeight) {
      drawHeight = maxLogoHeight
      drawWidth = drawHeight * aspect
    }
    const logoX = CONTENT_X + (logoColWidth - drawWidth) / 2
    const logoY = headerTop + (headerHeight - drawHeight) / 2
    const format = logoDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG'
    doc.addImage(logoDataUrl, format, logoX, logoY, drawWidth, drawHeight)
  }

  let companyCursorY = headerTop + (headerHeight - companyContentHeight) / 2
  let companyBaseline = companyCursorY + 4.3
  setFont('bold', 12.5, INK)
  companyNameLines.forEach((line) => {
    doc.text(line, companyTextX, companyBaseline)
    companyBaseline += companyNameLineHeight
  })
  companyCursorY += companyNameLines.length * companyNameLineHeight

  if (companyAddressLines.length > 0) {
    companyCursorY += 1.4
    let addressBaseline = companyCursorY + 3.0
    setFont('normal', 8.8, MUTED)
    companyAddressLines.forEach((line) => {
      doc.text(line, companyTextX, addressBaseline)
      addressBaseline += companyAddressLineHeight
    })
    companyCursorY += companyAddressLines.length * companyAddressLineHeight
  }

  if (model.company.gstin) {
    companyCursorY += 1.0
    setFont('bold', 8.8, INK)
    doc.text(
      `GSTIN ${model.company.gstin}`,
      companyTextX,
      companyCursorY + 3.2,
    )
  }

  doc.setFont('times', 'bold')
  doc.setFontSize(26)
  doc.setTextColor(...INK)
  const titleBlockHeight = 16.6
  const titleTop = headerTop + (headerHeight - titleBlockHeight) / 2
  doc.text('PURCHASE', RIGHT - 5, titleTop + 6.2, { align: 'right' })
  doc.text('ORDER', RIGHT - 5, titleTop + 6.2 + 10.4, { align: 'right' })

  // ── Meta: PO number / date / ref + place of supply ───────────────────
  let y = headerBottom
  const metaTop = y
  const metaHeight = 22
  const metaBottom = metaTop + metaHeight
  const metaDividerX = CONTENT_X + 112
  drawVLine(metaDividerX, metaTop, metaBottom, 0.3)
  drawHLine(CONTENT_X, RIGHT, metaBottom, 0.3)

  const metaRows: Array<[string, string]> = [
    ['Purchase Order#', model.poNumber],
    ['Date', model.poDate],
    ['Ref#', model.refNumber],
  ]
  const metaLabelX = CONTENT_X + 4
  const metaValueX = CONTENT_X + 56
  const metaValueWidth = metaDividerX - metaValueX - 4
  const metaFirstBaseline = metaTop + 6.0
  const metaRowGap = 6.2

  metaRows.forEach(([label, value], idx) => {
    const rowBaseline = metaFirstBaseline + idx * metaRowGap
    setFont('normal', 8.8, TEXT)
    doc.text(label, metaLabelX, rowBaseline)
    const lines = splitLines(`: ${value}`, 'bold', 8.8, metaValueWidth)
    drawFittedText(lines[0] ?? '', metaValueX, rowBaseline, {
      style: 'bold',
      size: 8.8,
      color: INK,
      align: 'left',
      maxWidth: metaValueWidth,
    })
  })

  const supplyLabelX = metaDividerX + 4
  const supplyValueX = metaDividerX + 43
  const supplyValueWidth = RIGHT - 4 - supplyValueX
  setFont('normal', 8.8, TEXT)
  doc.text('Place Of Supply', supplyLabelX, metaFirstBaseline)
  const supplyLines = splitLines(
    `: ${model.placeOfSupply}`,
    'bold',
    8.8,
    supplyValueWidth,
  )
  drawFittedText(supplyLines[0] ?? '', supplyValueX, metaFirstBaseline, {
    style: 'bold',
    size: 8.8,
    color: INK,
    align: 'left',
    maxWidth: supplyValueWidth,
  })

  // ── Vendor address / Deliver To ──────────────────────────────────────
  y = metaBottom
  const addressTop = y
  const addressHeaderHeight = 6.8
  const midX = CONTENT_X + CONTENT_WIDTH / 2
  const halfTextWidth = CONTENT_WIDTH / 2 - 8

  const makeAddressBlocks = (
    name: string,
    address: string,
    contact: string,
    gstin: string,
    nameColor: Rgb,
  ): InfoBlock[] => {
    const blocks: InfoBlock[] = [
      {
        lines: splitLines(name, 'bold', 10, halfTextWidth),
        fontStyle: 'bold',
        fontSize: 10,
        lineHeight: 4.8,
        color: nameColor,
      },
    ]
    if (address) {
      blocks.push({
        lines: splitLines(address, 'normal', 8.7, halfTextWidth),
        fontStyle: 'normal',
        fontSize: 8.7,
        lineHeight: 4.0,
        color: TEXT,
      })
    }
    if (contact) {
      blocks.push({
        lines: splitLines(contact, 'normal', 8.3, halfTextWidth),
        fontStyle: 'normal',
        fontSize: 8.3,
        lineHeight: 3.8,
        color: MUTED,
      })
    }
    if (gstin) {
      blocks.push({
        lines: splitLines(`GSTIN ${gstin}`, 'bold', 8.7, halfTextWidth),
        fontStyle: 'bold',
        fontSize: 8.7,
        lineHeight: 4.2,
        color: INK,
      })
    }
    return blocks
  }

  const vendorBlocks = makeAddressBlocks(
    model.vendor.name,
    model.vendor.address,
    model.vendor.contact ? `Contact: ${model.vendor.contact}` : '',
    model.vendor.gstin,
    VENDOR_BLUE,
  )
  const deliverBlocks = makeAddressBlocks(
    model.deliverTo.name,
    model.deliverTo.address,
    '',
    model.deliverTo.gstin,
    INK,
  )

  const blocksHeight = (blocks: InfoBlock[]): number =>
    blocks.reduce(
      (acc, block) => acc + block.lines.length * block.lineHeight,
      0,
    )
  const addressPadTop = 3.6
  const addressPadBottom = 4.0
  const addressContentHeight = Math.max(
    25,
    Math.max(blocksHeight(vendorBlocks), blocksHeight(deliverBlocks)) +
      addressPadTop +
      addressPadBottom,
  )
  const addressHeight = addressHeaderHeight + addressContentHeight
  const addressBottom = addressTop + addressHeight

  doc.setFillColor(...BAND)
  doc.rect(CONTENT_X, addressTop, CONTENT_WIDTH, addressHeaderHeight, 'F')
  drawHLine(
    CONTENT_X,
    RIGHT,
    addressTop + addressHeaderHeight,
    0.25,
    BORDER,
  )
  drawVLine(midX, addressTop, addressBottom, 0.3)
  drawHLine(CONTENT_X, RIGHT, addressBottom, 0.3)

  setFont('bold', 9, INK)
  doc.text('Vendor Address', CONTENT_X + 4, addressTop + 4.6)
  doc.text('Deliver To', midX + 4, addressTop + 4.6)

  const drawBlocks = (blocks: InfoBlock[], leftX: number): void => {
    let cursorY = addressTop + addressHeaderHeight + addressPadTop
    blocks.forEach((block) => {
      setFont(block.fontStyle, block.fontSize, block.color)
      block.lines.forEach((line) => {
        const baseline = cursorY + block.fontSize * 0.275
        doc.text(line, leftX, baseline)
        cursorY += block.lineHeight
      })
    })
  }
  drawBlocks(vendorBlocks, CONTENT_X + 4)
  drawBlocks(deliverBlocks, midX + 4)

  // ── Items table ──────────────────────────────────────────────────────
  y = addressBottom
  // const taxNames = ['CGST', 'SGST', 'IGST']
  // const widths = [8, 44, 17, 12, 18, 10, 13, 10, 13, 10, 13, 22]
  const widths = [8, 101, 20, 14, 21, 26]
  const positions: number[] = [CONTENT_X]
  let positionX = CONTENT_X
  widths.forEach((width) => {
    positionX += width
    positions.push(positionX)
  })

  // const tableHeaderHeight = 13
  const tableHeaderHeight = 10

  const drawTableHeader = (topY: number): number => {
    const bottomY = topY + tableHeaderHeight
    const midHeaderY = topY + tableHeaderHeight / 2

    doc.setFillColor(...BAND)
    doc.rect(CONTENT_X, topY, CONTENT_WIDTH, tableHeaderHeight, 'F')

    // for (const idx of [1, 2, 3, 4, 5, 7, 9, 11]) {
    for (const idx of [1, 2, 3, 4, 5]) {
      drawVLine(positions[idx], topY, bottomY, 0.3)
    }
    // drawHLine(positions[5], positions[11], midHeaderY, 0.25, INNER_BORDER)
    const fullBaseline = midHeaderY + 1.0
    // const groupBaseline = topY + 4.25
    // const subBaseline = topY + 10.35

    setFont('bold', 8.2, INK)
    doc.text('#', (positions[0] + positions[1]) / 2, fullBaseline, {
      align: 'center',
    })
    doc.text('Item & Description', positions[1] + 2.5, fullBaseline)
    doc.text(
      'HSN/SAC',
      (positions[2] + positions[3]) / 2,
      fullBaseline,
      { align: 'center' },
    )
    doc.text('Qty', positions[4] - 2.5, fullBaseline, { align: 'right' })
    doc.text('Rate', positions[5] - 2.5, fullBaseline, { align: 'right' })

    // taxNames.forEach((name, i) => {
    //   const start = 5 + i * 2
    //   const left = positions[start]
    //   const middle = positions[start + 1]
    //   const right = positions[start + 2]
    //   drawVLine(middle, midHeaderY, bottomY, 0.25)
    //   doc.text(name, (left + right) / 2, groupBaseline, { align: 'center' })
    //   doc.text('%', (left + middle) / 2, subBaseline, { align: 'center' })
    //   doc.text('Amt', (middle + right) / 2, subBaseline, { align: 'center' })
    // })
    doc.text('Amount', RIGHT - 2.5, fullBaseline, { align: 'right' })
    drawHLine(CONTENT_X, RIGHT, bottomY, 0.3)

    return tableHeaderHeight
  }

  const drawContinuationHeader = (): number => {
    const topY = MARGIN
    const height = 15
    setFont('bold', 9.5, INK)
    doc.text(model.company.name, CONTENT_X + 4, topY + 6.2)
    setFont('normal', 8.3, MUTED)
    doc.text(
      `Purchase Order#: ${model.poNumber}`,
      RIGHT - 4,
      topY + 6.2,
      { align: 'right' },
    )
    setFont('normal', 8, MUTED)
    doc.text(`Date: ${model.poDate}`, RIGHT - 4, topY + 11, {
      align: 'right',
    })
    drawHLine(CONTENT_X, RIGHT, topY + height, 0.3)
    return topY + height
  }

  y += drawTableHeader(y)

  if (model.items.length === 0) {
    const emptyHeight = 11
    drawHLine(CONTENT_X, RIGHT, y + emptyHeight, 0.25)
    setFont('normal', 8.6, SUBTLE)
    doc.text(
      'No ordered items found.',
      CONTENT_X + CONTENT_WIDTH / 2,
      y + 6.8,
      { align: 'center' },
    )
    y += emptyHeight
  }

  const itemColX = positions[1] + 2.5
  const itemColWidth = widths[1] - 5
  const itemNameSize = 8.7
  const itemNameLineHeight = 4.1
  const itemSubSize = 7.3
  const itemSubLineHeight = 3.4
  const rowPadY = 2.7
  const minRowHeight = 10.5

  const computeRowMetrics = (item: PurchaseSlipItem) => {
    const nameLines = splitLines(
      item.name,
      'bold',
      itemNameSize,
      itemColWidth,
    )
    const subLines: string[] = []
    if (item.meta) {
      subLines.push(
        ...splitLines(item.meta, 'normal', itemSubSize, itemColWidth),
      )
    }
    if (item.remark) {
      subLines.push(
        ...splitLines(
          `Remark: ${item.remark}`,
          'normal',
          itemSubSize,
          itemColWidth,
        ),
      )
    }
    const contentHeight =
      nameLines.length * itemNameLineHeight +
      subLines.length * itemSubLineHeight
    const rowHeight = Math.max(minRowHeight, contentHeight + rowPadY * 2)
    return { nameLines, subLines, rowHeight }
  }

  const drawDataRow = (
    item: PurchaseSlipItem,
    rowTop: number,
    rowHeight: number,
    metrics: ReturnType<typeof computeRowMetrics>,
  ): void => {
    const rowBottom = rowTop + rowHeight
    drawHLine(CONTENT_X, RIGHT, rowBottom, 0.25)
    for (let idx = 1; idx < positions.length - 1; idx += 1) {
      drawVLine(positions[idx], rowTop, rowBottom, 0.25)
    }

    const firstBaseline = rowTop + 5.9
    let textCursor = firstBaseline
    setFont('bold', itemNameSize, INK)
    metrics.nameLines.forEach((line) => {
      doc.text(line, itemColX, textCursor)
      textCursor += itemNameLineHeight
    })
    if (metrics.subLines.length > 0) {
      setFont('normal', itemSubSize, SUBTLE)
      let subBaseline = textCursor - 0.15
      metrics.subLines.forEach((line) => {
        doc.text(line, itemColX, subBaseline)
        subBaseline += itemSubLineHeight
      })
    }

    const numberSize = 8.6
    drawFittedText(
      String(item.index),
      (positions[0] + positions[1]) / 2,
      firstBaseline,
      {
        style: 'normal',
        size: numberSize,
        color: TEXT,
        align: 'center',
        maxWidth: widths[0] - 2,
      },
    )
    drawFittedText(item.hsnSac, positions[2] + 2.5, firstBaseline, {
      style: 'normal',
      size: numberSize,
      color: TEXT,
      align: 'left',
      maxWidth: widths[2] - 5,
    })
    drawFittedText(item.qtyDisplay, positions[4] - 2.5, firstBaseline, {
      style: 'normal',
      size: numberSize,
      color: TEXT,
      align: 'right',
      maxWidth: widths[3] - 5,
    })
    drawFittedText(
      formatSlipAmount(item.rate),
      positions[5] - 2.5,
      firstBaseline,
      {
        style: 'normal',
        size: numberSize,
        color: TEXT,
        align: 'right',
        maxWidth: widths[4] - 5,
      },
    )

    const cells = [
      // formatSlipPercent(item.cgstRate) + '%', formatSlipAmount(item.cgstAmount),
      // formatSlipPercent(item.sgstRate) + '%', formatSlipAmount(item.sgstAmount),
      // formatSlipPercent(item.igstRate) + '%', formatSlipAmount(item.igstAmount),
      formatSlipAmount(item.amount),
    ]
    cells.forEach((value, i) => {
      const col = 5 + i
      drawFittedText(value, positions[col + 1] - 1.2, firstBaseline, {
        style: 'normal',
        size: numberSize,
        // color: col === 11 ? INK : TEXT,
        color: col === 5 ? INK : TEXT,
        align: 'right',
        maxWidth: widths[col] - 2.4,
      })
    })
  }

  for (const item of model.items) {
    const metrics = computeRowMetrics(item)
    if (y + metrics.rowHeight > SIGNATURE_LINE_Y - 6) {
      doc.addPage()
      y = drawContinuationHeader()
      y += drawTableHeader(y)
    }
    drawDataRow(item, y, metrics.rowHeight, metrics)
    y += metrics.rowHeight
  }

  // ── Summary inside the table grid (right side) ───────────────────────
  const summaryRows = [
    { label: 'Sub Total', value: formatSlipAmount(model.subTotal), bold: false },
    ...(model.discountRate > 0
      ? [
          {
            label: model.discountLabel,
            value: `-${formatSlipAmount(model.discountAmount)}`,
            bold: false,
          },
          {
            label: 'Taxable Amount',
            value: formatSlipAmount(model.taxableAmount),
            bold: false,
          },
        ]
      : []),
    { label: model.cgstLabel, value: formatSlipAmount(model.cgstTotal), bold: false },
    { label: model.sgstLabel, value: formatSlipAmount(model.sgstTotal), bold: false },
    { label: model.igstLabel, value: formatSlipAmount(model.igstTotal), bold: false },
    {
      label: 'Total',
      value: `${currencyPrefix}${formatSlipAmount(model.grandTotal)}`,
      bold: true,
    },
  ]

  const summaryRowHeight = 5.8
  const summaryPadTop = 3.0
  const summaryPadBottom = 3.4
  const summaryHeight =
    summaryPadTop +
    summaryRows.length * summaryRowHeight +
    summaryPadBottom

  if (y + summaryHeight > SIGNATURE_LINE_Y - 6) {
    doc.addPage()
    y = drawContinuationHeader()
  }

  const tableBottom = y + summaryHeight
  const summaryDividerX = CONTENT_X + CONTENT_WIDTH * 0.59
  drawVLine(summaryDividerX, y, tableBottom, 0.3)
  drawHLine(CONTENT_X, RIGHT, tableBottom, 0.3)

  const summaryLabelRight = RIGHT - 32
  const summaryValueRight = RIGHT - 5
  summaryRows.forEach((row, idx) => {
    const rowTop = y + summaryPadTop + idx * summaryRowHeight
    const baseline = rowTop + 4.15
    if (row.bold) {
      drawHLine(
        summaryDividerX + 4,
        RIGHT - 4,
        rowTop - 0.4,
        0.22,
        INNER_BORDER,
      )
    }
    const fontSize = row.bold ? 9.6 : 9
    setFont(row.bold ? 'bold' : 'normal', fontSize, row.bold ? INK : TEXT)
    doc.text(row.label, summaryLabelRight, baseline, { align: 'right' })
    drawFittedText(row.value, summaryValueRight, baseline, {
      style: row.bold ? 'bold' : 'normal',
      size: fontSize,
      color: INK,
      align: 'right',
      maxWidth: summaryValueRight - summaryLabelRight - 4,
      minSize: 7,
    })
  })
  y = tableBottom

  // ── Signature ────────────────────────────────────────────────────────
  drawHLine(RIGHT - 64, RIGHT - 6, SIGNATURE_LINE_Y, 0.35, BORDER)
  setFont('normal', 8.2, MUTED)
  doc.text('Authorised Signatory', RIGHT - 6, SIGNATURE_TEXT_BASELINE, {
    align: 'right',
  })

  // ── Page frames + footer ─────────────────────────────────────────────
  const totalPages = doc.getNumberOfPages()
  for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
    doc.setPage(pageNumber)
    doc.setDrawColor(...BORDER)
    doc.setLineWidth(0.35)
    doc.rect(CONTENT_X, MARGIN, CONTENT_WIDTH, PAGE_BOTTOM - MARGIN)
    if (totalPages > 1) {
      setFont('normal', 7.5, SUBTLE)
      doc.text(
        `Page ${pageNumber} of ${totalPages}`,
        CONTENT_X + 4,
        FOOTER_BASELINE,
      )
    }
  }

  const fileName = sanitizeFileName(fileNameBase)
  doc.setProperties({ title: fileName })
  return { doc, fileName: `${fileName}.pdf` }
}
