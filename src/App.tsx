import { lazy, Suspense } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppLayout } from '@/components/layout/AppLayout'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider, useTheme } from '@/lib/theme'
import { AuthProvider, ProtectedRoute } from '@/modules/auth'

const LoginPage = lazy(() =>
  import('@/modules/auth/pages/LoginPage').then((m) => ({
    default: m.LoginPage,
  })),
)
const ForgotPasswordPage = lazy(() =>
  import('@/modules/auth/pages/ForgotPasswordPage').then((m) => ({
    default: m.ForgotPasswordPage,
  })),
)
const DashboardPage = lazy(() =>
  import('@/modules/dashboard/DashboardPage').then((m) => ({
    default: m.DashboardPage,
  })),
)
const VendorsPage = lazy(() =>
  import('@/modules/vendors/VendorsPage').then((m) => ({
    default: m.VendorsPage,
  })),
)
const ProductsPage = lazy(() =>
  import('@/modules/products/ProductsPage').then((m) => ({
    default: m.ProductsPage,
  })),
)
const ProjectsPage = lazy(() =>
  import('@/modules/projects/ProjectsPage').then((m) => ({
    default: m.ProjectsPage,
  })),
)
const ProjectSummaryPage = lazy(() =>
  import('@/modules/projects/ProjectSummaryPage').then((m) => ({
    default: m.ProjectSummaryPage,
  })),
)
const PoListPage = lazy(() =>
  import('@/modules/po/PoListPage').then((m) => ({
    default: m.PoListPage,
  })),
)
const PoDetailPage = lazy(() =>
  import('@/modules/po/PoDetailPage').then((m) => ({
    default: m.PoDetailPage,
  })),
)
const PoFormPage = lazy(() =>
  import('@/modules/po/PoFormPage').then((m) => ({
    default: m.PoFormPage,
  })),
)
const PoPurchaseSlipPage = lazy(() =>
  import('@/modules/po/PoPurchaseSlipPage').then((m) => ({
    default: m.PoPurchaseSlipPage,
  })),
)
const PaymentPendingPage = lazy(() =>
  import('@/modules/po/PaymentPendingPage').then((m) => ({
    default: m.PaymentPendingPage,
  })),
)
const DcListPage = lazy(() =>
  import('@/modules/dc/DcListPage').then((m) => ({
    default: m.DcListPage,
  })),
)
const DcDetailPage = lazy(() =>
  import('@/modules/dc/DcDetailPage').then((m) => ({
    default: m.DcDetailPage,
  })),
)
const DcFormPage = lazy(() =>
  import('@/modules/dc/DcFormPage').then((m) => ({
    default: m.DcFormPage,
  })),
)
const DcChallanPage = lazy(() =>
  import('@/modules/dc/DcChallanPage').then((m) => ({
    default: m.DcChallanPage,
  })),
)
const ReportsPage = lazy(() =>
  import('@/modules/reports/ReportsPage').then((m) => ({
    default: m.ReportsPage,
  })),
)

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 1000 * 60,
      gcTime: 1000 * 60 * 10,
    },
  },
})

function RouteFallback() {
  return (
    <div className="flex min-h-[45dvh] items-center justify-center gap-2.5 text-sm text-muted-foreground">
      <Loader2 className="size-5 animate-spin text-primary" />
      <span>Loading...</span>
    </div>
  )
}

function ThemedToaster() {
  const { theme } = useTheme()
  return (
    <Toaster
      richColors
      closeButton
      position="top-right"
      theme={theme}
      duration={4500}
      gap={12}
      offset={20}
      visibleToasts={4}
      toastOptions={{
        classNames: {
          toast: 'font-sans !rounded-2xl',
          title: 'font-semibold',
          description: 'text-sm',
        },
      }}
    />
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <TooltipProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Public Auth Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    path="/forgot-password"
                    element={<ForgotPasswordPage />}
                  />

                  {/* Protected CRM Routes */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route
                        index
                        element={<Navigate to="/dashboard" replace />}
                      />
                      <Route path="dashboard" element={<DashboardPage />} />
                      <Route path="vendors" element={<VendorsPage />} />
                      <Route path="products" element={<ProductsPage />} />
                      <Route path="projects" element={<ProjectsPage />} />
                      <Route
                        path="projects/:id"
                        element={<ProjectSummaryPage />}
                      />
                      <Route path="po" element={<PoListPage />} />
                      <Route path="po/create" element={<PoFormPage />} />
                      <Route path="po/:id" element={<PoDetailPage />} />
                      <Route path="po/:id/edit" element={<PoFormPage />} />
                      <Route
                        path="po/:id/slip"
                        element={<PoPurchaseSlipPage />}
                      />
                      <Route
                        path="payment-pending"
                        element={<PaymentPendingPage />}
                      />
                      <Route path="dc" element={<DcListPage />} />
                      <Route path="dc/create" element={<DcFormPage />} />
                      <Route path="dc/:id" element={<DcDetailPage />} />
                      <Route path="dc/:id/edit" element={<DcFormPage />} />
                      <Route path="dc/:id/slip" element={<DcChallanPage />} />
                      <Route
                        path="reports"
                        element={<Navigate to="/reports/po" replace />}
                      />
                      <Route path="reports/po" element={<ReportsPage />} />
                      <Route path="reports/dc" element={<ReportsPage />} />
                      <Route path="reports/stock" element={<ReportsPage />} />
                      <Route
                        path="reports/stock-details"
                        element={<ReportsPage />}
                      />
                    </Route>
                  </Route>

                  <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                  />
                </Routes>
              </Suspense>
            </BrowserRouter>
            <ThemedToaster />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
