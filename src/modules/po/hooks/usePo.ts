import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { PoQueryParams } from '@/types/po'
import { poApi } from '../api/poApi'

export const PO_QUERY_KEYS = {
  all: ['po'] as const,
  list: (params: PoQueryParams) => ['po', 'list', params] as const,
}

export function usePoListQuery(params: PoQueryParams = {}) {
  const normalized: PoQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
  }

  return useQuery({
    queryKey: PO_QUERY_KEYS.list(normalized),
    queryFn: () => poApi.getPoList(normalized),
    placeholderData: keepPreviousData,
  })
}
