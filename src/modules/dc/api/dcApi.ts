import { apiClient } from '@/lib/api-client'
import type {
  CreateDcPayload,
  DcHistoryRecord,
  DcQueryParams,
  DcRecord,
  DcStatus,
  DcStockItem,
  FieldTeamMember,
  PaginatedDcResponse,
  UpdateDcPayload,
  UpdateDcStatusPayload,
} from '@/types/dc'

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

function extractPaginatedDc(payload: unknown): PaginatedDcResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const items = extractArray<DcRecord>(payload, ['data', 'dc', 'dcs'])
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

export function normalizeDcStatus(status: unknown): DcStatus {
  const normalized = String(status ?? '').trim().toLowerCase()
  if (normalized === 'accept' || normalized === 'accepted') return 'Accept'
  if (normalized === 'cancel' || normalized === 'cancelled') return 'Cancel'
  if (normalized === 'complete' || normalized === 'completed') return 'Complete'
  return 'Pending'
}

export const dcApi = {
  getFieldTeam: async (): Promise<FieldTeamMember[]> => {
    const res = await apiClient.get('/panel-fetch-field-team')
    return extractArray<FieldTeamMember>(res.data, ['data'])
  },

  getStockItems: async (): Promise<DcStockItem[]> => {
    const res = await apiClient.get('/getPODCStockItem')
    return extractArray<DcStockItem>(res.data, ['data'])
  },

  getDcList: async (
    params: DcQueryParams = {},
  ): Promise<PaginatedDcResponse> => {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.search?.trim()) query.search = params.search.trim()
    if (params.year && params.year !== 'all') query.year = params.year
    if (params.status && params.status !== 'all') query.status = params.status

    const res = await apiClient.get('/dc', { params: query })
    return extractPaginatedDc(res.data)
  },

  getDcById: async (id: string | number): Promise<DcRecord | null> => {
    const res = await apiClient.get(`/dc/${id}`)
    return extractItem<DcRecord>(res.data)
  },

  createDc: async (payload: CreateDcPayload) => {
    const res = await apiClient.post('/dc', payload)
    return res.data
  },

  updateDc: async (id: string | number, payload: UpdateDcPayload) => {
    const res = await apiClient.put(`/dc/${id}`, payload)
    return res.data
  },

  updateDcStatus: async (
    id: string | number,
    payload: UpdateDcStatusPayload,
  ) => {
    const res = await apiClient.patch(`/dcs/${id}/status`, payload)
    return res.data
  },

  deleteDcSub: async (id: string | number) => {
    const res = await apiClient.delete(`/dc-sub/${id}`)
    return res.data
  },

  getDcHistory: async (dcRef: string): Promise<DcHistoryRecord[]> => {
    const res = await apiClient.post('/getDCHistory', { dc_ref: dcRef })
    return extractArray<DcHistoryRecord>(res.data, ['data', 'history'])
  },
}
