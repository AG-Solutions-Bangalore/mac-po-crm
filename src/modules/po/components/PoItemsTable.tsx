import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { buildPurchaseSlipModel, formatSlipAmount, formatSlipPercent } from '@/lib/purchase-slip-pdf'
import type { PoRecord, PoSubRecord } from '@/types/po'
import { useCompanyDetailsQuery } from '../hooks/usePo'

function orderedLine(sub: PoSubRecord) {
  return sub.po_sub_isOrder === true || String(sub.po_sub_isOrder) === '1'
}

export function PoItemsTable({ po }: { po: PoRecord }) {
  const company = useCompanyDetailsQuery()
  const slip = buildPurchaseSlipModel(po, company.data ?? null)
  const lines = (po.subs ?? []).filter(orderedLine)
  const ordered = new Map(lines.map((line, index) => [line, slip.items[index]]))
  const taxes = slip.isInterState
    ? [['IGST', 'igstRate', 'igstAmount', slip.igstTotal]] as const
    : [
        ['CGST', 'cgstRate', 'cgstAmount', slip.cgstTotal],
        ['SGST', 'sgstRate', 'sgstAmount', slip.sgstTotal],
      ] as const

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="w-16">Sl No</TableHead>
              <TableHead>Product Name</TableHead>
              <TableHead className="text-right">
                Summary Qty
              </TableHead>
              <TableHead className="text-center">Ordered</TableHead>
              <TableHead className="text-right">Order Qty</TableHead>
              <TableHead className="text-center">Received</TableHead>
              <TableHead className="text-right">
                Received Qty
              </TableHead>
              <TableHead className="text-right">Purchase Rate</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              {taxes.map(([label]) => (
                <TableHead key={label} className="text-right">{label} (% / Amount)</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {(po.subs ?? []).map((sub, idx) => {
              const isOrdered = orderedLine(sub)
              const isReceived =
                sub.po_sub_isReceived === 1 ||
                sub.po_sub_isReceived === true ||
                String(sub.po_sub_isReceived) === '1'

              const item = ordered.get(sub)
              return (
                <TableRow key={sub.id ?? idx}>
                  <TableCell className="text-xs font-medium tabular-nums text-muted-foreground">
                    {idx + 1}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {sub.product_name ||
                      `Product #${sub.po_sub_product_id}`}
                    {sub.po_sub_remarks && (
                      <p className="max-w-xs text-xs font-normal whitespace-normal text-muted-foreground">
                        {sub.po_sub_remarks}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums text-muted-foreground">
                    {sub.po_sub_qnty ?? '—'}
                  </TableCell>
                  <TableCell className="text-center text-xs font-medium">
                    {isOrdered ? 'Yes' : 'No'}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-foreground">
                    {sub.po_sub_order_qnty ?? 0}
                  </TableCell>
                  <TableCell className="text-center text-xs font-medium">
                    {isReceived ? 'Yes' : 'No'}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-foreground">
                    {sub.po_sub_received_qnty ?? 0}
                  </TableCell>
                  <TableCell className="text-right">
                    {item && sub.po_sub_purchase_rate != null ? formatSlipAmount(item.rate) : '—'}
                  </TableCell>
                  <TableCell className="text-right">{item ? formatSlipAmount(item.amount) : '—'}</TableCell>
                  {taxes.map(([label, rate, amount]) => (
                    <TableCell key={label} className="text-right">
                      {item ? `${formatSlipPercent(item[rate])}% / ${formatSlipAmount(item[amount])}` : '—'}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      {lines.length > 0 && (
        <dl className="ml-auto grid max-w-sm grid-cols-2 gap-y-1 text-sm tabular-nums">
          <dt>Subtotal</dt>
          <dd className="text-right">{formatSlipAmount(slip.subTotal)}</dd>
          {slip.discountRate > 0 ? (
            <>
              <dt>{slip.discountLabel}</dt>
              <dd className="text-right">-{formatSlipAmount(slip.discountAmount)}</dd>
              <dt>Taxable Amount</dt>
              <dd className="text-right">{formatSlipAmount(slip.taxableAmount)}</dd>
            </>
          ) : null}
          {taxes.map(([label, , , total]) => (
            <div key={label} className="contents">
              <dt>{label}</dt>
              <dd className="text-right">{formatSlipAmount(total)}</dd>
            </div>
          ))}
          <dt className="border-t pt-2 font-semibold">Total</dt>
          <dd className="border-t pt-2 text-right font-semibold">₹{formatSlipAmount(slip.grandTotal)}</dd>
        </dl>
      )}
    </div>
  )
}
