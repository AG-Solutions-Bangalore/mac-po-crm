import { apiClient } from '@/lib/api-client'

export interface PoDashboardGraph1Item {
  year: string
  pending_count: string | number
  received_count: string | number
  cancel_count: string | number
}

export interface PoDashboardGraph2Item {
  year: string
  pending_count: string | number
  accept_count: string | number
  complete_count: string | number
  cancel_count: string | number
}

export interface PoDashboardData {
  all_po_count?: number
  pending_count?: number
  received_po_count?: number
  cancel_po_count?: number
  all_dc_count?: number
  pending_dc_count?: number
  accept_dc_count?: number
  complete_dc_count?: number
  cancel_dc_count?: number
  graph1?: PoDashboardGraph1Item[]
  graph2?: PoDashboardGraph2Item[]
  [key: string]: unknown
}

export const dashboardApi = {
  getPoDashboard: async (): Promise<PoDashboardData> => {
    const res = await apiClient.get('/po-dashboard')
    const payload = res.data as Record<string, unknown> | undefined
    if (
      payload &&
      typeof payload === 'object' &&
      payload.data &&
      typeof payload.data === 'object' &&
      !Array.isArray(payload.data)
    ) {
      return payload.data as PoDashboardData
    }
    return (payload as PoDashboardData) ?? {}
  },
}
