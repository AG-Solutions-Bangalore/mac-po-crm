import { useEffect, useState, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { GrainGradient } from '@paper-design/shaders-react'
import { ThemeToggle } from '@/lib/theme'

interface AuthShellProps {
  eyebrow?: string
  title: string
  subtitle: ReactNode
  children: ReactNode
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return

    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)

    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return reduced
}

function AuthShowcase() {
  const reduceMotion = usePrefersReducedMotion()

  return (
    <aside className="relative isolate overflow-hidden bg-black text-white">
      <GrainGradient
        width={1280}
        height={720}
        colors={['#7300ff', '#eba8ff', '#00bfff', '#2b00ff']}
        colorBack="#000000"
        speed={reduceMotion ? 0 : 1}
        shape="corners"
        softness={0.5}
        intensity={0.5}
        noise={0.25}
        className="absolute inset-0"
        style={{ width: '100%', height: '100%' }}
      />
      {/* Soft darkening so the text stays readable over the gradient */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-black/20"
      />

      <div className="absolute top-4 right-4 z-20 lg:hidden">
        <ThemeToggle className="border-white/20 bg-white/10 text-white backdrop-blur-md hover:bg-white/20 [&_svg]:!text-white" />
      </div>

      <div className="relative z-10 flex flex-col p-5 sm:p-7 lg:h-full lg:min-h-screen lg:p-10 xl:p-12">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Mac PO CRM"
            className="size-11 shrink-0 rounded-2xl bg-white object-contain p-1 shadow-lg shadow-black/25"
          />
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold tracking-tight">
              Mac PO CRM
              <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-white/80 uppercase">
                CRM
              </span>
            </p>
            <p className="text-[10px] font-medium tracking-[0.18em] text-white/60 uppercase">
              Procurement workspace
            </p>
          </div>
        </div>

        <div className="mt-8 max-w-xl lg:mt-24">
          <h2 className="text-2xl leading-[1.15] font-semibold tracking-tight text-white drop-shadow-sm sm:text-3xl lg:text-4xl xl:text-[2.7rem]">
            Every vendor. Every order.
            <span className="block text-white/75">Every unit in stock.</span>
          </h2>
          <p className="mt-3 hidden max-w-md text-sm leading-relaxed text-white/85 sm:block lg:mt-5 lg:text-[15px]">
            Purchase orders, delivery challans and stock balances — managed
            from one focused workspace for your teams.
          </p>
        </div>

        <p className="mt-auto hidden pt-10 text-[11px] font-medium text-white/70 lg:block">
          Secure, role-based access to your procurement data
        </p>
      </div>
    </aside>
  )
}

export function AuthShell({ eyebrow, title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[1.05fr_1fr]">
      <AuthShowcase />

      <main className="relative flex items-center justify-center px-4 py-10 sm:px-8 lg:min-h-screen lg:px-10 xl:px-16">
        <div className="absolute top-4 right-4 z-10 hidden sm:top-6 sm:right-6 lg:block">
          <ThemeToggle />
        </div>

        <div className="auth-rise w-full max-w-[26rem]">
          {eyebrow ? (
            <p className="mb-3 flex items-center gap-2 text-[11px] font-bold tracking-[0.18em] text-primary uppercase">
              <span className="h-px w-6 bg-primary" aria-hidden />
              {eyebrow}
            </p>
          ) : null}
          <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-[2rem]">
            {title}
          </h1>
          <div className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </div>

          <div className="mt-7">{children}</div>

          <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground/70">
            <ShieldCheck className="size-3.5 shrink-0" />
            Secure sign-in · Mac PO CRM
          </p>
        </div>
      </main>
    </div>
  )
}
