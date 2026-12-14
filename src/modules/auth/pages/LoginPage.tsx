import { useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { AuthInput } from '../components/AuthInput'
import { AuthShell } from '../components/AuthShell'
import { useAuth } from '../context/AuthContext'
import { useLoginMutation } from '../hooks/useAuth'

export function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const navigate = useNavigate()
  const { isAuthenticated, setSession } = useAuth()
  const loginMutation = useLoginMutation()

  if (isAuthenticated) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (loginMutation.isPending) return

    const trimmedUsername = username.trim()
    if (!trimmedUsername || !password) {
      toast.error('Please enter both username and password.')
      return
    }

    try {
      const res = await loginMutation.mutateAsync({
        username: trimmedUsername,
        password,
      })
      const token = res?.UserInfo?.token

      if (!isApiSuccess(res) || !token) {
        toast.error(getApiMessage(res, 'Invalid username or password.'))
        return
      }

      setSession(token, res.UserInfo?.user ?? { username: trimmedUsername })
      toast.success(getApiMessage(res, 'Welcome back to Mac PO CRM!'))
      navigate('/', { replace: true })
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(error, 'Unable to sign in. Please try again.'),
      )
    }
  }

  return (
    <AuthShell
      eyebrow="Mac PO CRM"
      title="Sign in"
      subtitle="Welcome back — sign in to manage vendors, purchase orders, delivery challans and stock."
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <AuthInput
          id="username"
          label="Username"
          icon={UserRound}
          type="text"
          placeholder="Enter your username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
          spellCheck={false}
          autoFocus
        />

        <AuthInput
          id="password"
          label="Password"
          icon={LockKeyhole}
          type={showPassword ? 'text' : 'password'}
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          action={
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-primary transition hover:underline"
            >
              Forgot password?
            </Link>
          }
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </button>
          }
        />

        <Button
          type="submit"
          disabled={loginMutation.isPending}
          className="bg-brand-gradient mt-1 h-12 w-full gap-2 rounded-2xl text-[15px] text-white shadow-md shadow-primary/25 hover:opacity-95"
        >
          {loginMutation.isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign In
              <ArrowRight className="size-4" />
            </>
          )}
        </Button>
      </form>

      <div className="mt-7 flex items-center gap-3">
        <div className="h-px flex-1 bg-border" />
        <span className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground/60 uppercase">
          New to Mac PO?
        </span>
        <div className="h-px flex-1 bg-border" />
      </div>

      <p className="mt-5 flex items-start gap-2.5 rounded-2xl border border-border bg-muted/50 px-4 py-3 text-left text-xs leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
        New here? Ask your administrator to set up your workspace access,
        then sign in with the username and password provided to you.
      </p>
    </AuthShell>
  )
}
