import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { ProjectsQueryParams } from '@/types/project'
import { projectApi } from '../api/projectApi'

export const PROJECT_QUERY_KEYS = {
  all: ['projects'] as const,
  ongoing: (params: ProjectsQueryParams) =>
    ['projects', 'ongoing', params] as const,
  complete: (params: ProjectsQueryParams) =>
    ['projects', 'complete', params] as const,
  summary: (id: string | number) => ['projects', 'summary', String(id)] as const,
}

function normalizeParams(params: ProjectsQueryParams = {}): ProjectsQueryParams {
  return {
    page: params.page ?? 1,
    per_page: params.per_page,
    search: params.search?.trim() || undefined,
  }
}

export function useOngoingProjectsQuery(params: ProjectsQueryParams = {}) {
  const normalized = normalizeParams(params)
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.ongoing(normalized),
    queryFn: ({ signal }) => projectApi.getOngoingProjects(normalized, signal),
    placeholderData: keepPreviousData,
  })
}

export function useCompleteProjectsQuery(params: ProjectsQueryParams = {}) {
  const normalized = normalizeParams(params)
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.complete(normalized),
    queryFn: ({ signal }) => projectApi.getCompleteProjects(normalized, signal),
    placeholderData: keepPreviousData,
  })
}

export function useProjectSummaryQuery(id: string | number | undefined) {
  return useQuery({
    queryKey: PROJECT_QUERY_KEYS.summary(id ?? ''),
    queryFn: ({ signal }) => projectApi.getProjectSummaryById(id!, signal),
    enabled: Boolean(id),
  })
}
