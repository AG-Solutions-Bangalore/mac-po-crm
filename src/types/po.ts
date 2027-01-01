export type PoStatus = 'Pending' | 'Received' | 'Cancel'

export type BillPaymentStatus = 'Pending' | 'Paid' | 'Cancel'

export interface PoBillRecord {
  id: number | string
  po_sub_id?: number | string | null
  po_id?: number | string | null
  po_ref?: string | null
  po_no?: string | null
  po_date?: string | null
  year?: string | null
  vendor_name?: string | null
  product_name?: string | null
  project_ref?: string | null
  p_po_bill_no?: string | null
  p_po_bill_date?: string | null
  p_po_bill_amount?: number | string | null
  p_po_bill_payment_status?: string | null
  [key: string]: unknown
}

export interface BillQueryParams {
  page?: number
  per_page?: number
  search?: string
  p_po_bill_payment_status?: string
}

export interface PaginatedBillResponse {
  items: PoBillRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
}

export interface UpdateBillPayload {
  p_po_bill_no: string
  p_po_bill_date: string
  p_po_bill_amount: number
  p_po_bill_payment_status: BillPaymentStatus
}

export interface UpdateBillStatusPayload {
  p_po_bill_payment_status: BillPaymentStatus
}

export interface ActiveVendorOption {
  id: number | string
  vendor_name: string
  vendor_state?: string | null
  vendor_discount?: number | string | null
  vendor_due_days?: number | string | null
}

export interface PoProductCatalogItem {
  id: number | string
  product_name: string
  product_module?: string | null
  product_tax?: number | string | null
  product_purchase_price?: number | string | null
}

export interface PoSubRecord {
  id?: number | string
  po_sub_product_id: number | string
  product_name?: string | null
  po_sub_qnty: number | string
  po_sub_isOrder: 0 | 1 | boolean
  po_sub_order_qnty: number | string
  po_sub_isReceived?: 0 | 1 | boolean | null
  po_sub_received_qnty?: number | string | null
  po_sub_cgst?: number | string | null
  po_sub_sgst?: number | string | null
  po_sub_igst?: number | string | null
  po_sub_purchase_rate?: number | string | null
  po_sub_purchase_amount?: number | string | null
  po_sub_remarks?: string | null
  po_sub_status?: string | null
  bill?: PoBillRecord[]
  [key: string]: unknown
}

export interface CyearOption {
  cyear: string
}

export interface CompanyDetails {
  id?: number | string
  company_name?: string | null
  company_email?: string | null
  company_short?: string | null
  company_gst?: string | null
  company_pan_no?: string | null
  company_mobile_no?: string | null
  company_state?: string | null
  company_address?: string | null
  company_website?: string | null
  company_logo?: string | null
  [key: string]: unknown
}

export interface PoProjectSummary {
  id?: number | string
  buyer_name?: string | null
  property_name?: string | null
  [key: string]: unknown
}

export interface PoRecord {
  id: number | string
  year?: string | null
  po_no?: string | null
  po_ref?: string | null
  po_date?: string | null
  project_ref?: string | null
  project_ref_rev?: string | null
  po_vendor_id?: number | string | null
  po_vendor_discount?: number | string | null
  po_vendor_due_days?: number | string | null
  vendor_id?: number | string | null
  vendor_name?: string | null
  vendor_state?: string | null
  vendor_address?: string | null
  vendor_gst?: string | null
  vendor_contact_name?: string | null
  vendor_contact_mobile?: string | null
  po_remarks?: string | null
  quotation_ref?: string | null
  project_name?: string | null
  po_amount?: string | number | null
  total_amount?: string | number | null
  po_status?: string | null
  status?: string | null
  project?: PoProjectSummary | null
  subs?: PoSubRecord[]
  [key: string]: unknown
}

export interface PoQueryParams {
  page?: number
  per_page?: number
  search?: string
  year?: string
  status?: string
}

export interface PaginatedPoResponse {
  items: PoRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
}

export interface CreatePoSubPayload {
  po_sub_product_id: number | string
  po_sub_qnty: number
  po_sub_isOrder: 0 | 1
  po_sub_order_qnty: number
  po_sub_cgst: number
  po_sub_sgst: number
  po_sub_igst: number
  po_sub_purchase_rate: number
  po_sub_purchase_amount: number
  po_sub_remarks: string
}

export interface CreatePoPayload {
  po_date: string
  project_ref: string
  project_ref_rev: string
  po_vendor_id: number | string
  po_vendor_discount?: number | string
  po_vendor_due_days?: number | string
  po_remarks?: string
  subs: CreatePoSubPayload[]
}

export interface UpdatePoSubPayload extends CreatePoSubPayload {
  id?: number | string
  po_sub_status?: string
}

export interface UpdatePoPayload {
  po_date: string
  po_vendor_id: number | string
  po_vendor_discount?: number | string
  po_vendor_due_days?: number | string
  po_remarks?: string
  po_status: PoStatus
  subs: UpdatePoSubPayload[]
}

export interface UpdatePoStatusPayload {
  po_status: PoStatus
}

export interface UpdatePoReceivedSubPayload {
  id: number | string
  po_sub_isReceived: 0 | 1
  po_sub_received_qnty: number
  p_po_bill_no?: string
  p_po_bill_date?: string
  p_po_bill_amount?: number
}

export interface PoHistoryRecord {
  id?: number | string
  history_date?: string | null
  history_time?: string | null
  history_of?: string | null
  user_name?: string | null
  [key: string]: unknown
}

export interface UpdatePoReceivedPayload {
  subs: UpdatePoReceivedSubPayload[]
}
