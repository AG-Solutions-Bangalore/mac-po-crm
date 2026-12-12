import { useState, type FormEvent } from 'react'
import {
  ArrowLeft,
  Loader2,
  Mail,
  MailCheck,
  Send,
  UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { AuthInput } from '../components/AuthInput'
import { AuthShell } from '../components/AuthShell'
import { useForgotPasswordMutation } from '../hooks/useAuth'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function ForgotPasswordPage() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [sentEmail, setSentEmail] = useState<string | null>(null)
  const forgotMutation = useForgotPasswordMutation()

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (forgotMutation.isPending) return

    const trimmedUsername = username.trim()
    const trimmedEmail = email.trim()

    if (!trimmedUsername || !trimmedEmail) {
      toast.error('Please enter both username and email address.')
      return
    }
    if (!EMAIL_REGEX.test(trimmedEmail)) {
      toast.error('Please enter a valid email address.')
      return
    }

    try {
      const res = await forgotMutation.mutateAsync({
        username: trimmedUsername,
        email: trimmedEmail,
      })

      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to send reset link.'))
        return
      }

      toast.success(
        getApiMessage(res, 'Password sent to your email successfully.'),
      )
      setSentEmail(trimmedEmail)
      setUsername('')
      setEmail('')
    } catch (error: unknown) {
      toast.error(
        getApiErrorMessage(error, 'Something went wrong. Please try again.'),
      )
    }
  }

  if (sentEmail) {
    return (
      <AuthShell
        eyebrow="Password recovery"
        title="Check your inbox"
        subtitle={
          <>
            We sent your password to{' '}
            <span className="font-medium break-words text-foreground">
              {sentEmail}
            </span>
            .
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-status-approved/25 bg-status-approved-card p-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-status-approved-bg text-status-approved">
              <MailCheck className="size-5" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Password sent successfully
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                It may take a couple of minutes to arrive. Check your spam or
                promotions folder if you don&apos;t see it.
              </p>
            </div>
          </div>

          <Link
            to="/login"
            className={cn(
              buttonVariants(),
              'bg-brand-gradient h-12 w-full gap-2 rounded-2xl text-[15px] text-white shadow-md shadow-primary/25 hover:opacity-95',
            )}
          >
            <ArrowLeft className="size-4" />
            Back to Sign In
          </Link>

          <Button
            type="button"
            variant="ghost"
            onClick={() => setSentEmail(null)}
            className="h-10 w-full rounded-xl"
          >
            Use a different account
          </Button>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      eyebrow="Password recovery"
      title="Forgot your password?"
      subtitle="Enter your username and the email registered on your account. We'll send your password to your inbox."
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
          id="email"
          label="Email address"
          icon={Mail}
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
        />

        <Button
          type="submit"
          disabled={forgotMutation.isPending}
          className="bg-brand-gradient mt-1 h-12 w-full gap-2 rounded-2xl text-[15px] text-white shadow-md shadow-primary/25 hover:opacity-95"
        >
          {forgotMutation.isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="size-4" />
              Send Password
            </>
          )}
        </Button>

        <div className="pt-1 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground hover:underline"
          >
            <ArrowLeft className="size-4" />
            Back to Sign In
          </Link>
        </div>
      </form>
    </AuthShell>
  )
}
