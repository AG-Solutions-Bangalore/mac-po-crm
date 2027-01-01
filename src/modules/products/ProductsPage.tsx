import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { ProductRecord } from '@/types/product'
import { ProductListTable } from './components/ProductListTable'
import { ProductRateDialog } from './components/ProductRateDialog'
import { useProductsQuery } from './hooks/useProducts'

export function ProductsPage() {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [rateProduct, setRateProduct] = useState<ProductRecord | null>(null)
  const [rateOpen, setRateOpen] = useState(false)
  const debouncedSearch = useDebouncedValue(search, 280)

  const productsQuery = useProductsQuery({
    page,
    search: debouncedSearch,
  })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        subtitle="Product catalog with purchase rates."
        actions={
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => productsQuery.refetch()}
            disabled={productsQuery.isFetching}
            aria-label="Refresh products"
            title="Refresh products"
            className="size-10 rounded-full bg-card"
          >
            <RefreshCw
              className={`size-4 ${productsQuery.isFetching ? 'animate-spin' : ''}`}
            />
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <ProductListTable
            data={productsQuery.data}
            isLoading={productsQuery.isLoading}
            isFetching={productsQuery.isFetching}
            isError={productsQuery.isError}
            onRetry={() => productsQuery.refetch()}
            search={search}
            onSearchChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            onPageChange={setPage}
            onEditRate={(product) => {
              setRateProduct(product)
              setRateOpen(true)
            }}
          />
        </CardContent>
      </Card>

      <ProductRateDialog
        key={`${rateProduct?.id ?? 'none'}-${rateOpen ? 'open' : 'closed'}`}
        open={rateOpen}
        onOpenChange={setRateOpen}
        product={rateProduct}
      />
    </div>
  )
}
