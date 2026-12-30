import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  BarChart3,
  Building2,
  ChevronDown,
  ClipboardList,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Search,
  Truck,
  Warehouse,
  X,
} from 'lucide-react'
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ThemeToggle } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { ChangePasswordDialog, useAuth } from '@/modules/auth'

const NAV_ITEMS = [
  {
    label: 'Overview',
    to: '/dashboard',
    icon: LayoutDashboard,
    prefetch: () => import('@/modules/dashboard/DashboardPage'),
  },
  {
    label: 'Vendors',
    to: '/vendors',
    icon: Building2,
    prefetch: () => import('@/modules/vendors/VendorsPage'),
  },
  {
    label: 'Products',
    to: '/products',
    icon: Package,
    prefetch: () => import('@/modules/products/ProductsPage'),
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderKanban,
    prefetch: () => import('@/modules/projects/ProjectsPage'),
  },
  {
    label: 'Purchase Orders',
    to: '/po',
    icon: ClipboardList,
    prefetch: () => import('@/modules/po/PoListPage'),
  },
  {
    label: 'DC',
    to: '/dc',
    icon: Truck,
    prefetch: () => import('@/modules/dc/DcListPage'),
  },
]

const REPORT_ITEMS = [
  {
    label: 'PO',
    title: 'PO Report',
    to: '/reports/po',
    icon: ClipboardList,
  },
  { label: 'DC', title: 'DC Report', to: '/reports/dc', icon: Truck },
  { label: 'Stock', title: 'Stock Report', to: '/reports/stock', icon: Package },
  {
    label: 'Stock Details',
    title: 'Stock Details',
    to: '/reports/stock-details',
    icon: Warehouse,
  },
] as const

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [changePwdOpen, setChangePwdOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [reportsOpen, setReportsOpen] = useState(false)
  const reportsActive = location.pathname.startsWith('/reports')
  const [globalSearch, setGlobalSearch] = useState(
    () => searchParams.get('q') ?? '',
  )
  const searchRef = useRef<HTMLInputElement>(null)

  const displayName = user?.name || user?.username || 'Admin'
  const initials =
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'A'

  useEffect(() => {
    if (location.pathname === '/vendors') {
      setGlobalSearch(searchParams.get('q') ?? '')
    }
  }, [location.pathname, searchParams])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    const q = globalSearch.trim()
    navigate(q ? `/vendors?q=${encodeURIComponent(q)}` : '/vendors')
  }

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {/* Top Floating Header Bar */}
      <header className="z-30 shrink-0 px-3 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        <div className="mx-auto flex w-full max-w-[1840px] items-center justify-between gap-3">
          {/* Left: Brand Pill */}
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              className="size-10 shrink-0 rounded-full bg-card lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </Button>

            <NavLink
              to="/dashboard"
              className="apple-glass flex items-center gap-2.5 rounded-full py-1.5 pr-4 pl-2 transition-all hover:scale-[1.01]"
            >
              <img
                src="/logo.png"
                alt="Mac PO CRM Logo"
                className="size-8 shrink-0 rounded-full bg-muted object-contain p-0.5"
              />
              <div className="flex items-baseline gap-1.5 leading-none max-[400px]:hidden">
                <span className="text-sm font-bold tracking-tight text-foreground">
                  Mac PO
                </span>
                <span className="rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-primary uppercase">
                  CRM
                </span>
              </div>
            </NavLink>
          </div>

          {/* Right: Search, Theme Toggle & Profile Pill */}
          <div className="flex shrink-0 items-center gap-2">
            <form
              onSubmit={handleSearchSubmit}
              className="relative hidden md:block md:w-56 xl:w-64"
            >
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchRef}
                type="search"
                value={globalSearch}
                onChange={(e) => {
                  const val = e.target.value
                  setGlobalSearch(val)
                  if (!val.trim() && location.pathname === '/vendors') {
                    navigate('/vendors', { replace: true })
                  }
                }}
                placeholder="Search vendors..."
                className="apple-glass h-10 rounded-full pr-14 pl-9 text-sm"
              />
              <kbd className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 rounded-full border border-border bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
                Ctrl K
              </kbd>
            </form>

            <ThemeToggle className="apple-glass size-10 rounded-full" />

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    variant="ghost"
                    className="apple-glass flex h-10 items-center gap-2.5 rounded-full py-1 pr-3 pl-1.5 hover:bg-card/90"
                  />
                }
              >
                <div className="bg-brand-gradient flex size-7.5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white shadow-xs">
                  {initials}
                </div>
                <div className="hidden text-left leading-tight sm:block">
                  <p className="text-xs font-semibold text-foreground">
                    {displayName}
                  </p>
                  <p className="max-w-[120px] truncate text-[11px] text-muted-foreground">
                    {user?.email || 'Admin'}
                  </p>
                </div>
                <ChevronDown className="size-3.5 text-muted-foreground max-[400px]:hidden" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 rounded-2xl">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => setChangePwdOpen(true)}>
                    <KeyRound className="mr-2 size-4" />
                    Change Password
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="text-destructive"
                >
                  <LogOut className="mr-2 size-4" />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="animate-in fade-in fixed inset-0 bg-black/40 backdrop-blur-xs duration-200"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="animate-in slide-in-from-left relative z-10 flex h-full w-64 flex-col justify-between border-r border-border bg-card p-4 shadow-xl duration-200">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/logo.png"
                    alt="Mac PO CRM Logo"
                    className="size-9 rounded-xl bg-muted object-contain p-0.5"
                  />
                  <div>
                    <p className="text-sm font-bold text-foreground">Mac PO</p>
                    <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                      CRM Workspace
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  aria-label="Close navigation"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSearchSubmit} className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={globalSearch}
                  onChange={(e) => setGlobalSearch(e.target.value)}
                  placeholder="Search vendors..."
                  className="h-9 rounded-full pl-9 text-sm"
                />
              </form>

              <nav className="space-y-1" aria-label="Mobile navigation">
                {NAV_ITEMS.map(({ label, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-brand-gradient text-white shadow-sm'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}

                <p className="flex items-center gap-3 px-3.5 pt-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground/70 uppercase">
                  <BarChart3 className="size-4" />
                  Reports
                </p>
                {REPORT_ITEMS.map(({ label, title, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={title}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl py-2.5 pr-3.5 pl-10 text-sm font-medium transition-all',
                        isActive
                          ? 'bg-brand-gradient text-white shadow-sm'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </nav>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleLogout}
              className="w-full justify-start gap-2 rounded-xl text-destructive hover:text-destructive"
            >
              <LogOut className="size-4" />
              Sign out
            </Button>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area with Floating Left Icon Rail */}
      <div className="mx-auto flex w-full max-w-[1840px] min-h-0 flex-1 gap-4 px-3 py-4 sm:gap-5 sm:px-6 sm:py-5 lg:px-8">
        {/* Slim Floating Left Icon Rail (Desktop) */}
        <aside
          className="hidden shrink-0 flex-col items-center justify-between lg:flex"
          aria-label="Quick icon rail"
        >
          <div className="apple-glass flex flex-col items-center gap-2 rounded-full p-2">
            {NAV_ITEMS.map(({ label, to, icon: Icon, prefetch }) => (
              <Tooltip key={to}>
                <TooltipTrigger
                  render={
                    <NavLink
                      to={to}
                      aria-label={label}
                      onMouseEnter={() => {
                        void prefetch()
                      }}
                      onFocus={() => {
                        void prefetch()
                      }}
                      className={({ isActive }) =>
                        cn(
                          'flex size-10 items-center justify-center rounded-full transition-all duration-200',
                          isActive
                            ? 'bg-brand-gradient text-white shadow-md shadow-primary/30 ring-1 ring-white/40'
                            : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
                        )
                      }
                    >
                      <Icon className="size-[18px]" />
                    </NavLink>
                  }
                />
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ))}

            <Popover open={reportsOpen} onOpenChange={setReportsOpen}>
              <PopoverTrigger
                render={
                  <button
                    type="button"
                    aria-label="Reports"
                    onMouseEnter={() => {
                      void import('@/modules/reports/ReportsPage')
                    }}
                    onFocus={() => {
                      void import('@/modules/reports/ReportsPage')
                    }}
                    className={cn(
                      'flex size-10 items-center justify-center rounded-full transition-all duration-200',
                      reportsActive || reportsOpen
                        ? 'bg-brand-gradient text-white shadow-md shadow-primary/30 ring-1 ring-white/40'
                        : 'text-muted-foreground hover:bg-foreground/5 hover:text-foreground',
                    )}
                  >
                    <BarChart3 className="size-[18px]" />
                  </button>
                }
              />
              <PopoverContent
                side="right"
                align="start"
                sideOffset={12}
                className="w-56 gap-1 rounded-2xl p-2"
              >
                <p className="px-2.5 pt-1.5 pb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Reports
                </p>
                {REPORT_ITEMS.map(({ label, title, to, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    title={title}
                    onClick={() => setReportsOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-soft text-primary'
                          : 'text-foreground hover:bg-muted',
                      )
                    }
                  >
                    <Icon className="size-4 shrink-0 text-primary" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </PopoverContent>
            </Popover>

            <div className="my-0.5 h-px w-6 bg-border/70" />

            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => navigate('/po/create')}
                    aria-label="Create Purchase Order"
                    className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-primary ring-1 ring-primary/15 transition-all duration-200 hover:scale-105 hover:bg-primary hover:text-primary-foreground"
                  >
                    <Plus className="size-[18px]" />
                  </button>
                }
              />
              <TooltipContent side="right">Create Purchase Order</TooltipContent>
            </Tooltip>
          </div>

          <div className="apple-glass flex flex-col items-center gap-2 rounded-full p-2">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Sign out"
                    className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-all duration-200 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <LogOut className="size-[18px]" />
                  </button>
                }
              />
              <TooltipContent side="right">Sign out</TooltipContent>
            </Tooltip>
          </div>
        </aside>

        {/* Scrollable Workspace Canvas */}
        <main className="no-scrollbar min-w-0 flex-1 overflow-y-auto pb-6">
          <div
            key={location.pathname}
            className={cn(
              'page-enter',
              location.pathname.startsWith('/reports') && 'h-full',
            )}
          >
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordDialog
        open={changePwdOpen}
        onOpenChange={setChangePwdOpen}
      />
    </div>
  )
}
