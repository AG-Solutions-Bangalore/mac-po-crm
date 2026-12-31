import { apiClient } from '@/lib/api-client'
import type {
  PaginatedProductsResponse,
  ProductImageUrl,
  ProductRecord,
  ProductsQueryParams,
  UpdateProductPayload,
} from '@/types/product'

function getImageUrls(payload: unknown): ProductImageUrl[] {
  if (!payload || typeof payload !== 'object') return []
  const root = payload as Record<string, unknown>
  const raw = root.image_url
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (entry): entry is ProductImageUrl =>
      Boolean(entry) && typeof entry === 'object',
  )
}

function extractPaginatedProducts(
  payload: unknown,
): PaginatedProductsResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  let items: ProductRecord[] = []
  if (Array.isArray(paginator.data)) {
    items = paginator.data as ProductRecord[]
  } else if (Array.isArray(root.data)) {
    items = root.data as ProductRecord[]
  }

  const total = Number(paginator.total ?? items.length)
  const currentPage = Number(paginator.current_page ?? 1)
  const lastPage = Number(paginator.last_page ?? 1)
  const perPage = Number(paginator.per_page ?? (items.length || 10))
  const from = Number(paginator.from ?? (items.length > 0 ? 1 : 0))
  const to = Number(paginator.to ?? items.length)

  const imageUrls = getImageUrls(root)
  const productImageEntry = imageUrls.find(
    (entry) => String(entry.image_for ?? '').trim().toLowerCase() === 'product',
  )
  const noImageEntry = imageUrls.find(
    (entry) => String(entry.image_for ?? '').trim().toLowerCase() === 'no image',
  )

  return {
    items,
    currentPage,
    lastPage,
    perPage,
    total,
    from,
    to,
    imageBaseUrl: productImageEntry?.image_url?.trim() || null,
    noImageUrl: noImageEntry?.image_url?.trim() || null,
  }
}

export const productApi = {
  getProducts: async (
    params: ProductsQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedProductsResponse> => {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.search?.trim()) query.search = params.search.trim()

    const res = await apiClient.get('/product', { params: query, signal })
    return extractPaginatedProducts(res.data)
  },

  updateProduct: async (
    id: string | number,
    payload: UpdateProductPayload,
  ) => {
    const res = await apiClient.put(`/product/${id}`, payload)
    return res.data
  },
}
