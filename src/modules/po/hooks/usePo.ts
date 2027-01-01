import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { DC_QUERY_KEYS } from '@/modules/dc/hooks/useDc'
import { DASHBOARD_QUERY_KEYS } from '@/modules/dashboard/hooks/useDashboard'
import { PROJECT_QUERY_KEYS } from '@/modules/projects/hooks/useProjects'
import type {
  BillQueryParams,
  CreatePoPayload,
  PoQueryParams,
  UpdateBillPayload,
  UpdateBillStatusPayload,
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
  activeProducts: ['po', 'activeProducts'] as const,
  companyState: ['po', 'companyState'] as const,
  companyDetails: ['po', 'companyDetails'] as const,
  cyears: ['panel-fetch-cyear'] as const,
  bills: ['po', 'bills'] as const,
  billList: (params: BillQueryParams) => ['po', 'bills', 'list', params] as const,
  billDetail: (id: string | number) => ['po', 'bills', 'detail', String(id)] as const,
}

/**
 * After any PO mutation, refresh everything that depends on PO data:
 * PO lists/details/history, DC stock balances (PO quantities feed the
 * stock), dashboard counts, and project summaries.
 */
function invalidatePoRelated(queryClient: QueryClient, id?: string | number) {
  queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.all })
  if (id !== undefined) {
    queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.detail(id) })
  }
  queryClient.invalidateQueries({ queryKey: DC_QUERY_KEYS.stockItems })
  queryClient.invalidateQueries({ queryKey: DASHBOARD_QUERY_KEYS.poDashboard })
  queryClient.invalidateQueries({ queryKey: PROJECT_QUERY_KEYS.all })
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

export function usePoProductsQuery() {
  return useQuery({
    queryKey: PO_QUERY_KEYS.activeProducts,
    queryFn: poApi.getActiveProducts,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
  })
}

export function useCompanyStateQuery() {
  return useQuery({
    queryKey: PO_QUERY_KEYS.companyState,
    queryFn: poApi.getCompanyState,
    staleTime: 1000 * 60 * 30,
    refetchOnMount: false,
  })
}

export function useCompanyDetailsQuery() {
  return useQuery({
    queryKey: PO_QUERY_KEYS.companyDetails,
    queryFn: poApi.getCompanyDetails,
    staleTime: 1000 * 60 * 30,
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
      invalidatePoRelated(queryClient)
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
      invalidatePoRelated(queryClient, id)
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
      invalidatePoRelated(queryClient, id)
    },
  })
}

export function useDeletePoSubMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (subId: string | number) => poApi.deletePoSub(subId),
    onSuccess: () => {
      invalidatePoRelated(queryClient)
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
      invalidatePoRelated(queryClient, id)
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

export function useBillsQuery(params: BillQueryParams = {}) {
  const normalized: BillQueryParams = {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
    p_po_bill_payment_status:
      params.p_po_bill_payment_status &&
      params.p_po_bill_payment_status !== 'all'
        ? params.p_po_bill_payment_status
        : undefined,
  }

  return useQuery({
    queryKey: PO_QUERY_KEYS.billList(normalized),
    queryFn: ({ signal }) => poApi.getBills(normalized, signal),
    placeholderData: keepPreviousData,
  })
}

export function useBillDetailQuery(id: string | number | undefined | null) {
  return useQuery({
    queryKey: PO_QUERY_KEYS.billDetail(id ?? ''),
    queryFn: ({ signal }) => poApi.getBillById(id!, signal),
    enabled: Boolean(id),
  })
}

export function useUpdateBillMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateBillPayload
    }) => poApi.updateBill(id, payload),
    onSuccess: (_, { id }) => {
      invalidatePoRelated(queryClient)
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.billDetail(id) })
    },
  })
}

export function useUpdateBillStatusMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string | number
      payload: UpdateBillStatusPayload
    }) => poApi.updateBillStatus(id, payload),
    onSuccess: (_, { id }) => {
      invalidatePoRelated(queryClient)
      queryClient.invalidateQueries({ queryKey: PO_QUERY_KEYS.billDetail(id) })
    },
  })
}

export function useDeleteBillMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string | number) => poApi.deleteBill(id),
    onSuccess: (_, id) => {
      invalidatePoRelated(queryClient)
      queryClient.removeQueries({ queryKey: PO_QUERY_KEYS.billDetail(id) })
    },
  })
}
