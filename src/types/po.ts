export interface PoRecord {
  id: number | string
  po_no?: string | null
  po_ref?: string | null
  po_date?: string | null
  vendor_id?: number | string | null
  vendor_name?: string | null
  quotation_ref?: string | null
  project_name?: string | null
  po_amount?: string | number | null
  total_amount?: string | number | null
  po_status?: string | null
  status?: string | null
  [key: string]: unknown
}

export interface PoQueryParams {
  page?: number
  per_page?: number
  search?: string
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
