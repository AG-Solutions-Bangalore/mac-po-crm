import { apiClient } from '@/lib/api-client'

export interface AuthUser {
  id?: number | string
  name?: string
  username?: string
  email?: string
  user_type?: string | number
  [key: string]: unknown
}

export interface LoginResponse {
  code?: number
  message?: string
  UserInfo?: {
    token?: string
    user?: AuthUser
  }
}

export interface GenericApiResponse {
  code?: number
  status?: boolean
  success?: boolean
  message?: string
}

export const authApi = {
  login: async (username: string, password: string): Promise<LoginResponse> => {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('password', password)
    const response = await apiClient.post<LoginResponse>('/panel-login', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return response.data
  },

  forgotPassword: async (
    username: string,
    email: string,
  ): Promise<GenericApiResponse> => {
    const formData = new FormData()
    formData.append('username', username)
    formData.append('email', email)
    const response = await apiClient.post<GenericApiResponse>(
      '/panel-send-password',
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    )
    return response.data
  },

  changePassword: async (
    username: string,
    oldPassword: string,
    newPassword: string,
  ): Promise<GenericApiResponse> => {
    const response = await apiClient.post<GenericApiResponse>(
      '/panel-change-password',
      {
        username,
        old_password: oldPassword,
        new_password: newPassword,
      },
    )
    return response.data
  },
}
