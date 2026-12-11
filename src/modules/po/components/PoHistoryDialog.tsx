import { History, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { getApiErrorMessage } from '@/lib/api-response'
import { formatDateDDMMYYYY } from '@/lib/date-format'
import { usePoHistoryQuery } from '../hooks/usePo'

interface PoHistoryDialogProps {
  poRef: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PoHistoryDialog({
  poRef,
  open,
  onOpenChange,
}: PoHistoryDialogProps) {
  const { data: rows = [], isLoading, isError, error } = usePoHistoryQuery(
    poRef,
    open,
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="size-5 text-primary" />
            PO History
            {poRef ? (
              <span className="text-xs font-normal text-muted-foreground">
                ({poRef})
              </span>
            ) : null}
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin text-primary" />
            Loading history...
          </div>
        ) : isError ? (
          <p className="py-8 text-center text-sm text-destructive">
            {getApiErrorMessage(error, 'Failed to load PO history.')}
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            No history found.
          </p>
        ) : (
          <div className="max-h-[55dvh] overflow-auto rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>History Of</TableHead>
                  <TableHead>User</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((item, index) => (
                  <TableRow key={item.id ?? index}>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {index + 1}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDateDDMMYYYY(item.history_date)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">
                      {item.history_time || '—'}
                    </TableCell>
                    <TableCell>{item.history_of || '—'}</TableCell>
                    <TableCell className="font-medium text-foreground">
                      {item.user_name || '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
