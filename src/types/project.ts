export interface ProjectSubItem {
  id: number | string
  quotation_sub_sort?: number | null
  quotation_sub_service_id?: number | string | null
  sub_service_name?: string | null
  quotation_sub_floor_id?: number | string | null
  floor_name?: string | null
  quotation_sub_area_id?: number | string | null
  area_name?: string | null
  quotation_sub_product_id?: number | string | null
  product_name?: string | null
  product_module?: string | null
  product_image?: string | null
  quotation_sub_quantity?: string | number | null
  project_sub_quantity?: string | number | null
  sub_quantity?: string | number | null
  quantity?: string | number | null
  quotation_sub_notes?: string | null
  quotation_sub_isInstalled?: string | boolean | null
  quotation_sub_status?: string | null
  [key: string]: unknown
}

export interface ProjectRecord {
  id: number | string
  year?: string | null
  quotation_date?: string | null
  quotation_no?: string | null
  quotation_ref?: string | null
  quotation_date_rev?: string | null
  quotation_validity_date?: string | null
  price_validity_date?: string | null
  quotation_ref_rev?: string | null
  quotation_finish_work_date?: string | null
  quotation_prepared_id?: number | string | null
  prepared_name?: string | null
  prepared_email?: string | null
  prepared_mobile?: string | null
  quotation_sales_id?: number | string | null
  sales_name?: string | null
  sales_email?: string | null
  sales_mobile?: string | null
  project_start_date?: string | null
  quotation_credentials?: string | null
  quotation_buyer_id?: number | string | null
  buyer_name?: string | null
  quotation_property_id?: number | string | null
  property_name?: string | null
  quotation_category_id?: string | null
  quotation_category_name?: string | null
  quotation_service_id?: string | null
  quotation_service_name?: string | null
  quotation_amount?: string | number | null
  quotation_status?: string | null
  quotation_remarks?: string | null
  subs?: ProjectSubItem[]
  [key: string]: unknown
}

export interface ProjectsQueryParams {
  page?: number
  per_page?: number
  search?: string
}

export interface PaginatedProjectsResponse {
  items: ProjectRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
}
