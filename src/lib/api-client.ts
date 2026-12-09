import axios from 'axios'
import { BASE_URL } from '@/config/base-url'

export const AUTH_STORAGE_KEY = 'mac_po_auth'

const AUTH_PUBLIC_ENDPOINTS = ['/panel-login', '/panel-send-password']

export function getStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { token?: string }
    return parsed.token ?? null
  } catch {
    return null
  }
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken()
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error),
)

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const requestUrl: string = error?.config?.url || ''
    const isPublicAuth = AUTH_PUBLIC_ENDPOINTS.some((url) =>
      requestUrl.includes(url),
    )

    if (status === 401 && !isPublicAuth) {
      localStorage.removeItem(AUTH_STORAGE_KEY)
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    return Promise.reject(error)
  },
)
