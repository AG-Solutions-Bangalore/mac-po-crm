import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Loader2, Lock, User } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  getApiErrorMessage,
  getApiMessage,
  isApiSuccess,
} from '@/lib/api-response'
import { validateNewPassword } from '@/lib/validation'
import { cn } from '@/lib/utils'
import { useAuth } from '../context/AuthContext'
import { useChangePasswordMutation } from '../hooks/useAuth'

interface ChangePasswordDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type PasswordField = 'username' | 'oldPassword' | 'newPassword' | 'confirmPassword'

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs text-destructive">
      {message}
    </p>
  )
}

export function ChangePasswordDialog({
  open,
  onOpenChange,
}: ChangePasswordDialogProps) {
  const { user } = useAuth()
  const [username, setUsername] = useState('')
  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPasswords, setShowPasswords] = useState(false)
  const [touched, setTouched] = useState<Partial<Record<PasswordField, boolean>>>(
    {},
  )
  const [submitted, setSubmitted] = useState(false)

  const changeMutation = useChangePasswordMutation()

  // Sync username from the logged-in user every time the dialog opens.
  // The username field itself is disabled (you can only change your
  // own password), so it just displays the logged-in user.
  useEffect(() => {
    if (open) {
      setUsername(
        user?.username || user?.name || user?.email?.split('@')[0] || '',
      )
      setTouched({})
      setSubmitted(false)
    }
  }, [open, user?.username, user?.name, user?.email])

  const errors = useMemo<Partial<Record<PasswordField, string>>>(() => {
    const result: Partial<Record<PasswordField, string>> = {}
    if (!username.trim()) result.username = 'Username is required.'
    if (!oldPassword) result.oldPassword = 'Current password is required.'
    const passwordError = validateNewPassword(newPassword, {
      username: username.trim(),
      oldPassword,
    })
    if (passwordError) result.newPassword = passwordError
    if (!confirmPassword) {
      result.confirmPassword = 'Please confirm your new password.'
    } else if (confirmPassword !== newPassword) {
      result.confirmPassword = 'Passwords do not match.'
    }
    return result
  }, [username, oldPassword, newPassword, confirmPassword])

  const isValid = Object.keys(errors).length === 0
  const fieldValues: Record<PasswordField, string> = {
    username,
    oldPassword,
    newPassword,
    confirmPassword,
  }
  // Show errors live: after blur, after a submit attempt, or as soon as
  // the user types something invalid (e.g. short / mismatched password).
  const showError = (field: PasswordField) => {
    const error = errors[field]
    if (!error) return undefined
    return touched[field] || submitted || fieldValues[field] ? error : undefined
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setOldPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setTouched({})
      setSubmitted(false)
    }
    onOpenChange(next)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (changeMutation.isPending) return

    setSubmitted(true)
    if (!isValid) {
      const firstInvalid = (
        ['username', 'oldPassword', 'newPassword', 'confirmPassword'] as const
      ).find((field) => errors[field])
      const idByField: Record<PasswordField, string> = {
        username: 'cp-username',
        oldPassword: 'cp-old',
        newPassword: 'cp-new',
        confirmPassword: 'cp-confirm',
      }
      if (firstInvalid) {
        toast.error(errors[firstInvalid])
        document.getElementById(idByField[firstInvalid])?.focus()
      }
      return
    }

    try {
      const res = await changeMutation.mutateAsync({
        username: username.trim(),
        oldPassword,
        newPassword,
      })
      if (!isApiSuccess(res)) {
        toast.error(getApiMessage(res, 'Failed to change password.'))
        return
      }
      toast.success(getApiMessage(res, 'Password changed successfully.'))
      handleOpenChange(false)
    } catch (error: unknown) {
      toast.error(getApiErrorMessage(error, 'Failed to change password.'))
    }
  }

  const markTouched = (field: PasswordField) =>
    setTouched((prev) => ({ ...prev, [field]: true }))

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Change Password</DialogTitle>
          <DialogDescription>
            Update your Mac PO CRM account password.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cp-username">Username</Label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="cp-username"
                value={username}
                placeholder="Enter username"
                autoComplete="username"
                disabled
                aria-invalid={Boolean(showError('username'))}
                aria-describedby={
                  showError('username') ? 'cp-username-error' : undefined
                }
                className={cn('pl-9', showError('username') && 'border-destructive')}
              />
            </div>
            <FieldError id="cp-username-error" message={showError('username')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-old">Current Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="cp-old"
                type={showPasswords ? 'text' : 'password'}
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                onBlur={() => markTouched('oldPassword')}
                placeholder="Enter current password"
                autoComplete="current-password"
                aria-invalid={Boolean(showError('oldPassword'))}
                aria-describedby={
                  showError('oldPassword') ? 'cp-old-error' : undefined
                }
                className={cn(
                  'pr-10 pl-9',
                  showError('oldPassword') && 'border-destructive',
                )}
              />
              <button
                type="button"
                onClick={() => setShowPasswords((p) => !p)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
              >
                {showPasswords ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
            <FieldError id="cp-old-error" message={showError('oldPassword')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-new">New Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="cp-new"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onBlur={() => markTouched('newPassword')}
                placeholder="Enter new password"
                autoComplete="new-password"
                aria-invalid={Boolean(showError('newPassword'))}
                aria-describedby={
                  showError('newPassword')
                    ? 'cp-new-error'
                    : 'cp-new-hint'
                }
                className={cn(
                  'pl-9',
                  showError('newPassword') && 'border-destructive',
                )}
              />
            </div>
            {showError('newPassword') ? (
              <FieldError id="cp-new-error" message={showError('newPassword')} />
            ) : (
              <p id="cp-new-hint" className="text-xs text-muted-foreground">
                At least 8 characters, different from your current password
                and username.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cp-confirm">Confirm New Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="cp-confirm"
                type={showPasswords ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => markTouched('confirmPassword')}
                placeholder="Confirm new password"
                autoComplete="new-password"
                aria-invalid={Boolean(showError('confirmPassword'))}
                aria-describedby={
                  showError('confirmPassword')
                    ? 'cp-confirm-error'
                    : undefined
                }
                className={cn(
                  'pl-9',
                  showError('confirmPassword') && 'border-destructive',
                )}
              />
            </div>
            <FieldError
              id="cp-confirm-error"
              message={showError('confirmPassword')}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={changeMutation.isPending || !isValid}
              className="bg-brand-gradient gap-2 text-white hover:opacity-95"
            >
              {changeMutation.isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Updating...
                </>
              ) : (
                'Update Password'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
