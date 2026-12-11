import { apiClient } from '@/lib/api-client'
import type {
  PaginatedProjectsResponse,
  ProjectRecord,
  ProjectsQueryParams,
} from '@/types/project'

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

function extractPaginatedProjects(payload: unknown): PaginatedProjectsResponse {
  const root =
    payload && typeof payload === 'object'
      ? (payload as Record<string, unknown>)
      : {}
  const paginator =
    root.data && typeof root.data === 'object' && !Array.isArray(root.data)
      ? (root.data as Record<string, unknown>)
      : root

  const items = extractArray<ProjectRecord>(payload, ['data', 'projects'])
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

async function fetchProjectList(
  endpoint: '/ongoingProject' | '/completeProject',
  params: ProjectsQueryParams = {},
  signal?: AbortSignal,
): Promise<PaginatedProjectsResponse> {
  const query: Record<string, string | number> = {}
  if (params.page) query.page = params.page
  if (params.per_page) query.per_page = params.per_page
  if (params.search?.trim()) query.search = params.search.trim()

  const res = await apiClient.get(endpoint, { params: query, signal })
  return extractPaginatedProjects(res.data)
}

export const projectApi = {
  getOngoingProjects: (
    params: ProjectsQueryParams = {},
    signal?: AbortSignal,
  ) => fetchProjectList('/ongoingProject', params, signal),

  getCompleteProjects: (
    params: ProjectsQueryParams = {},
    signal?: AbortSignal,
  ) => fetchProjectList('/completeProject', params, signal),

  getProjectSummaryById: async (
    id: string | number,
    signal?: AbortSignal,
  ): Promise<ProjectRecord | null> => {
    const res = await apiClient.get(`/rev-project/${id}`, { signal })
    const payload = res.data as Record<string, unknown> | undefined
    if (!payload || typeof payload !== 'object') return null
    if (payload.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) {
      return payload.data as ProjectRecord
    }
    return payload as unknown as ProjectRecord
  },
}
