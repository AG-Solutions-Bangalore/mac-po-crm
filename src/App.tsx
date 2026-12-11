import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppLayout } from '@/components/layout/AppLayout'
import { TooltipProvider } from '@/components/ui/tooltip'
import { ThemeProvider, useTheme } from '@/lib/theme'
import {
  AuthProvider,
  ForgotPasswordPage,
  LoginPage,
  ProtectedRoute,
} from '@/modules/auth'
import { VendorsPage } from '@/modules/vendors'
import { ProjectsPage, ProjectSummaryPage } from '@/modules/projects'
import { PoDetailPage, PoFormPage, PoListPage } from '@/modules/po'
import { DashboardPage } from '@/modules/dashboard/DashboardPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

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
              <Routes>
                {/* Public Auth Routes */}
                <Route path="/login" element={<LoginPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                {/* Protected CRM Routes */}
                <Route element={<ProtectedRoute />}>
                  <Route element={<AppLayout />}>
                    <Route index element={<Navigate to="/dashboard" replace />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="vendors" element={<VendorsPage />} />
                    <Route path="projects" element={<ProjectsPage />} />
                    <Route path="projects/:id" element={<ProjectSummaryPage />} />
                    <Route path="po" element={<PoListPage />} />
                    <Route path="po/create" element={<PoFormPage />} />
                    <Route path="po/:id" element={<PoDetailPage />} />
                    <Route path="po/:id/edit" element={<PoFormPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </BrowserRouter>
            <ThemedToaster />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
