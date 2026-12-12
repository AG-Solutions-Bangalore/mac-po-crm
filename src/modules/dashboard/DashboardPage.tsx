import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FolderKanban,
  Plus,
  Truck,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { cn } from '@/lib/utils'
import { useAuth } from '@/modules/auth'
import { normalizePoStatus } from '@/modules/po/api/poApi'
import { usePoListQuery } from '@/modules/po/hooks/usePo'
import {
  useCompleteProjectsQuery,
  useOngoingProjectsQuery,
} from '@/modules/projects/hooks/useProjects'
import { useVendorsQuery } from '@/modules/vendors/hooks/useVendors'
import { usePoDashboardQuery } from './hooks/useDashboard'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

interface BarSeriesItem {
  key: string
  label: string
  value: number
  barClass: string
}

interface DonutSegmentInput {
  label: string
  count: number
  color: string
  dotClass: string
}

function buildDonut(segs: DonutSegmentInput[]) {
  const rawTotal = segs.reduce((acc, s) => acc + s.count, 0)
  const safeTotal = Math.max(rawTotal, 1)
  const radius = 42
  const circumference = 2 * Math.PI * radius
  let offset = 0

  return {
    circumference,
    radius,
    total: rawTotal,
    items: segs.map((s) => {
      const pct = rawTotal > 0 ? Math.round((s.count / safeTotal) * 100) : 0
      const dash = (pct / 100) * circumference
      const currentOffset = offset
      offset += dash
      return {
        ...s,
        pct,
        dashArray: `${dash} ${circumference}`,
        dashOffset: -currentOffset,
      }
    }),
  }
}

function StatusPill({ status }: { status: string }) {
  const normalized = normalizePoStatus(status)
  const styles =
    normalized === 'Received'
      ? {
          wrap: 'bg-status-approved-bg text-status-approved',
          dot: 'bg-status-approved',
        }
      : normalized === 'Cancel'
        ? {
            wrap: 'bg-status-canceled-bg text-status-canceled',
            dot: 'bg-status-canceled',
          }
        : {
            wrap: 'bg-status-pending-bg text-status-pending',
            dot: 'bg-status-pending',
          }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        styles.wrap,
      )}
    >
      <span className={cn('size-1.5 rounded-full', styles.dot)} />
      {normalized}
    </span>
  )
}

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const displayName = user?.name || user?.username || 'Admin'
  const [hoveredPoBar, setHoveredPoBar] = useState<string | null>(null)
  const [hoveredDcBar, setHoveredDcBar] = useState<string | null>(null)
  const [hoveredPoSeg, setHoveredPoSeg] = useState<string | null>(null)
  const [hoveredDcSeg, setHoveredDcSeg] = useState<string | null>(null)

  const poDashboardQuery = usePoDashboardQuery()
  const dash = poDashboardQuery.data

  const totalPos = Number(dash?.all_po_count ?? 0)
  const pendingPos = Number(dash?.pending_count ?? 0)
  const receivedPos = Number(dash?.received_po_count ?? 0)
  const canceledPos = Number(dash?.cancel_po_count ?? 0)

  const totalDcs = Number(dash?.all_dc_count ?? 0)
  const pendingDcs = Number(dash?.pending_dc_count ?? 0)
  const acceptDcs = Number(dash?.accept_dc_count ?? 0)
  const completeDcs = Number(dash?.complete_dc_count ?? 0)
  const cancelDcs = Number(dash?.cancel_dc_count ?? 0)

  const graph1 = useMemo(() => dash?.graph1 ?? [], [dash?.graph1])
  const graph2 = useMemo(() => dash?.graph2 ?? [], [dash?.graph2])

  const allPoQuery = usePoListQuery({
    page: 1,
    per_page: 6,
    search: '',
    year: 'all',
    status: 'all',
  })
  const allVendorsQuery = useVendorsQuery({
    page: 1,
    per_page: 1,
    search: '',
    vendor_status: 'all',
  })
  const activeVendorsQuery = useVendorsQuery({
    page: 1,
    per_page: 1,
    search: '',
    vendor_status: 'Active',
  })
  const ongoingProjectsQuery = useOngoingProjectsQuery({
    page: 1,
    per_page: 1,
    search: '',
  })
  const completeProjectsQuery = useCompleteProjectsQuery({
    page: 1,
    per_page: 1,
    search: '',
  })

  const totalVendors = allVendorsQuery.data?.total ?? 0
  const activeVendors = activeVendorsQuery.data?.total ?? 0
  const ongoingProjects = ongoingProjectsQuery.data?.total ?? 0
  const completeProjects = completeProjectsQuery.data?.total ?? 0
  const recentPos = useMemo(
    () => (allPoQuery.data?.items ?? []).slice(0, 6),
    [allPoQuery.data?.items],
  )

  const poGraphMax = useMemo(() => {
    let max = 1
    for (const row of graph1) {
      max = Math.max(
        max,
        Number(row.pending_count) || 0,
        Number(row.received_count) || 0,
        Number(row.cancel_count) || 0,
      )
    }
    return max
  }, [graph1])

  const dcGraphMax = useMemo(() => {
    let max = 1
    for (const row of graph2) {
      max = Math.max(
        max,
        Number(row.pending_count) || 0,
        Number(row.accept_count) || 0,
        Number(row.complete_count) || 0,
        Number(row.cancel_count) || 0,
      )
    }
    return max
  }, [graph2])

  const poDonut = useMemo(
    () =>
      buildDonut([
        {
          label: 'Received',
          count: receivedPos,
          color: '#3B5BDB',
          dotClass: 'bg-[#3B5BDB]',
        },
        {
          label: 'Pending',
          count: pendingPos,
          color: '#F59E0B',
          dotClass: 'bg-amber-500',
        },
        {
          label: 'Canceled',
          count: canceledPos,
          color: '#F43F5E',
          dotClass: 'bg-rose-500',
        },
      ]),
    [receivedPos, pendingPos, canceledPos],
  )

  const dcDonut = useMemo(
    () =>
      buildDonut([
        {
          label: 'Complete',
          count: completeDcs,
          color: '#16A34A',
          dotClass: 'bg-emerald-500',
        },
        {
          label: 'Accept',
          count: acceptDcs,
          color: '#2563EB',
          dotClass: 'bg-blue-500',
        },
        {
          label: 'Pending',
          count: pendingDcs,
          color: '#F59E0B',
          dotClass: 'bg-amber-500',
        },
        {
          label: 'Cancel',
          count: cancelDcs,
          color: '#F43F5E',
          dotClass: 'bg-rose-500',
        },
      ]),
    [completeDcs, acceptDcs, pendingDcs, cancelDcs],
  )

  return (
    <div className="space-y-5">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[30px] sm:leading-tight">
            {getGreeting()}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s an overview of your purchase orders and delivery challans today.
          </p>
        </div>

        <div className="flex flex-wraps items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => navigate('/dc')}
            className="h-10 rounded-full border-border/80 bg-card px-4 text-[12px] md:text-sm font-medium"
          >
            <Truck className="mr-1.5 size-4" />
            Delivery Challans
          </Button>
          <Button
            onClick={() => navigate('/po')}
            className="bg-brand-gradient h-10 rounded-full px-5 text-[12px] md:text-sm  font-semibold text-white shadow-md shadow-primary/20 hover:opacity-95"
          >
            <Plus className="mr-1.5 size-4" />
            Purchase Orders
          </Button>
        </div>
      </div>

      {/* 4-Column KPI Bento Strip */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {/* Featured Primary Cobalt Card: Total POs */}
        <Card
          onClick={() => navigate('/po')}
          className="bg-brand-gradient card-enter stagger-1 relative cursor-pointer border-0 text-white shadow-lg shadow-primary/20 transition-all duration-200 hover:-translate-y-0.5"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-10 -right-10 size-36 rounded-full bg-white/15 blur-2xl"
          />
          <CardContent className="relative z-10 flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-white/80">
                  Total Purchase Orders
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
                  {totalPos.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-white/20 text-white backdrop-blur-xs">
                <ClipboardList className="size-5" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-white/85">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                {receivedPos} received
              </span>
              <span className="inline-flex items-center gap-0.5 font-medium text-white">
                View all <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Pending POs */}
        <Card
          onClick={() => navigate('/po')}
          className="card-enter stagger-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Pending POs
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {pendingPos.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-status-pending-bg text-status-pending">
                <Clock className="size-5" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-canceled-bg px-2.5 py-0.5 font-semibold text-status-canceled">
                {canceledPos} Canceled
              </span>
              <span className="text-muted-foreground">Awaiting delivery</span>
            </div>
          </CardContent>
        </Card>

        {/* Total DCs */}
        <Card
          onClick={() => navigate('/dc')}
          className="card-enter stagger-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Total DCs
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {totalDcs.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-brand-soft text-primary">
                <Truck className="size-5" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-approved-bg px-2.5 py-0.5 font-semibold text-status-approved">
                <span className="size-1.5 rounded-full bg-status-approved" />
                {completeDcs} Completed
              </span>
              <span className="text-muted-foreground">{acceptDcs} Accepted</span>
            </div>
          </CardContent>
        </Card>

        {/* Pending DCs */}
        <Card
          onClick={() => navigate('/dc')}
          className="card-enter stagger-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Pending DCs
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {pendingDcs.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-status-ongoing-bg text-status-ongoing">
                <Clock className="size-5" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-canceled-bg px-2.5 py-0.5 font-semibold text-status-canceled">
                {cancelDcs} Canceled
              </span>
              <span className="text-muted-foreground">Dispatch queue</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* PO Bento Row: graph1 Pill-Bar Chart + PO Donut */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* graph1: PO Yearly Graph */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle className="text-base font-semibold">
                Purchase Orders Overview (graph1)
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Yearly PO status volume by financial year
              </p>
            </div>
            <Link
              to="/po"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Details <ArrowUpRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {graph1.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-2xl bg-muted/40 text-sm text-muted-foreground">
                No PO graph data available
              </div>
            ) : (
              <div className="space-y-4">
                {graph1.map((row) => {
                  const series: BarSeriesItem[] = [
                    {
                      key: `${row.year}-pending`,
                      label: 'Pending',
                      value: Number(row.pending_count) || 0,
                      barClass: 'bg-amber-400/90 hover:bg-amber-500',
                    },
                    {
                      key: `${row.year}-received`,
                      label: 'Received',
                      value: Number(row.received_count) || 0,
                      barClass: 'bg-brand-gradient shadow-md shadow-primary/25',
                    },
                    {
                      key: `${row.year}-cancel`,
                      label: 'Cancel',
                      value: Number(row.cancel_count) || 0,
                      barClass: 'bg-rose-400/90 hover:bg-rose-500',
                    },
                  ]
                  return (
                    <div
                      key={row.year}
                      className="rounded-2xl bg-muted/40 px-4 pt-4 pb-4 sm:px-6"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                          FY {row.year}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Total:{' '}
                          {series.reduce((sum, item) => sum + item.value, 0)}
                        </span>
                      </div>
                      <div className="flex h-44 items-end justify-between gap-4 pt-6 sm:gap-8">
                        {series.map((bar) => {
                          const isHovered = hoveredPoBar === bar.key
                          const isDimmed = hoveredPoBar !== null && !isHovered
                          const pct =
                            bar.value > 0
                              ? Math.max(
                                  Math.round((bar.value / poGraphMax) * 100),
                                  16,
                                )
                              : 8
                          return (
                            <button
                              key={bar.key}
                              type="button"
                              onClick={() => navigate('/po')}
                              onMouseEnter={() => setHoveredPoBar(bar.key)}
                              onMouseLeave={() => setHoveredPoBar(null)}
                              className={cn(
                                'group relative flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-xl outline-none transition-opacity duration-200',
                                isDimmed ? 'opacity-50' : 'opacity-100',
                              )}
                            >
                              {isHovered ? (
                                <div className="animate-in fade-in zoom-in-95 pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-xs text-background shadow-lg duration-150">
                                  <span className="font-semibold">
                                    FY {row.year} · {bar.label}:{' '}
                                  </span>
                                  <span className="tabular-nums">
                                    {bar.value}
                                  </span>
                                </div>
                              ) : null}
                              <span className="text-xs font-semibold text-foreground tabular-nums">
                                {bar.value}
                              </span>
                              <div className="flex h-28 w-full max-w-[56px] items-end justify-center">
                                <div
                                  style={{ height: `${pct}%` }}
                                  className={cn(
                                    'w-full rounded-2xl transition-all duration-300 group-hover:scale-[1.03]',
                                    bar.barClass,
                                  )}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                                {bar.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PO Donut Chart */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle className="text-base font-semibold">
                PO Status Breakdown
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Distribution across all purchase orders
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-between gap-6 pt-2 sm:flex-row">
            <div className="relative flex size-40 shrink-0 items-center justify-center">
              {hoveredPoSeg ? (
                (() => {
                  const activeSeg = poDonut.items.find(
                    (s) => s.label === hoveredPoSeg,
                  )
                  if (!activeSeg) return null
                  return (
                    <div className="animate-in fade-in zoom-in-95 pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-xs text-background shadow-lg duration-150">
                      <span className="font-semibold">{activeSeg.label}:</span>{' '}
                      <span className="tabular-nums">
                        {activeSeg.count} ({activeSeg.pct}%)
                      </span>
                    </div>
                  )
                })()
              ) : null}

              <svg
                viewBox="0 0 110 110"
                className="size-full -rotate-90 overflow-visible"
              >
                <circle
                  cx="55"
                  cy="55"
                  r={poDonut.radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-muted/70"
                />
                {poDonut.items
                  .filter((seg) => seg.count > 0)
                  .map((seg) => {
                    const isHovered = hoveredPoSeg === seg.label
                    const isDimmed = hoveredPoSeg !== null && !isHovered
                    return (
                      <circle
                        key={seg.label}
                        cx="55"
                        cy="55"
                        r={poDonut.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 17 : 14}
                        strokeLinecap="round"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        onMouseEnter={() => setHoveredPoSeg(seg.label)}
                        onMouseLeave={() => setHoveredPoSeg(null)}
                        onClick={() => navigate('/po')}
                        className={cn(
                          'cursor-pointer transition-all duration-200',
                          isDimmed ? 'opacity-35' : 'opacity-100',
                        )}
                      />
                    )
                  })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                {(() => {
                  const activeSeg = hoveredPoSeg
                    ? poDonut.items.find((s) => s.label === hoveredPoSeg)
                    : null
                  return activeSeg ? (
                    <>
                      <span className="text-2xl font-bold text-foreground tabular-nums">
                        {activeSeg.count}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {activeSeg.label} ({activeSeg.pct}%)
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl font-bold text-foreground tabular-nums">
                        {poDonut.total}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Total POs
                      </span>
                    </>
                  )
                })()}
              </div>
            </div>

            <div className="w-full flex-1 space-y-2.5">
              {poDonut.items.map((seg) => {
                const isHovered = hoveredPoSeg === seg.label
                return (
                  <button
                    key={seg.label}
                    type="button"
                    onClick={() => navigate('/po')}
                    onMouseEnter={() => setHoveredPoSeg(seg.label)}
                    onMouseLeave={() => setHoveredPoSeg(null)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-all',
                      isHovered
                        ? 'bg-muted ring-1 ring-border'
                        : 'bg-muted/40 hover:bg-muted/70',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn('size-2.5 rounded-full', seg.dotClass)}
                      />
                      <span className="text-sm font-medium text-foreground">
                        {seg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-foreground">
                        {seg.count}
                      </span>
                      <span className="text-muted-foreground">({seg.pct}%)</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DC Bento Row: graph2 Pill-Bar Chart + DC Donut */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* graph2: DC Yearly Graph */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle className="text-base font-semibold">
                Delivery Challans Overview (graph2)
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Yearly DC status volume by financial year
              </p>
            </div>
            <Link
              to="/dc"
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Details <ArrowUpRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            {graph2.length === 0 ? (
              <div className="flex h-56 items-center justify-center rounded-2xl bg-muted/40 text-sm text-muted-foreground">
                No DC graph data available
              </div>
            ) : (
              <div className="space-y-4">
                {graph2.map((row) => {
                  const series: BarSeriesItem[] = [
                    {
                      key: `${row.year}-dc-pending`,
                      label: 'Pending',
                      value: Number(row.pending_count) || 0,
                      barClass: 'bg-amber-400/90 hover:bg-amber-500',
                    },
                    {
                      key: `${row.year}-dc-accept`,
                      label: 'Accept',
                      value: Number(row.accept_count) || 0,
                      barClass: 'bg-sky-400/90 hover:bg-sky-500',
                    },
                    {
                      key: `${row.year}-dc-complete`,
                      label: 'Complete',
                      value: Number(row.complete_count) || 0,
                      barClass: 'bg-emerald-400/90 hover:bg-emerald-500',
                    },
                    {
                      key: `${row.year}-dc-cancel`,
                      label: 'Cancel',
                      value: Number(row.cancel_count) || 0,
                      barClass: 'bg-rose-400/90 hover:bg-rose-500',
                    },
                  ]
                  return (
                    <div
                      key={row.year}
                      className="rounded-2xl bg-muted/40 px-4 pt-4 pb-4 sm:px-6"
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-primary">
                          FY {row.year}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Total:{' '}
                          {series.reduce((sum, item) => sum + item.value, 0)}
                        </span>
                      </div>
                      <div className="flex h-44 items-end justify-between gap-3 pt-6 sm:gap-6">
                        {series.map((bar) => {
                          const isHovered = hoveredDcBar === bar.key
                          const isDimmed = hoveredDcBar !== null && !isHovered
                          const pct =
                            bar.value > 0
                              ? Math.max(
                                  Math.round((bar.value / dcGraphMax) * 100),
                                  16,
                                )
                              : 8
                          return (
                            <button
                              key={bar.key}
                              type="button"
                              onClick={() => navigate('/dc')}
                              onMouseEnter={() => setHoveredDcBar(bar.key)}
                              onMouseLeave={() => setHoveredDcBar(null)}
                              className={cn(
                                'group relative flex h-full flex-1 flex-col items-center justify-end gap-2 rounded-xl outline-none transition-opacity duration-200',
                                isDimmed ? 'opacity-50' : 'opacity-100',
                              )}
                            >
                              {isHovered ? (
                                <div className="animate-in fade-in zoom-in-95 pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-xs text-background shadow-lg duration-150">
                                  <span className="font-semibold">
                                    FY {row.year} · {bar.label}:{' '}
                                  </span>
                                  <span className="tabular-nums">
                                    {bar.value}
                                  </span>
                                </div>
                              ) : null}
                              <span className="text-xs font-semibold text-foreground tabular-nums">
                                {bar.value}
                              </span>
                              <div className="flex h-28 w-full max-w-[52px] items-end justify-center">
                                <div
                                  style={{ height: `${pct}%` }}
                                  className={cn(
                                    'w-full rounded-2xl transition-all duration-300 group-hover:scale-[1.03]',
                                    bar.barClass,
                                  )}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                                {bar.label}
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* DC Donut Chart */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
            <div>
              <CardTitle className="text-base font-semibold">
                DC Status Breakdown
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Distribution across all delivery challans
              </p>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col items-center justify-between gap-6 pt-2 sm:flex-row">
            <div className="relative flex size-40 shrink-0 items-center justify-center">
              {hoveredDcSeg ? (
                (() => {
                  const activeSeg = dcDonut.items.find(
                    (s) => s.label === hoveredDcSeg,
                  )
                  if (!activeSeg) return null
                  return (
                    <div className="animate-in fade-in zoom-in-95 pointer-events-none absolute -top-3 left-1/2 z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-xs text-background shadow-lg duration-150">
                      <span className="font-semibold">{activeSeg.label}:</span>{' '}
                      <span className="tabular-nums">
                        {activeSeg.count} ({activeSeg.pct}%)
                      </span>
                    </div>
                  )
                })()
              ) : null}

              <svg
                viewBox="0 0 110 110"
                className="size-full -rotate-90 overflow-visible"
              >
                <circle
                  cx="55"
                  cy="55"
                  r={dcDonut.radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-muted/70"
                />
                {dcDonut.items
                  .filter((seg) => seg.count > 0)
                  .map((seg) => {
                    const isHovered = hoveredDcSeg === seg.label
                    const isDimmed = hoveredDcSeg !== null && !isHovered
                    return (
                      <circle
                        key={seg.label}
                        cx="55"
                        cy="55"
                        r={dcDonut.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 17 : 14}
                        strokeLinecap="round"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        onMouseEnter={() => setHoveredDcSeg(seg.label)}
                        onMouseLeave={() => setHoveredDcSeg(null)}
                        onClick={() => navigate('/dc')}
                        className={cn(
                          'cursor-pointer transition-all duration-200',
                          isDimmed ? 'opacity-35' : 'opacity-100',
                        )}
                      />
                    )
                  })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                {(() => {
                  const activeSeg = hoveredDcSeg
                    ? dcDonut.items.find((s) => s.label === hoveredDcSeg)
                    : null
                  return activeSeg ? (
                    <>
                      <span className="text-2xl font-bold text-foreground tabular-nums">
                        {activeSeg.count}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {activeSeg.label} ({activeSeg.pct}%)
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-2xl font-bold text-foreground tabular-nums">
                        {dcDonut.total}
                      </span>
                      <span className="text-[11px] font-medium text-muted-foreground">
                        Total DCs
                      </span>
                    </>
                  )
                })()}
              </div>
            </div>

            <div className="w-full flex-1 space-y-2.5">
              {dcDonut.items.map((seg) => {
                const isHovered = hoveredDcSeg === seg.label
                return (
                  <button
                    key={seg.label}
                    type="button"
                    onClick={() => navigate('/dc')}
                    onMouseEnter={() => setHoveredDcSeg(seg.label)}
                    onMouseLeave={() => setHoveredDcSeg(null)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-all',
                      isHovered
                        ? 'bg-muted ring-1 ring-border'
                        : 'bg-muted/40 hover:bg-muted/70',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn('size-2.5 rounded-full', seg.dotClass)}
                      />
                      <span className="text-sm font-medium text-foreground">
                        {seg.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs tabular-nums">
                      <span className="font-semibold text-foreground">
                        {seg.count}
                      </span>
                      <span className="text-muted-foreground">({seg.pct}%)</span>
                    </div>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Row: Vendors & Projects */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 sm:gap-4">
        <Card
          onClick={() => navigate('/vendors')}
          className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Total Vendors
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {totalVendors.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-brand-soft text-primary">
                <Building2 className="size-5" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-approved-bg px-2.5 py-0.5 font-semibold text-status-approved">
                <span className="size-1.5 rounded-full bg-status-approved" />
                {activeVendors} Active
              </span>
              <span className="text-muted-foreground">Suppliers</span>
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => navigate('/projects')}
          className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Ongoing Projects
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {ongoingProjects.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-status-ongoing-bg text-status-ongoing">
                <FolderKanban className="size-5" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="text-muted-foreground">Active pipeline</span>
              <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                View <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </CardContent>
        </Card>

        <Card
          onClick={() => navigate('/projects')}
          className="cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Completed Projects
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-3xl">
                  {completeProjects.toLocaleString()}
                </p>
              </div>
              <div className="flex size-8 shrink-0 items-center justify-center rounded-2xl sm:size-10 bg-status-completed-bg text-status-completed">
                <CheckCircle2 className="size-5" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs">
              <span className="text-muted-foreground">Finished projects</span>
              <span className="inline-flex items-center gap-0.5 font-medium text-primary">
                View <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Bento Row: Recent Purchase Orders */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-2">
          <div>
            <CardTitle className="text-base font-semibold">
              Recent Purchase Orders
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Latest purchase orders issued across your projects
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/po')}
            className="rounded-full"
          >
            View all <ArrowUpRight className="ml-1 size-3.5" />
          </Button>
        </CardHeader>
        <CardContent>
          {allPoQuery.isLoading ? (
            <div className="flex h-36 items-center justify-center text-sm text-muted-foreground">
              Loading recent purchase orders...
            </div>
          ) : recentPos.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-medium text-foreground">
                No purchase orders yet
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/50">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>PO Reference</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Project</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentPos.map((po, idx) => {
                    const vendorLabel = po.vendor_name || 'Vendor'
                    const initials = vendorLabel
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('')
                    return (
                      <TableRow
                        key={po.id}
                        onClick={() => navigate(`/po/${po.id}`)}
                        style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
                        className="row-enter cursor-pointer"
                      >
                        <TableCell>
                          <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                            {po.po_ref || po.po_no || `PO-${po.id}`}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2.5">
                            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-foreground">
                              {initials || 'V'}
                            </span>
                            <span className="font-medium text-foreground">
                              {vendorLabel}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {po.project_ref ||
                            po.quotation_ref ||
                            po.project_name ||
                            '—'}
                        </TableCell>
                        <TableCell className="text-muted-foreground tabular-nums">
                          {po.po_date ? formatDateDDMMYYYY(po.po_date) : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <StatusPill
                            status={po.po_status ?? po.status ?? ''}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
