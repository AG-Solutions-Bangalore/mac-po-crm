import { useQuery } from '@tanstack/react-query'
import { dashboardApi } from '../api/dashboardApi'

export const DASHBOARD_QUERY_KEYS = {
  poDashboard: ['po-dashboard'] as const,
}

export function usePoDashboardQuery() {
  return useQuery({
    queryKey: DASHBOARD_QUERY_KEYS.poDashboard,
    queryFn: dashboardApi.getPoDashboard,
    retry: false,
  })
}
