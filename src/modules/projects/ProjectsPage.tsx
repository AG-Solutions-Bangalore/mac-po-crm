import { useState } from 'react'
import { CheckCircle2, FolderKanban, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { ProjectListTable } from './components/ProjectListTable'
import {
  useCompleteProjectsQuery,
  useOngoingProjectsQuery,
} from './hooks/useProjects'

export function ProjectsPage() {
  const [activeTab, setActiveTab] = useState<'ongoing' | 'complete'>('ongoing')

  const [ongoingSearch, setOngoingSearch] = useState('')
  const [ongoingPage, setOngoingPage] = useState(1)

  const [completeSearch, setCompleteSearch] = useState('')
  const [completePage, setCompletePage] = useState(1)

  const debouncedOngoingSearch = useDebouncedValue(ongoingSearch, 280)
  const debouncedCompleteSearch = useDebouncedValue(completeSearch, 280)

  const ongoingQuery = useOngoingProjectsQuery({
    page: ongoingPage,
    per_page: activeTab === 'ongoing' ? undefined : 1,
    search: debouncedOngoingSearch,
  })

  const completeQuery = useCompleteProjectsQuery({
    page: completePage,
    per_page: activeTab === 'complete' ? undefined : 1,
    search: debouncedCompleteSearch,
  })

  const isRefreshing =
    activeTab === 'ongoing'
      ? ongoingQuery.isFetching
      : completeQuery.isFetching

  const handleRefresh = () => {
    if (activeTab === 'ongoing') {
      ongoingQuery.refetch()
    } else {
      completeQuery.refetch()
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        subtitle="Track ongoing and completed projects in one place."
        actions={
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
            aria-label="Refresh projects"
            title="Refresh projects"
            className="size-10 rounded-full bg-card"
          >
            <RefreshCw
              className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`}
            />
          </Button>
        }
      />

      {/* Project Summary Bento Cards */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('ongoing')}
          className={`bento-shadow flex items-center justify-between rounded-2xl border px-3 py-3.5 text-left sm:px-5 sm:py-4 transition-all hover:-translate-y-0.5 ${
            activeTab === 'ongoing'
              ? 'border-primary/40 bg-card ring-2 ring-primary/15'
              : 'border-border/80 bg-card'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Ongoing Projects
            </p>
            <p className="mt-1 text-xl font-bold text-foreground tabular-nums sm:text-2xl">
              {ongoingQuery.data?.total ?? 0}
            </p>
          </div>
          <span className="flex size-10 items-center justify-center rounded-2xl bg-status-ongoing-bg text-status-ongoing">
            <FolderKanban className="size-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('complete')}
          className={`bento-shadow flex items-center justify-between rounded-2xl border px-3 py-3.5 text-left sm:px-5 sm:py-4 transition-all hover:-translate-y-0.5 ${
            activeTab === 'complete'
              ? 'border-primary/40 bg-card ring-2 ring-primary/15'
              : 'border-border/80 bg-card'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Completed Projects
            </p>
            <p className="mt-1 text-xl font-bold text-foreground tabular-nums sm:text-2xl">
              {completeQuery.data?.total ?? 0}
            </p>
          </div>
          <span className="flex size-10 items-center justify-center rounded-2xl bg-status-approved-bg text-status-approved">
            <CheckCircle2 className="size-5" />
          </span>
        </button>
      </div>

      <Card>
        <CardContent className="p-4 sm:p-5">
          {activeTab === 'ongoing' ? (
            <ProjectListTable
              data={ongoingQuery.data}
              isLoading={ongoingQuery.isLoading}
              isFetching={ongoingQuery.isFetching}
              isError={ongoingQuery.isError}
              onRetry={() => ongoingQuery.refetch()}
              search={ongoingSearch}
              onSearchChange={(val) => {
                setOngoingSearch(val)
                setOngoingPage(1)
              }}
              page={ongoingPage}
              onPageChange={setOngoingPage}
              emptyTitle="No ongoing projects"
              emptyDescription="There are currently no ongoing projects."
            />
          ) : (
            <ProjectListTable
              data={completeQuery.data}
              isLoading={completeQuery.isLoading}
              isFetching={completeQuery.isFetching}
              isError={completeQuery.isError}
              onRetry={() => completeQuery.refetch()}
              search={completeSearch}
              onSearchChange={(val) => {
                setCompleteSearch(val)
                setCompletePage(1)
              }}
              page={completePage}
              onPageChange={setCompletePage}
              emptyTitle="No completed projects"
              emptyDescription="Completed projects will appear here."
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
