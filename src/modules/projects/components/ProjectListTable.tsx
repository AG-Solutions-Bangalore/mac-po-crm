import { useMemo } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FolderKanban,
  Loader2,
  Search,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import type { PaginatedProjectsResponse } from '@/types/project'

interface ProjectListTableProps {
  data?: PaginatedProjectsResponse
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  onRetry: () => void
  search: string
  onSearchChange: (value: string) => void
  page: number
  onPageChange: (page: number) => void
  emptyTitle: string
  emptyDescription: string
}

function ProjectStatusBadge({ status }: { status?: string | null }) {
  const label = status?.trim() || 'Ongoing'
  const isComplete = label.toLowerCase() === 'complete' || label.toLowerCase() === 'completed'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        isComplete
          ? 'bg-status-approved-bg text-status-approved'
          : 'bg-status-ongoing-bg text-status-ongoing',
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          isComplete ? 'bg-status-approved' : 'bg-status-ongoing',
        )}
      />
      {label}
    </span>
  )
}

export function ProjectListTable({
  data,
  isLoading,
  isFetching,
  isError,
  onRetry,
  search,
  onSearchChange,
  onPageChange,
  emptyTitle,
  emptyDescription,
}: ProjectListTableProps) {
  const navigate = useNavigate()
  const filteredItems = useMemo(() => {
    const items = data?.items ?? []
    const q = search.trim().toLowerCase()
    if (!q) return items

    return items.filter((item) =>
      [
        item.quotation_ref,
        item.quotation_ref_rev,
        item.buyer_name,
        item.property_name,
        item.sales_name,
        item.prepared_name,
        item.sales_mobile,
        item.quotation_service_name,
        item.quotation_category_name,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    )
  }, [data?.items, search])

  const totalCount = data?.total ?? filteredItems.length
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search ref, buyer, property, sales or service..."
          className="rounded-full pl-9"
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          Loading projects...
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <p className="text-sm font-medium text-destructive">
            Failed to load projects.
          </p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try Again
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <FolderKanban className="size-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">{emptyTitle}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {search.trim()
                ? 'Try adjusting your search query.'
                : emptyDescription}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border/50">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Project Ref</TableHead>
                  <TableHead>Buyer &amp; Property</TableHead>
                  <TableHead>Sales / Prepared</TableHead>
                  <TableHead>Services</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.map((project, idx) => (
                  <TableRow
                    key={project.id}
                    onClick={() =>
                      navigate(`/projects/${project.id}`, {
                        state: { project },
                      })
                    }
                    style={{ animationDelay: `${Math.min(idx * 28, 320)}ms` }}
                    className="row-enter cursor-pointer"
                  >
                    <TableCell>
                      <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                        {project.quotation_ref || project.quotation_no || `#${project.id}`}
                      </span>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {formatDateDDMMYYYY(project.quotation_date)}
                        {project.quotation_ref_rev
                          ? ` · ${project.quotation_ref_rev}`
                          : ''}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">
                        {project.buyer_name || '—'}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {project.property_name || '—'}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm text-foreground">
                        {project.sales_name || project.prepared_name || '—'}
                      </div>
                      {project.sales_mobile || project.prepared_mobile ? (
                        <div className="text-xs text-muted-foreground">
                          {project.sales_mobile || project.prepared_mobile}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="max-w-[260px]">
                      <div
                        className="truncate text-sm text-foreground"
                        title={project.quotation_service_name ?? undefined}
                      >
                        {project.quotation_service_name || '—'}
                      </div>
                      {project.quotation_category_name ? (
                        <div
                          className="truncate text-xs text-muted-foreground"
                          title={project.quotation_category_name}
                        >
                          {project.quotation_category_name}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <ProjectStatusBadge status={project.quotation_status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={(e) => {
                          e.stopPropagation()
                          navigate(`/projects/${project.id}`, {
                            state: { project },
                          })
                        }}
                        aria-label={`View summary for ${project.quotation_ref || project.id}`}
                        title="View summary"
                      >
                        <Eye className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
            <p>
              Showing{' '}
              <span className="font-medium text-foreground">
                {filteredItems.length}
              </span>{' '}
              of{' '}
              <span className="font-medium text-foreground">{totalCount}</span>{' '}
              projects
            </p>

            {lastPage > 1 ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1 || isFetching}
                  onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                >
                  <ChevronLeft className="size-4" />
                  Prev
                </Button>
                <span className="px-2 font-medium text-foreground">
                  Page {currentPage} of {lastPage}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= lastPage || isFetching}
                  onClick={() =>
                    onPageChange(Math.min(lastPage, currentPage + 1))
                  }
                >
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </div>
  )
}
