export interface ProductRecord {
  id: number | string
  service_id?: number | string | null
  service_name?: string | null
  category_id?: number | string | null
  category_name?: string | null
  brand_id?: number | string | null
  brand_name?: string | null
  product_module?: string | null
  product_name?: string | null
  product_warranty?: string | number | null
  /** Sale rate. Intentionally not shown in the products list. */
  product_price?: string | number | null
  product_purchase_price?: string | number | null
  product_tax?: string | number | null
  product_image?: string | null
  product_status?: string | null
  [key: string]: unknown
}

export interface ProductImageUrl {
  image_for?: string | null
  image_url?: string | null
}

export interface UpdateProductPayload {
  service_id: number | string
  category_id: number | string
  brand_id: number | string
  product_module: string | null
  product_name: string
  product_warranty: string | number | null
  product_price: string | number | null
  product_purchase_price: string | number | null
  product_tax: string | number | null
  product_status: string
}

export interface ProductsQueryParams {
  page?: number
  per_page?: number
  search?: string
}

export interface PaginatedProductsResponse {
  items: ProductRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
  imageBaseUrl: string | null
  noImageUrl: string | null
}
