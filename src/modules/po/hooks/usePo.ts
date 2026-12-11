import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import type {
  CreatePoPayload,
  PoQueryParams,
  UpdatePoPayload,
  UpdatePoReceivedPayload,
  UpdatePoStatusPayload,
} from '@/types/po'
import { poApi } from '../api/poApi'

export const PO_QUERY_KEYS = {
  all: ['po'] as const,
  list: (params: PoQueryParams) => ['po', 'list', params] as const,
  detail: (id: string | number) => ['po', 'detail', String(id)] as const,
  activeVendors: ['activeVendors'] as const,
  cyears: ['panel-fetch-cyear'] as const,
}

export function useCyearsQuery() {
  return useQuery({
    queryKey: PO_QUERY_KEYS.cyears,
    queryFn: poApi.getCyears,
    staleTime: 1000 * 60 * 30,
    refetchOnMount: false,
  })
}

export function useActiveVendorsQuery() {
  return useQuery({
    queryKey: PO_QUERY_KEYS.activeVendors,
    queryFn: poApi.getActiveVendors,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
  })
}

export function usePoListQuery(params: PoQueryParams = {}) {
  const normalized: PoQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
    year: params.year && params.year !== 'all' ? params.year : undefined,
    status:
      params.status && params.status !== 'all' ? params.status : undefined,
  }

  return useQuery({
    queryKey: PO_QUERY_KEYS.list(normalized),
    queryFn: ({ signal }) => poApi.getPoList(normalized, signal),
    placeholderData: keepPreviousData,
  })
}

export function usePoDetailQuery(id: string | number | undefined | null) {
  return useQuery({
    queryKey: PO_QUERY_KEYS.detail(id ?? ''),
    queryFn: ({ signal }) => poApi.getPoById(id!, signal),
    enabled: Boolean(id),
  })
}

export function useCreatePoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreatePoPayload) => poApi.createPo(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
    },
  })
}

export function useUpdatePoMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdatePoPayload
    }) => poApi.updatePo(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.detail(id) })
    },
  })
}

export function useUpdatePoStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdatePoStatusPayload
    }) => poApi.updatePoStatus(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.detail(id) })
    },
  })
}

export function useDeletePoSubMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (subId: string | number) => poApi.deletePoSub(subId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
    },
  })
}

export function useUpdatePoReceivedMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdatePoReceivedPayload
    }) => poApi.updatePoReceived(id, payload),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.detail(id) })
    },
  })
}

export function usePoHistoryQuery(poRef: string | null, enabled = false) {
  return useQuery({
    queryKey: ['po', 'history', poRef ?? ''] as const,
    queryFn: () => poApi.getPoHistory(poRef!),
    enabled: Boolean(poRef) && enabled,
  })
}
