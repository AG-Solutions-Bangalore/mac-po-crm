import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  ProductRecord,
  ProductsQueryParams,
  UpdateProductPayload,
} from '@/types/product'
import { productApi } from '../api/productApi'

export const PRODUCT_QUERY_KEYS = {
  all: ['products'] as const,
  list: (params: ProductsQueryParams) => ['products', 'list', params] as const,
}

function toUpdatePayload(
  product: ProductRecord,
  purchaseRate: number,
): UpdateProductPayload {
  return {
    service_id: product.service_id ?? '',
    category_id: product.category_id ?? '',
    brand_id: product.brand_id ?? '',
    product_module: product.product_module ?? null,
    product_name: product.product_name ?? '',
    product_warranty: product.product_warranty ?? null,
    product_price: product.product_price ?? null,
    product_purchase_price: purchaseRate.toFixed(2),
    product_tax: product.product_tax ?? null,
    product_status: product.product_status?.trim() || 'Active',
  }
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

export function useUpdateProductRateMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      product,
      purchaseRate,
    }: {
      product: ProductRecord
      purchaseRate: number
    }) =>
      productApi.updateProduct(
        product.id,
        toUpdatePayload(product, purchaseRate),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PRODUCT_QUERY_KEYS.all })
      // The Create PO page reads product purchase rates from /activeProducts.
      queryClient.invalidateQueries({ queryKey: ['po', 'activeProducts'] })
    },
  })
}
