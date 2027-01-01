import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Package,
  Pencil,
  Plus,
  Search,
} from 'lucide-react'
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
import type {
  PaginatedProductsResponse,
  ProductRecord,
} from '@/types/product'

interface ProductListTableProps {
  data?: PaginatedProductsResponse
  isLoading: boolean
  isFetching: boolean
  isError: boolean
  onRetry: () => void
  search: string
  onSearchChange: (value: string) => void
  onPageChange: (page: number) => void
  onEditRate: (product: ProductRecord) => void
}

function formatPurchaseRate(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return '—'
  }
  const amount = Number(value)
  if (!Number.isFinite(amount)) return String(value)
  return `₹${amount.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatWarranty(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return '—'
  }
  return String(value)
}

function ProductStatusBadge({ status }: { status?: string | null }) {
  const label = status?.trim() || 'Active'
  const isActive = label.toLowerCase() === 'active'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        isActive
          ? 'bg-status-approved-bg text-status-approved'
          : 'bg-status-canceled-bg text-status-canceled',
      )}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          isActive ? 'bg-status-approved' : 'bg-status-canceled',
        )}
      />
      {label}
    </span>
  )
}

function getProductImageUrl(
  product: ProductRecord,
  imageBaseUrl: string | null,
): string | null {
  const image = String(product.product_image ?? '').trim()
  if (!image || !imageBaseUrl) return null
  return imageBaseUrl.endsWith('/')
    ? `${imageBaseUrl}${image}`
    : `${imageBaseUrl}/${image}`
}

export function ProductListTable({
  data,
  isLoading,
  isFetching,
  isError,
  onRetry,
  search,
  onSearchChange,
  onPageChange,
  onEditRate,
}: ProductListTableProps) {
  const items = data?.items ?? []
  const currentPage = data?.currentPage ?? 1
  const lastPage = data?.lastPage ?? 1
  const total = data?.total ?? items.length
  const from = data?.from ?? (items.length > 0 ? 1 : 0)
  const to = data?.to ?? items.length

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search product, category, brand or service..."
          className="rounded-full pl-9"
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          Loading products...
        </div>
      ) : isError ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <p className="text-sm font-medium text-destructive">
            Failed to load products.
          </p>
          <Button variant="outline" size="sm" onClick={onRetry}>
            Try Again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
            <Package className="size-6" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              No products found
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {search.trim()
                ? 'Try adjusting your search query.'
                : 'Products will appear here once available.'}
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-2xl border border-border/50">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Product</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Brand</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead className="text-right">Warranty</TableHead>
                  <TableHead className="text-right">Purchase Rate</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((product, idx) => {
                  const imageUrl = getProductImageUrl(
                    product,
                    data?.imageBaseUrl ?? null,
                  )
                  const displayName =
                    product.product_name || `Product #${product.id}`

                  return (
                    <TableRow
                      key={product.id}
                      style={{
                        animationDelay: `${Math.min(idx * 28, 320)}ms`,
                      }}
                      className="row-enter"
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          {imageUrl ? (
                            <img
                              src={imageUrl}
                              alt={displayName}
                              loading="lazy"
                              className="size-10 shrink-0 rounded-lg border border-border/60 bg-muted object-cover"
                            />
                          ) : (
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-muted text-muted-foreground">
                              <Package className="size-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="max-w-[240px] truncate font-medium text-foreground">
                              {displayName}
                            </p>
                            {product.product_module ? (
                              <p className="truncate text-xs text-muted-foreground">
                                {product.product_module}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {product.category_name || '—'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {product.brand_name || '—'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        <span
                          className="block max-w-[200px] truncate"
                          title={product.service_name ?? undefined}
                        >
                          {product.service_name || '—'}
                        </span>
                      </TableCell>
                      <TableCell className="text-right text-sm tabular-nums text-muted-foreground">
                        {formatWarranty(product.product_warranty)}
                      </TableCell>
                      <TableCell className="text-right text-sm font-medium tabular-nums text-foreground">
                        {formatPurchaseRate(product.product_purchase_price)}
                      </TableCell>
                      <TableCell>
                        <ProductStatusBadge
                          status={product.product_status}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onEditRate(product)}
                          className="gap-1.5 whitespace-nowrap"
                          aria-label={`${
                            Number(product.product_purchase_price) > 0
                              ? 'Edit'
                              : 'Add'
                          } rate for ${displayName}`}
                        >
                          {Number(product.product_purchase_price) > 0 ? (
                            <Pencil className="size-3.5" />
                          ) : (
                            <Plus className="size-3.5" />
                          )}
                          {Number(product.product_purchase_price) > 0
                            ? 'Edit Rate'
                            : 'Add Rate'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-3 text-xs text-muted-foreground sm:flex-row">
            <p>
              Showing{' '}
              <span className="font-medium text-foreground">
                {from > 0 ? `${from}–${to}` : '0'}
              </span>{' '}
              of{' '}
              <span className="font-medium text-foreground">{total}</span>{' '}
              products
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
