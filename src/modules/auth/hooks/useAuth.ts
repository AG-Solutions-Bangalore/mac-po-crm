import { useMutation } from '@tanstack/react-query'
import { authApi } from '../api/authApi'

export function useLoginMutation() {
  return useMutation({
    mutationFn: ({ username, password }: { username: string; password: string }) =>
      authApi.login(username, password),
  })
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: ({ username, email }: { username: string; email: string }) =>
      authApi.forgotPassword(username, email),
  })
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: ({
      username,
      oldPassword,
      newPassword,
    }: {
      username: string
      oldPassword: string
      newPassword: string
    }) => authApi.changePassword(username, oldPassword, newPassword),
  })
}
