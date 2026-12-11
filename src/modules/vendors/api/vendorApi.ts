import { apiClient } from '@/lib/api-client'
import type {
  CreateVendorPayload,
  StateOption,
  UpdateVendorPayload,
  UpdateVendorStatusPayload,
  VendorRecord,
} from '@/types/vendor'

export interface VendorsQueryParams {
  page?: number
  per_page?: number
  search?: string
  vendor_status?: string
}

export interface PaginatedVendorsResponse {
  items: VendorRecord[]
  currentPage: number
  lastPage: number
  perPage: number
  total: number
  from: number
  to: number
}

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

function extractPaginatedVendors(payload: unknown): PaginatedVendorsResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const items = extractArray<VendorRecord>(payload, [
    'data',
    'vendor',
    'vendors',
    'vendor_data',
  ])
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
  if (obj.vendor && typeof obj.vendor === 'object' && !Array.isArray(obj.vendor)) {
    return obj.vendor as T
  }
  return payload as T
}

export function normalizeVendorStatus(status: unknown): 'Active' | 'Inactive' {
  if (status === undefined || status === null || status === '') return 'Active'
  if (typeof status === 'boolean') return status ? 'Active' : 'Inactive'
  const normalized = String(status).trim().toLowerCase()
  if (['inactive', '0', 'false', 'disabled'].includes(normalized)) {
    return 'Inactive'
  }
  return 'Active'
}

function normalizeVendorRecord(value: unknown): VendorRecord {
  const vendor = (value && typeof value === 'object'
    ? value
    : {}) as VendorRecord
  return {
    ...vendor,
    vendor_status: normalizeVendorStatus(vendor.vendor_status),
  }
}

function normalizeStateOption(raw: unknown): StateOption | null {
  if (typeof raw === 'string') {
    const trimmed = raw.trim()
    return trimmed ? { value: trimmed, label: trimmed } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const name =
    obj.state_name ??
    obj.name ??
    obj.state ??
    obj.label ??
    obj.title ??
    obj.value
  if (typeof name !== 'string' && typeof name !== 'number') return null
  const text = String(name).trim()
  if (!text) return null
  return {
    value: text,
    label: text,
  }
}

export const vendorApi = {
  getStates: async (): Promise<StateOption[]> => {
    const res = await apiClient.get('/panel-fetch-state')
    const rawList = extractArray<unknown>(res.data, ['state', 'states', 'data'])
    const seen = new Set<string>()
    const options: StateOption[] = []
    for (const item of rawList) {
      const normalized = normalizeStateOption(item)
      if (normalized && !seen.has(normalized.value)) {
        seen.add(normalized.value)
        options.push(normalized)
      }
    }
    return options
  },

  getVendors: async (
    params: VendorsQueryParams = {},
    signal?: AbortSignal,
  ): Promise<PaginatedVendorsResponse> => {
    const query: Record<string, string | number> = {}
    if (params.page) query.page = params.page
    if (params.per_page) query.per_page = params.per_page
    if (params.search?.trim()) query.search = params.search.trim()
    if (params.vendor_status && params.vendor_status !== 'all') {
      query.vendor_status = params.vendor_status
    }
    const res = await apiClient.get('/vendor', { params: query, signal })
    const result = extractPaginatedVendors(res.data)
    return {
      ...result,
      items: result.items.map(normalizeVendorRecord),
    }
  },

  getVendorById: async (
    id: string | number,
    signal?: AbortSignal,
  ): Promise<VendorRecord | null> => {
    const res = await apiClient.get(`/vendor/${id}`, { signal })
    const vendor = extractItem<VendorRecord>(res.data)
    return vendor ? normalizeVendorRecord(vendor) : null
  },

  createVendor: async (payload: CreateVendorPayload) => {
    const res = await apiClient.post('/vendor', payload)
    return res.data
  },

  updateVendor: async (id: string | number, payload: UpdateVendorPayload) => {
    const res = await apiClient.put(`/vendor/${id}`, payload)
    return res.data
  },

  updateVendorStatus: async (
    id: string | number,
    payload: UpdateVendorStatusPayload,
  ) => {
    const res = await apiClient.patch(`/vendors/${id}/status`, payload)
    return res.data
  },
}
