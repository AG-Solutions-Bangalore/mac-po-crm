import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { PO_QUERY_KEYS } from '@/modules/po/hooks/usePo'
import type {
  CreateVendorPayload,
  UpdateVendorPayload,
  UpdateVendorStatusPayload,
} from '@/types/vendor'
import { vendorApi, type VendorsQueryParams } from '../api/vendorApi'

export const VENDOR_QUERY_KEYS = {
  all: ['vendors'] as const,
  list: (params: VendorsQueryParams) => ['vendors', 'list', params] as const,
  detail: (id: string | number) => ['vendors', 'detail', String(id)] as const,
  states: ['panel-fetch-state'] as const,
}

/**
 * After any vendor mutation, refresh vendor lists/details AND the
 * active-vendors dropdown used by PO form + reports (it is cached
 * separately with refetchOnMount: false, so without this a newly
 * created/active vendor would stay invisible there).
 */
function invalidateVendorRelated(
  queryClient: QueryClient,
  id?: string | number,
) {
  queryClient.invalidateQueries({ queryKey: VENDOR_QUERY_KEYS.all })
  if (id !== undefined) {
    queryClient.invalidateQueries({ queryKey: VENDOR_QUERY_KEYS.detail(id) })
  }
  queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.activeVendors })
}

export function useStatesQuery() {
  return useQuery({
    queryKey: VENDOR_QUERY_KEYS.states,
    queryFn: vendorApi.getStates,
    staleTime: 1000 * 60 * 30,
    refetchOnMount: false,
  })
}

export function useVendorsQuery(params: VendorsQueryParams = {}) {
  const normalized: VendorsQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
    vendor_status:
      params.vendor_status && params.vendor_status !== 'all'
        ? params.vendor_status
        : undefined,
  }
  return useQuery({
    queryKey: VENDOR_QUERY_KEYS.list(normalized),
    queryFn: ({ signal }) => vendorApi.getVendors(normalized, signal),
    placeholderData: keepPreviousData,
  })
}

export function useVendorDetailQuery(id: string | number | null) {
  return useQuery({
    queryKey: VENDOR_QUERY_KEYS.detail(id ?? ''),
    queryFn: ({ signal }) => vendorApi.getVendorById(id!, signal),
    enabled: Boolean(id),
  })
}

export function useCreateVendorMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateVendorPayload) => vendorApi.createVendor(payload),
    onSuccess: () => {
      invalidateVendorRelated(queryClient)
    },
  })
}

export function useUpdateVendorMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateVendorPayload
    }) => vendorApi.updateVendor(id, payload),
    onSuccess: (_, { id }) => {
      invalidateVendorRelated(queryClient, id)
    },
  })
}

export function useUpdateVendorStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateVendorStatusPayload
    }) => vendorApi.updateVendorStatus(id, payload),
    onSuccess: (_, { id }) => {
      invalidateVendorRelated(queryClient, id)
    },
  })
}
