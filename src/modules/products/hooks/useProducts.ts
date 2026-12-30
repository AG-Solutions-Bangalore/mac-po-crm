import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProductsQueryParams } from '@/types/product'
import { productApi } from '../api/productApi'

export const PRODUCT_QUERY_KEYS = {
  all: ['products'] as const,
  list: (params: ProductsQueryParams) => ['products', 'list', params] as const,
}

export function useProductsQuery(params: ProductsQueryParams = {}) {
  const normalized: ProductsQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page ?? 10,
    search: params.search?.trim() || undefined,
  }

  return useQuery({
    queryKey: PRODUCT_QUERY_KEYS.list(normalized),
    queryFn: ({ signal }) => productApi.getProducts(normalized, signal),
    placeholderData: keepPreviousData,
  })
}
