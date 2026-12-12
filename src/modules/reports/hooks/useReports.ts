import { useMutation, useQuery } from '@tanstack/react-query'
import type { DcReportPayload, PoReportPayload } from '@/types/report'
import { reportApi } from '../api/reportApi'

export function useDownloadPoReportMutation() {
  return useMutation({
    mutationFn: (payload: PoReportPayload) => reportApi.downloadPoReport(payload),
  })
}

export function useDownloadDcReportMutation() {
  return useMutation({
    mutationFn: (payload: DcReportPayload) => reportApi.downloadDcReport(payload),
  })
}

export function useActiveProductsQuery(enabled = true) {
  return useQuery({
    queryKey: ['activeProducts'] as const,
    queryFn: () => reportApi.getActiveProducts(),
    enabled,
    staleTime: 1000 * 60 * 5,
    refetchOnMount: false,
  })
}
