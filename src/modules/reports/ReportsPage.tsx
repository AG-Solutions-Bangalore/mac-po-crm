import { useMemo, useState, type ReactNode } from 'react'
import {
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  Loader2,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/searchable-select'
import { getApiErrorMessage } from '@/lib/api-response'
import { cn } from '@/lib/utils'
import { useFieldTeamQuery } from '@/modules/dc'
import { useActiveVendorsQuery } from '@/modules/po'
import {
  useDownloadDcReportMutation,
  useDownloadPoReportMutation,
} from './hooks/useReports'

function getDownloadErrorMessage(error: unknown, fallback: string): string {
  if (
    error instanceof Error &&
    error.message &&
    !error.message.startsWith('Request failed')
  ) {
    return error.message
  }
  return getApiErrorMessage(error, fallback)
}

function validateDates(fromDate: string, toDate: string): boolean {
  if (!fromDate || !toDate) {
    toast.error('Please select both From Date and To Date.')
    return false
  }
  if (toDate < fromDate) {
    toast.error('To Date cannot be before From Date.')
    return false
  }
  return true
}

function ReportCardShell({
  icon,
  tint,
  title,
  description,
  children,
}: {
  icon: ReactNode
  tint: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Card className="bento-shadow">
      <CardHeader className="border-b">
        <div className="flex items-start gap-3">
          <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-2xl', tint)}>
            {icon}
          </span>
          <div>
            <CardTitle className="text-base font-semibold">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">{children}</CardContent>
    </Card>
  )
}

function DateFields({
  idPrefix,
  fromDate,
  toDate,
  onFromChange,
  onToChange,
}: {
  idPrefix: string
  fromDate: string
  toDate: string
  onFromChange: (value: string) => void
  onToChange: (value: string) => void
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-from-date`}>
          From Date <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-from-date`}
          type="date"
          value={fromDate}
          onChange={(e) => onFromChange(e.target.value)}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-to-date`}>
          To Date <span className="text-destructive">*</span>
        </Label>
        <Input
          id={`${idPrefix}-to-date`}
          type="date"
          value={toDate}
          onChange={(e) => onToChange(e.target.value)}
          required
        />
      </div>
    </div>
  )
}

export function ReportsPage() {
  const [poFromDate, setPoFromDate] = useState('')
  const [poToDate, setPoToDate] = useState('')
  const [poVendorId, setPoVendorId] = useState('all')
  const [dcFromDate, setDcFromDate] = useState('')
  const [dcToDate, setDcToDate] = useState('')
  const [dcSaleId, setDcSaleId] = useState('all')

  const { data: fieldTeam = [], isLoading: fieldTeamLoading } =
    useFieldTeamQuery()
  const { data: vendors = [], isLoading: vendorsLoading } =
    useActiveVendorsQuery()
  const poReportMutation = useDownloadPoReportMutation()
  const dcReportMutation = useDownloadDcReportMutation()

  const vendorOptions = useMemo(
    () => [
      { value: 'all', label: 'All Vendors' },
      ...vendors.map((vendor) => ({
        value: String(vendor.id),
        label: vendor.vendor_state
          ? `${vendor.vendor_name} (${vendor.vendor_state})`
          : vendor.vendor_name,
      })),
    ],
    [vendors],
  )

  const fieldTeamOptions = useMemo(
    () => [
      { value: 'all', label: 'All Field Team' },
      ...fieldTeam.map((member) => ({
        value: String(member.id),
        label: member.mobile ? `${member.name} (${member.mobile})` : member.name,
      })),
    ],
    [fieldTeam],
  )

  const handleDownloadPo = async () => {
    if (!validateDates(poFromDate, poToDate)) return
    try {
      const result = await poReportMutation.mutateAsync({
        from_date: poFromDate,
        to_date: poToDate,
        ...(poVendorId && poVendorId !== 'all'
          ? { vendor_id: poVendorId }
          : {}),
      })
      toast.success(
        `PO report downloaded (${result.fileName}) — ${result.rowCount} record${result.rowCount === 1 ? '' : 's'}.`,
      )
    } catch (error: unknown) {
      toast.error(
        getDownloadErrorMessage(error, 'Failed to download PO report.'),
      )
    }
  }

  const handleDownloadDc = async () => {
    if (!validateDates(dcFromDate, dcToDate)) return
    try {
      const result = await dcReportMutation.mutateAsync({
        from_date: dcFromDate,
        to_date: dcToDate,
        ...(dcSaleId && dcSaleId !== 'all' ? { sale_id: dcSaleId } : {}),
      })
      toast.success(
        `DC report downloaded (${result.fileName}) — ${result.rowCount} record${result.rowCount === 1 ? '' : 's'}.`,
      )
    } catch (error: unknown) {
      toast.error(
        getDownloadErrorMessage(error, 'Failed to download DC report.'),
      )
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        subtitle="Download purchase order and delivery challan reports in Excel."
      />

      <div className="grid gap-5 xl:grid-cols-2">
        <ReportCardShell
          icon={<ClipboardList className="size-5" />}
          tint="bg-brand-soft text-primary"
          title="PO Report"
          description="Purchase orders between the selected dates, downloaded as Excel. Vendor is optional."
        >
          <DateFields
            idPrefix="po-report"
            fromDate={poFromDate}
            toDate={poToDate}
            onFromChange={setPoFromDate}
            onToChange={setPoToDate}
          />
          <div className="space-y-1.5">
            <Label>Vendor</Label>
            <SearchableSelect
              items={vendorOptions}
              value={poVendorId}
              onValueChange={(val) => setPoVendorId(val ?? 'all')}
              placeholder={
                vendorsLoading ? 'Loading vendors...' : 'All Vendors'
              }
              searchPlaceholder="Search vendors..."
              emptyText="No vendors found"
              disabled={vendorsLoading}
            />
          </div>
          <Button
            type="button"
            onClick={() => void handleDownloadPo()}
            disabled={poReportMutation.isPending}
            className="bg-brand-gradient h-10 w-full gap-2 rounded-full text-white shadow-md shadow-primary/20 hover:opacity-95 sm:w-auto sm:px-6"
          >
            {poReportMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )}
            {poReportMutation.isPending ? 'Downloading...' : 'Download Excel'}
          </Button>
        </ReportCardShell>

        <ReportCardShell
          icon={<Truck className="size-5" />}
          tint="bg-status-ongoing-bg text-status-ongoing"
          title="DC Report"
          description="Delivery challans between the selected dates, downloaded as Excel."
        >
          <DateFields
            idPrefix="dc-report"
            fromDate={dcFromDate}
            toDate={dcToDate}
            onFromChange={setDcFromDate}
            onToChange={setDcToDate}
          />
          <div className="space-y-1.5">
            <Label>Field Team</Label>
            <SearchableSelect
              items={fieldTeamOptions}
              value={dcSaleId}
              onValueChange={(val) => setDcSaleId(val ?? 'all')}
              placeholder={
                fieldTeamLoading ? 'Loading field team...' : 'All Field Team'
              }
              searchPlaceholder="Search field team..."
              emptyText="No field team members found"
              disabled={fieldTeamLoading}
            />
          </div>
          <Button
            type="button"
            onClick={() => void handleDownloadDc()}
            disabled={dcReportMutation.isPending}
            className="bg-brand-gradient h-10 w-full gap-2 rounded-full text-white shadow-md shadow-primary/20 hover:opacity-95 sm:w-auto sm:px-6"
          >
            {dcReportMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="size-4" />
            )}
            {dcReportMutation.isPending ? 'Downloading...' : 'Download Excel'}
          </Button>
        </ReportCardShell>
      </div>

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <BarChart3 className="size-3.5" />
        From Date and To Date are required for both reports. PO report can be
        limited to a single vendor, and DC report to a single field team
        member — or left as All.
      </p>
    </div>
  )
}
