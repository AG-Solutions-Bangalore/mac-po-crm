import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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

  const ongoingQuery = useOngoingProjectsQuery({
    page: ongoingPage,
    search: ongoingSearch,
  })

  const completeQuery = useCompleteProjectsQuery({
    page: completePage,
    search: completeSearch,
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
          >
            <RefreshCw
              className={`size-4 ${isRefreshing ? 'animate-spin' : ''}`}
            />
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <Tabs
            value={activeTab}
            onValueChange={(val) =>
              setActiveTab(val === 'complete' ? 'complete' : 'ongoing')
            }
            className="space-y-4"
          >
            <TabsList
              variant="line"
              className="h-auto w-full justify-start gap-6 rounded-none border-b border-border bg-transparent p-0"
            >
              <TabsTrigger
                value="ongoing"
                className="group/tab flex-none gap-2 rounded-none px-0.5 pt-1 pb-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-active:font-semibold data-active:text-foreground after:bottom-[-1px] after:h-[2px] after:bg-foreground"
              >
                <span>Ongoing Projects</span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground transition-colors group-data-active/tab:bg-foreground/10 group-data-active/tab:text-foreground">
                  {ongoingQuery.data?.total ?? 0}
                </span>
              </TabsTrigger>
              <TabsTrigger
                value="complete"
                className="group/tab flex-none gap-2 rounded-none px-0.5 pt-1 pb-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-active:font-semibold data-active:text-foreground after:bottom-[-1px] after:h-[2px] after:bg-foreground"
              >
                <span>Completed Projects</span>
                <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium tabular-nums text-muted-foreground transition-colors group-data-active/tab:bg-foreground/10 group-data-active/tab:text-foreground">
                  {completeQuery.data?.total ?? 0}
                </span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="ongoing">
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
            </TabsContent>

            <TabsContent value="complete">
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
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
