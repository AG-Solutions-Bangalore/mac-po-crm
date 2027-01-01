import { useMemo } from 'react'
import {
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardPlus,
  Loader2,
  Mail,
  Package,
  Phone,
  Truck,
  UserRound,
} from 'lucide-react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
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
import type { ProjectRecord, ProjectSubItem } from '@/types/project'
import { useProjectSummaryQuery } from './hooks/useProjects'

function splitTags(value?: string | null): string[] {
  if (!value) return []
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

export interface SummaryProductItem {
  product_id: number | string
  product_name: string
  quantity: number
  remarks?: string
}

function groupProductsByName(subs: ProjectSubItem[] = []): SummaryProductItem[] {
  const grouped = new Map<
    string,
    { item: SummaryProductItem; notes: string[]; seenNotes: Set<string> }
  >()

  for (const item of subs) {
    const rawName = String(item?.product_name ?? '').trim()
    const productName = rawName || '—'
    const productId = item?.quotation_sub_product_id ?? productName
    const key = String(productId)
    const qty =
      Number(
        item?.quotation_sub_quantity ??
          item?.project_sub_quantity ??
          item?.sub_quantity ??
          item?.quantity,
      ) || 0
    const note = String(item?.quotation_sub_notes ?? '').trim()

    const existing = grouped.get(key)
    if (existing) {
      existing.item.quantity += qty
      if (note && !existing.seenNotes.has(note.toLowerCase())) {
        existing.seenNotes.add(note.toLowerCase())
        existing.notes.push(note)
      }
    } else {
      const seenNotes = new Set<string>()
      const notes: string[] = []
      if (note) {
        seenNotes.add(note.toLowerCase())
        notes.push(note)
      }
      grouped.set(key, {
        item: {
          product_id: productId,
          product_name: productName,
          quantity: qty,
        },
        notes,
        seenNotes,
      })
    }
  }

  return Array.from(grouped.values(), ({ item, notes }) => ({
    ...item,
    remarks: notes.join(', '),
  }))
}

export function ProjectSummaryPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const stateProject = (location.state as { project?: ProjectRecord } | null)
    ?.project

  const summaryQuery = useProjectSummaryQuery(id)
  const project = summaryQuery.data ?? stateProject

  const productSummaryRows = useMemo(
    () => groupProductsByName(summaryQuery.data?.subs ?? []),
    [summaryQuery.data?.subs],
  )

  const totalQuantity = useMemo(
    () => productSummaryRows.reduce((acc, row) => acc + row.quantity, 0),
    [productSummaryRows],
  )

  const statusLabel = project?.quotation_status?.trim() || 'Ongoing'
  const isComplete =
    statusLabel.toLowerCase() === 'complete' ||
    statusLabel.toLowerCase() === 'completed'

  const services = splitTags(project?.quotation_service_name)
  const categories = splitTags(project?.quotation_category_name)

  return (
    <div className="space-y-5">
      <PageHeader
        title={
          project?.quotation_ref_rev ||
          project?.quotation_ref ||
          (id ? `Project #${id}` : 'Project Summary')
        }
        subtitle={
          project
            ? `${project.buyer_name || 'Client'} · ${project.property_name || 'Property'}`
            : 'Product summary and project overview'
        }
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/projects')}
              className="gap-2"
            >
              <ArrowLeft className="size-4" />
              Back to Projects
            </Button>
            {project ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    navigate(id ? `/dc/create?revId=${id}` : '/dc/create', {
                      state: {
                        project_ref: project.quotation_ref ?? '',
                        project_ref_rev: project.quotation_ref_rev ?? '',
                      },
                    })
                  }
                  disabled={summaryQuery.isLoading}
                  className="gap-2"
                >
                  <Truck className="size-4" />
                  Create DC
                </Button>
                <Button
                  type="button"
                  onClick={() =>
                    navigate(id ? `/po/create?revId=${id}` : '/po/create', {
                      state: {
                        project_ref: project.quotation_ref ?? '',
                        project_ref_rev: project.quotation_ref_rev ?? '',
                        summaryProducts: productSummaryRows,
                      },
                    })
                  }
                  disabled={summaryQuery.isLoading}
                  className="bg-brand-gradient gap-2 text-white shadow-sm hover:opacity-95"
                >
                  <ClipboardPlus className="size-4" />
                  Create PO
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {summaryQuery.isLoading && !project ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin text-primary" />
            Loading project summary...
          </CardContent>
        </Card>
      ) : summaryQuery.isError && !project ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm font-medium text-destructive">
              Unable to load project summary.
            </p>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => summaryQuery.refetch()}
              >
                Try Again
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => navigate('/projects')}
              >
                Back to Projects
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : !project ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <p className="text-sm font-medium text-foreground">
              Project summary not found.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/projects')}
            >
              Return to Projects
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Top Overview Strip */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Status &amp; Reference
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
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
                    {statusLabel}
                  </span>
                </div>
                <p className="font-semibold text-foreground">
                  {project.quotation_ref || '—'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {project.quotation_ref_rev
                    ? `Rev: ${project.quotation_ref_rev}`
                    : 'No revision'}
                  {project.year ? ` · FY ${project.year}` : ''}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <UserRound className="size-3.5" />
                  Buyer &amp; Property
                </div>
                <p className="font-semibold text-foreground">
                  {project.buyer_name || '—'}
                </p>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Building2 className="size-3" />
                  {project.property_name || '—'}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <Calendar className="size-3.5" />
                  Timeline
                </div>
                <p className="font-semibold text-foreground">
                  Quoted: {formatDateDDMMYYYY(project.quotation_date)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Start: {formatDateDDMMYYYY(project.project_start_date)} · Finish:{' '}
                  {formatDateDDMMYYYY(project.quotation_finish_work_date)}
                </p>
              </CardContent>
            </Card>

            <Card size="sm">
              <CardContent className="space-y-1">
                <div className="text-xs font-medium text-muted-foreground">
                  Sales &amp; Prepared
                </div>
                <p className="font-semibold text-foreground">
                  {project.sales_name || project.prepared_name || '—'}
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                  {project.sales_mobile || project.prepared_mobile ? (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-3" />
                      {project.sales_mobile || project.prepared_mobile}
                    </span>
                  ) : null}
                  {project.sales_email || project.prepared_email ? (
                    <span className="inline-flex items-center gap-1 truncate">
                      <Mail className="size-3 shrink-0" />
                      <span className="truncate">
                        {project.sales_email || project.prepared_email}
                      </span>
                    </span>
                  ) : null}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Product Summary + Scope */}
          <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
            <Card className="lg:col-span-2">
              <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2 text-base font-semibold">
                  <Package className="size-4 text-primary" />
                  Product Summary
                </CardTitle>
                <CardDescription>
                  Grouped product quantities for this project revision
                </CardDescription>
                <CardAction>
                  <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground">
                    {productSummaryRows.length} products · {totalQuantity} qty
                  </span>
                </CardAction>
              </CardHeader>

              <CardContent>
                {summaryQuery.isLoading ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin text-primary" />
                    Loading product summary...
                  </div>
                ) : summaryQuery.isError ? (
                  <div className="flex flex-col items-center gap-2 py-10 text-center">
                    <p className="text-sm text-destructive">
                      Failed to load product summary.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => summaryQuery.refetch()}
                    >
                      Retry
                    </Button>
                  </div>
                ) : productSummaryRows.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    No products found in this project.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                          <TableHead className="w-20">Sl No</TableHead>
                          <TableHead>Product Name</TableHead>
                          <TableHead className="w-28 text-right">
                            Quantity
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {productSummaryRows.map((row, idx) => (
                          <TableRow key={row.product_name}>
                            <TableCell className="text-xs font-medium tabular-nums text-muted-foreground">
                              {idx + 1}
                            </TableCell>
                            <TableCell className="font-medium text-foreground">
                              {row.product_name}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums text-foreground">
                              {row.quantity}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Scope Card */}
            <Card>
              <CardHeader className="border-b">
                <CardTitle className="text-base font-semibold">
                  Project Scope
                </CardTitle>
                <CardDescription>
                  Services and categories included
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-5">
                <div className="space-y-2">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Services ({services.length})
                  </p>
                  {services.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {services.map((service) => (
                        <span
                          key={service}
                          className="rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium text-foreground"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">—</p>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-4">
                  <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    Categories ({categories.length})
                  </p>
                  {categories.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {categories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">—</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
