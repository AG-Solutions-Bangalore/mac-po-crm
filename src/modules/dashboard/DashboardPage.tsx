import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  ClipboardList,
  Clock,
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
import { cn } from '@/lib/utils'
import { useAuth } from '@/modules/auth'
import { usePoDashboardQuery } from './hooks/useDashboard'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const displayName = user?.name || user?.username || 'Admin'
  const [hoveredBar, setHoveredBar] = useState<string | null>(null)
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null)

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

  const barMetrics = useMemo(() => {
    const items = [
      {
        label: 'Pending POs',
        detail: 'Awaiting delivery',
        to: '/po',
        value: pendingPos,
        barClass: 'bg-amber-400/90 hover:bg-amber-500',
      },
      {
        label: 'Received POs',
        detail: 'Completed orders',
        to: '/po',
        value: receivedPos,
        barClass: 'bg-brand-gradient shadow-md shadow-primary/25',
      },
      {
        label: 'Canceled POs',
        detail: 'Voided orders',
        to: '/po',
        value: canceledPos,
        barClass: 'bg-rose-400/90 hover:bg-rose-500',
      },
      {
        label: 'Pending DCs',
        detail: 'Awaiting acceptance',
        to: '/dc',
        value: pendingDcs,
        barClass: 'bg-sky-400/90 hover:bg-sky-500',
      },
      {
        label: 'Done DCs',
        detail: 'Completed challans',
        to: '/dc',
        value: completeDcs,
        barClass: 'bg-emerald-400/90 hover:bg-emerald-500',
      },
    ]
    const maxVal = Math.max(...items.map((i) => i.value), 1)
    return items.map((item) => ({
      ...item,
      pct: Math.max(Math.round((item.value / maxVal) * 100), 12),
    }))
  }, [pendingPos, receivedPos, canceledPos, pendingDcs, completeDcs])

  const donutSegments = useMemo(() => {
    const total = Math.max(pendingPos + receivedPos + canceledPos, 1)
    const pendingPct = Math.round((pendingPos / total) * 100)
    const receivedPct = Math.round((receivedPos / total) * 100)
    const canceledPct = Math.max(0, 100 - pendingPct - receivedPct)

    const radius = 42
    const circumference = 2 * Math.PI * radius
    const segs = [
      {
        label: 'Received',
        count: receivedPos,
        pct: receivedPct,
        color: '#3B5BDB',
        dotClass: 'bg-[#3B5BDB]',
      },
      {
        label: 'Pending',
        count: pendingPos,
        pct: pendingPct,
        color: '#F59E0B',
        dotClass: 'bg-amber-500',
      },
      {
        label: 'Canceled',
        count: canceledPos,
        pct: canceledPct,
        color: '#F43F5E',
        dotClass: 'bg-rose-500',
      },
    ]

    let offset = 0
    return {
      circumference,
      radius,
      total: pendingPos + receivedPos + canceledPos,
      items: segs.map((s) => {
        const dash = (s.pct / 100) * circumference
        const currentOffset = offset
        offset += dash
        return {
          ...s,
          dashArray: `${dash} ${circumference}`,
          dashOffset: -currentOffset,
        }
      }),
    }
  }, [pendingPos, receivedPos, canceledPos])

  return (
    <div className="space-y-5">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-[30px] sm:leading-tight">
            {getGreeting()}, {displayName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Here&apos;s an overview of your vendors, projects, and purchase orders today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="outline"
            onClick={() => navigate('/dc')}
            className="h-10 rounded-full border-border/80 bg-card px-4 text-sm font-medium"
          >
            <Truck className="mr-1.5 size-4" />
            Delivery Challans
          </Button>
          <Button
            onClick={() => navigate('/po')}
            className="bg-brand-gradient h-10 rounded-full px-5 text-sm font-semibold text-white shadow-md shadow-primary/20 hover:opacity-95"
          >
            <Plus className="mr-1.5 size-4" />
            Purchase Orders
          </Button>
        </div>
      </div>

      {/* 4-Column KPI Bento Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Featured Primary Cobalt Card */}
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
                <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">
                  {totalPos.toLocaleString()}
                </p>
              </div>
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white backdrop-blur-xs">
                <ClipboardList className="size-5" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-white/85">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                {receivedPos} received
              </span>
              <span className="inline-flex items-center gap-0.5 font-medium text-white">
                View all <ArrowUpRight className="size-3.5" />
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Total DCs */}
        <Card
          onClick={() => navigate('/dc')}
          className="card-enter stagger-2 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Total DCs
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {totalDcs.toLocaleString()}
                </p>
              </div>
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-primary">
                <Truck className="size-5" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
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
          className="card-enter stagger-3 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Pending DCs
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {pendingDcs.toLocaleString()}
                </p>
              </div>
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-status-ongoing-bg text-status-ongoing">
                <Clock className="size-5" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-canceled-bg px-2.5 py-0.5 font-semibold text-status-canceled">
                {cancelDcs} Canceled
              </span>
              <span className="text-muted-foreground">Dispatch queue</span>
            </div>
          </CardContent>
        </Card>

        {/* Pending POs */}
        <Card
          onClick={() => navigate('/po')}
          className="card-enter stagger-4 cursor-pointer transition-all duration-200 hover:-translate-y-0.5"
        >
          <CardContent className="flex flex-col justify-between gap-4 px-5 py-1">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  Pending POs
                </p>
                <p className="mt-2 text-3xl font-bold tracking-tight text-foreground tabular-nums">
                  {pendingPos.toLocaleString()}
                </p>
              </div>
              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-status-pending-bg text-status-pending">
                <Clock className="size-5" />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-status-canceled-bg px-2.5 py-0.5 font-semibold text-status-canceled">
                {canceledPos} Canceled
              </span>
              <span className="text-muted-foreground">Awaiting delivery</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Middle Bento Row: Pill Bar Chart + Donut Breakdown */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Rounded Pill-Bar Activity Chart */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-semibold">
                Operations Overview
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Live volume across purchase orders and project stages
              </p>
            </div>
            <Link
              to="/po"
              className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Details <ArrowUpRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="pt-2">
            <div className="flex h-56 items-end justify-between gap-3 rounded-2xl bg-muted/40 px-4 pt-10 pb-4 sm:gap-5 sm:px-6">
              {barMetrics.map((bar) => {
                const isHovered = hoveredBar === bar.label
                const isDimmed = hoveredBar !== null && !isHovered
                return (
                  <button
                    key={bar.label}
                    type="button"
                    onClick={() => navigate(bar.to)}
                    onMouseEnter={() => setHoveredBar(bar.label)}
                    onMouseLeave={() => setHoveredBar(null)}
                    onFocus={() => setHoveredBar(bar.label)}
                    onBlur={() => setHoveredBar(null)}
                    className={cn(
                      'group relative flex h-full flex-1 flex-col items-center justify-end gap-2.5 rounded-xl outline-none transition-opacity duration-200',
                      isDimmed ? 'opacity-50' : 'opacity-100',
                    )}
                  >
                    {/* Hover Tooltip */}
                    {isHovered ? (
                      <div className="animate-in fade-in zoom-in-95 pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-xl bg-foreground px-3 py-1.5 text-left text-xs text-background shadow-lg duration-150">
                        <p className="font-semibold">
                          {bar.label}: <span className="tabular-nums">{bar.value}</span>
                        </p>
                        <p className="text-[10px] opacity-75">{bar.detail}</p>
                      </div>
                    ) : null}

                    <span className="text-xs font-semibold text-foreground tabular-nums">
                      {bar.value}
                    </span>
                    <div className="flex h-36 w-full max-w-[54px] items-end justify-center">
                      <div
                        style={{ height: `${bar.pct}%` }}
                        className={cn(
                          'w-full rounded-2xl transition-all duration-300 group-hover:scale-[1.03]',
                          bar.barClass,
                        )}
                      />
                    </div>
                    <span className="text-center text-[11px] font-medium text-muted-foreground group-hover:text-foreground">
                      {bar.label}
                    </span>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {/* Donut Chart Breakdown */}
        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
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
              {/* Floating Tooltip for Hovered Donut Segment */}
              {hoveredSegment ? (
                (() => {
                  const activeSeg = donutSegments.items.find(
                    (s) => s.label === hoveredSegment,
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

              <svg viewBox="0 0 110 110" className="size-full -rotate-90 overflow-visible">
                <circle
                  cx="55"
                  cy="55"
                  r={donutSegments.radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="14"
                  className="text-muted/70"
                />
                {donutSegments.items
                  .filter((seg) => seg.count > 0)
                  .map((seg) => {
                    const isHovered = hoveredSegment === seg.label
                    const isDimmed = hoveredSegment !== null && !isHovered
                    return (
                      <circle
                        key={seg.label}
                        cx="55"
                        cy="55"
                        r={donutSegments.radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isHovered ? 17 : 14}
                        strokeLinecap="round"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        onMouseEnter={() => setHoveredSegment(seg.label)}
                        onMouseLeave={() => setHoveredSegment(null)}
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
                  const activeSeg = hoveredSegment
                    ? donutSegments.items.find((s) => s.label === hoveredSegment)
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
                        {donutSegments.total}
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
              {donutSegments.items.map((seg) => {
                const isHovered = hoveredSegment === seg.label
                return (
                  <button
                    key={seg.label}
                    type="button"
                    onClick={() => navigate('/po')}
                    onMouseEnter={() => setHoveredSegment(seg.label)}
                    onMouseLeave={() => setHoveredSegment(null)}
                    className={cn(
                      'flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-all',
                      isHovered
                        ? 'bg-muted ring-1 ring-border'
                        : 'bg-muted/40 hover:bg-muted/70',
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className={cn('size-2.5 rounded-full', seg.dotClass)} />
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

      {/* Bottom Bento Row: Yearly PO Summary (graph1) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-base font-semibold">
              Yearly Purchase Order Summary
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Breakdown by financial year from po-dashboard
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
          {poDashboardQuery.isLoading ? (
            <div className="flex h-36 items-center justify-center text-sm text-muted-foreground">
              Loading dashboard summary...
            </div>
          ) : graph1.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-medium text-foreground">
                No yearly summary data available
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/50">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Financial Year</TableHead>
                    <TableHead className="text-right">Pending</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Canceled</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {graph1.map((row, idx) => (
                    <TableRow
                      key={row.year}
                      style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
                      className="row-enter"
                    >
                      <TableCell>
                        <span className="inline-flex items-center rounded-lg bg-brand-soft px-2.5 py-1 text-xs font-semibold text-primary">
                          FY {row.year}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-status-pending">
                        {row.pending_count}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-status-approved">
                        {row.received_count}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums text-status-canceled">
                        {row.cancel_count}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
