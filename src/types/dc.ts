export type DcStatus = 'Pending' | 'Accept' | 'Cancel' | 'Complete'

export interface FieldTeamMember {
  id: number | string
  name: string
  mobile?: string | null
  email?: string | null
}

export interface DcStockItem {
  product_id: number | string
  product_name: string
  balance: number
}

export interface DcSubRecord {
  id?: number | string
  dc_sub_product_id: number | string
  product_name?: string | null
  dc_sub_qnty: number | string
  dc_sub_status?: string | null
  [key: string]: unknown
}

export interface DcRecord {
  id: number | string
  year?: string | null
  dc_no?: string | null
  dc_ref?: string | null
  dc_date?: string | null
  project_ref?: string | null
  project_ref_rev?: string | null
  dc_sales_id?: number | string | null
  field_name?: string | null
  field_mobile?: string | null
  sales_name?: string | null
  sales_mobile?: string | null
  dc_remarks?: string | null
  dc_status?: string | null
  status?: string | null
  subs?: DcSubRecord[]
  [key: string]: unknown
}

export interface DcQueryParams {
  page?: number
  per_page?: number
  search?: string
  year?: string
  status?: string
}

export interface PaginatedDcResponse {
  items: DcRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
}

export interface CreateDcSubPayload {
  dc_sub_product_id: number | string
  dc_sub_qnty: number
}

export interface CreateDcPayload {
  dc_date: string
  project_ref: string
  project_ref_rev: string
  dc_sales_id: number | string
  dc_remarks?: string
  subs: CreateDcSubPayload[]
}

export interface UpdateDcSubPayload extends CreateDcSubPayload {
  id?: number | string
  dc_sub_status?: string
}

export interface UpdateDcPayload {
  dc_date: string
  dc_sales_id: number | string
  dc_remarks?: string
  dc_status: DcStatus
  subs: UpdateDcSubPayload[]
}

export interface UpdateDcStatusPayload {
  dc_status: DcStatus
}

export interface DcHistoryRecord {
  id?: number | string
  history_date?: string | null
  history_time?: string | null
  history_of?: string | null
  user_name?: string | null
  [key: string]: unknown
}
