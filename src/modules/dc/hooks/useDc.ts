import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  CreateDcPayload,
  DcQueryParams,
  UpdateDcPayload,
  UpdateDcStatusPayload,
} from '@/types/dc'
import { dcApi } from '../api/dcApi'

export const DC_QUERY_KEYS = {
  all: ['dc'] as const,
  list: (params: DcQueryParams) => ['dc', 'list', params] as const,
  detail: (id: string | number) => ['dc', 'detail', String(id)] as const,
  fieldTeam: ['panel-fetch-field-team'] as const,
  stockItems: ['getPODCStockItem'] as const,
}

export function useFieldTeamQuery() {
  return useQuery({
    queryKey: DC_QUERY_KEYS.fieldTeam,
    queryFn: dcApi.getFieldTeam,
    staleTime: 1000 * 60 * 5,
  })
}

export function useDcStockItemsQuery() {
  return useQuery({
    queryKey: DC_QUERY_KEYS.stockItems,
    queryFn: dcApi.getStockItems,
    staleTime: 1000 * 60,
  })
}

export function useDcListQuery(params: DcQueryParams = {}) {
  const normalized: DcQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
    year: params.year && params.year !== 'all' ? params.year : undefined,
    status:
      params.status && params.status !== 'all' ? params.status : undefined,
  }

  return useQuery({
    queryKey: DC_QUERY_KEYS.list(normalized),
    queryFn: () => dcApi.getDcList(normalized),
    placeholderData: keepPreviousData,
  })
}

export function useDcDetailQuery(id: string | number | undefined | null) {
  return useQuery({
    queryKey: DC_QUERY_KEYS.detail(id ?? ''),
    queryFn: () => dcApi.getDcById(id!),
    enabled: Boolean(id),
  })
}

export function useCreateDcMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateDcPayload) => dcApi.createDc(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.stockItems })
    },
  })
}

export function useUpdateDcMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateDcPayload
    }) => dcApi.updateDc(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.detail(id) })
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.stockItems })
    },
  })
}

export function useUpdateDcStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateDcStatusPayload
    }) => dcApi.updateDcStatus(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.detail(id) })
    },
  })
}

export function useDeleteDcSubMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (subId: string | number) => dcApi.deleteDcSub(subId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.stockItems })
    },
  })
}

export function useDcHistoryQuery(dcRef: string | null, enabled = false) {
  return useQuery({
    queryKey: ['dc', 'history', dcRef ?? ''] as const,
    queryFn: () => dcApi.getDcHistory(dcRef!),
    enabled: Boolean(dcRef) && enabled,
  })
}
