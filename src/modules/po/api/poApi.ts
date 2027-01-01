import { apiClient } from '@/lib/api-client'
import type {
  ActiveVendorOption,
  BillPaymentStatus,
  BillQueryParams,
  CompanyDetails,
  CreatePoPayload,
  CyearOption,
  PaginatedBillResponse,
  PaginatedPoResponse,
  PoBillRecord,
  PoHistoryRecord,
  PoProductCatalogItem,
  PoQueryParams,
  PoRecord,
  PoStatus,
  PoSubRecord,
  UpdateBillPayload,
  UpdateBillStatusPayload,
  UpdatePoPayload,
  UpdatePoReceivedPayload,
  UpdatePoStatusPayload,
} from '@/types/po'

function extractArray<T>(payload: unknown, keys: string[] = ['data']): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>
    for (const key of keys) {
      const val = obj[key]
      if (Array.isArray(val)) return val as T[]
      if (val && typeof val === 'object') {
        const nested = val as Record<string, unknown>
        if (Array.isArray(nested.data)) return nested.data as T[]
      }
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val)) return val as T[]
    }
  }
  return []
}

function extractPaginatedPo(payload: unknown): PaginatedPoResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const items = extractArray<PoRecord>(payload, ['data', 'po', 'pos'])
  const total = Number(paginator.total ?? items.length)
  const currentPage = Number(paginator.current_page ?? 1)
  const lastPage = Number(paginator.last_page ?? 1)
  const perPage = Number(paginator.per_page ?? (items.length || 10))
  const from = Number(paginator.from ?? (items.length > 0 ? 1 : 0))
  const to = Number(paginator.to ?? items.length)

  return {
    items,
    currentPage,
    lastPage,
    perPage,
    total,
    from,
    to,
  }
}

function extractItem<T>(payload: unknown): T | null {
  if (!payload || typeof payload !== 'object') return null
  const obj = payload as Record<string, unknown>
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    return obj.data as T
  }
  return payload as T
}

export function normalizePoStatus(status: unknown): PoStatus {
  const normalized = String(status ?? '').trim().toLowerCase()
  if (normalized === 'received') return 'Received'
  if (normalized === 'cancel' || normalized === 'cancelled') return 'Cancel'
  return 'Pending'
}

export function normalizeBillPaymentStatus(status: unknown): BillPaymentStatus {
  const normalized = String(status ?? '').trim().toLowerCase()
  if (normalized === 'paid') return 'Paid'
  if (normalized === 'cancel' || normalized === 'cancelled') return 'Cancel'
  return 'Pending'
}

function extractPaginatedBills(payload: unknown): PaginatedBillResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const items = extractArray<PoBillRecord>(payload, ['data', 'bills', 'bill'])
  const total = Number(paginator.total ?? items.length)
  const currentPage = Number(paginator.current_page ?? 1)
  const lastPage = Number(paginator.last_page ?? 1)
  const perPage = Number(paginator.per_page ?? (items.length || 10))
  const from = Number(paginator.from ?? (items.length > 0 ? 1 : 0))
  const to = Number(paginator.to ?? items.length)

  return {
    items,
    currentPage,
    lastPage,
    perPage,
    total,
    from,
    to,
  }
}

export function areAllOrderQuantitiesReceived(
  subs: PoSubRecord[] = [],
): boolean {
  const orderedSubs = subs.filter(
    (s) =>
      s.po_sub_isOrder === 1 ||
      s.po_sub_isOrder === true ||
      String(s.po_sub_isOrder) === '1',
  )
  if (orderedSubs.length === 0) return false

  return orderedSubs.every((s) => {
    const orderQty = Number(s.po_sub_order_qnty) || 0
    const receivedQty = Number(s.po_sub_received_qnty) || 0
    const isReceived =
      s.po_sub_isReceived === 1 ||
      s.po_sub_isReceived === true ||
      String(s.po_sub_isReceived) === '1'
    return orderQty > 0 && isReceived && receivedQty >= orderQty
  })
}

export const poApi = {
  getActiveVendors: async (): Promise<ActiveVendorOption[]> => {
    const res = await apiClient.get('/activeVendors')
    return extractArray<ActiveVendorOption>(res.data, ['data', 'vendors'])
  },

  getActiveProducts: async (): Promise<PoProductCatalogItem[]> => {
    const res = await apiClient.get('/activeProducts')
    return extractArray<PoProductCatalogItem>(res.data, ['data', 'products'])
  },

  getCompanyDetails: async (): Promise<CompanyDetails | null> => {
    const res = await apiClient.get('/panel-check-status')
    const payload = res.data as Record<string, unknown> | null
    const company = payload?.company_detils ?? payload?.company_details
    if (company && typeof company === 'object') {
      return company as CompanyDetails
    }
    return null
  },

  getCompanyState: async (): Promise<string | null> => {
    const res = await apiClient.get('/panel-check-status')
    const payload = res.data as Record<string, unknown> | null
    const company = payload?.company_detils ?? payload?.company_details
    if (company && typeof company === 'object') {
      const state = (company as Record<string, unknown>).company_state
      if (typeof state === 'string' && state.trim()) return state.trim()
    }
    return null
  },

  getCyears: async (): Promise<CyearOption[]> => {
    const res = await apiClient.get('/panel-fetch-cyear')
    return extractArray<CyearOption>(res.data, ['data'])
  },

  getPoList: async (
    params: PoQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedPoResponse> => {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.search?.trim()) query.search = params.search.trim()
    if (params.year && params.year !== 'all') query.year = params.year
    if (params.status && params.status !== 'all') query.status = params.status

    const res = await apiClient.get('/po', { params: query, signal })
    return extractPaginatedPo(res.data)
  },

  getPoById: async (
    id: string | number,
    signal?: AbortSignal,
  ): Promise<PoRecord | null> => {
    const res = await apiClient.get(`/po/${id}`, { signal })
    return extractItem<PoRecord>(res.data)
  },

  createPo: async (payload: CreatePoPayload) => {
    const res = await apiClient.post('/po', payload)
    return res.data
  },

  updatePo: async (id: string | number, payload: UpdatePoPayload) => {
    const res = await apiClient.put(`/po/${id}`, payload)
    return res.data
  },

  updatePoStatus: async (
    id: string | number,
    payload: UpdatePoStatusPayload,
  ) => {
    const res = await apiClient.patch(`/pos/${id}/status`, payload)
    return res.data
  },

  deletePoSub: async (id: string | number) => {
    const res = await apiClient.delete(`/po-sub/${id}`)
    return res.data
  },

  updatePoReceived: async (
    id: string | number,
    payload: UpdatePoReceivedPayload,
  ) => {
    const res = await apiClient.put(`/updatePOReceived/${id}`, payload)
    return res.data
  },

  getPoHistory: async (poRef: string): Promise<PoHistoryRecord[]> => {
    const res = await apiClient.post('/getPOHistory', { po_ref: poRef })
    return extractArray<PoHistoryRecord>(res.data, ['data', 'history'])
  },

  getBills: async (
    params: BillQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedBillResponse> => {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.search?.trim()) query.search = params.search.trim()
    if (
      params.p_po_bill_payment_status &&
      params.p_po_bill_payment_status !== 'all'
    ) {
      query.p_po_bill_payment_status = params.p_po_bill_payment_status
    }
    const res = await apiClient.get('/bill', { params: query, signal })
    return extractPaginatedBills(res.data)
  },

  getBillById: async (
    id: string | number,
    signal?: AbortSignal,
  ): Promise<PoBillRecord | null> => {
    const res = await apiClient.get(`/bill/${id}`, { signal })
    return extractItem<PoBillRecord>(res.data)
  },

  updateBill: async (id: string | number, payload: UpdateBillPayload) => {
    const res = await apiClient.put(`/bill/${id}`, payload)
    return res.data
  },

  deleteBill: async (id: string | number) => {
    const res = await apiClient.delete(`/bill/${id}`)
    return res.data
  },

  updateBillStatus: async (
    id: string | number,
    payload: UpdateBillStatusPayload,
  ) => {
    const res = await apiClient.patch(`/bills/${id}/status`, payload)
    return res.data
  },
}
