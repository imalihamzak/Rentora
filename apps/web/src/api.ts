import { createContext, useContext } from 'react'

type Snapshot = any
export interface AppState {
  s: Snapshot
  act: (action: string, payload?: any, redirect?: string) => Promise<any>
  upload: (file: File, progress?: (percent: number) => void) => Promise<string>
  refresh: () => Promise<any>
  toast: (message: string, error?: boolean) => void
}
export const AppContext = createContext<AppState | null>(null)
export function useApp(): AppState {
  const value = useContext(AppContext)
  if (!value) throw new Error('Application state is unavailable')
  return value
}
const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (cents: number) => formatter.format(cents / 100)
export const localDate = (value: string, full = false) =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(full ? { weekday: 'short', timeZoneName: 'short' } : {}),
  }).format(new Date(value))

export function apiError(data: any, status: number) {
  const message =
    data?.error?.message ?? data?.message ?? (typeof data?.error === 'string' ? data.error : null)
  return Object.assign(new Error(message || `Couldn’t complete that request (${status}). Please retry.`), {
    status,
    code: data?.code ?? data?.error?.code,
    details: data?.details,
  })
}
function requestId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
}
export async function api(path: string, payload?: any, signal?: AbortSignal): Promise<any> {
  const headers: Record<string, string> = { 'X-Requested-With': 'Rentora', Accept: 'application/json' }
  const post = typeof payload !== 'undefined'
  if (post) {
    headers['Content-Type'] = 'application/json'
    headers['Idempotency-Key'] = requestId()
  }
  const response = await fetch('/api/v1' + path, {
    signal,
    headers,
    method: post ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    body: post ? JSON.stringify(payload) : undefined,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw apiError(data, response.status)
  return data
}

export function uploadFile(file: File, progress?: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const data = new FormData()
    data.set('file', file)
    const request = new XMLHttpRequest()
    request.open('POST', '/api/v1/upload')
    request.setRequestHeader('X-Requested-With', 'Rentora')
    request.setRequestHeader('Idempotency-Key', requestId())
    request.responseType = 'json'
    request.timeout = 45000
    request.onerror =
      request.onabort =
      request.ontimeout =
        () => reject(new Error('Upload interrupted. Please try again.'))
    request.upload.onprogress = (e) => {
      if (e.lengthComputable) progress?.(Math.round((100 * e.loaded) / e.total))
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300 && request.response?.url)
        resolve(request.response.url)
      else reject(apiError(request.response, request.status))
    }
    request.send(data)
  })
}
export const destinations: Record<string, string> = {
  owner: '/ops/overview',
  fleet: '/ops/calendar',
  driver: '/ops/deliveries',
  support: '/ops/disputes',
  admin: '/ops/overview',
  renter: '/',
}
export const roleNames: Record<string, string> = {
  owner: 'Vendor owner',
  fleet: 'Fleet manager',
  driver: 'Delivery driver',
  support: 'Support agent',
  admin: 'Platform admin',
  renter: 'Renter',
}
export const destination = (user: any) =>
  user?.role === 'owner' && !user.vendorId ? '/onboard' : destinations[user?.role] || '/'
export const bookingPath = (user: any, id: string) =>
  `${user.role === 'renter' ? '' : '/ops'}/bookings/${encodeURIComponent(id)}`
export function safeLocalPath(path: string | null | undefined, fallback = '/') {
  if (!path || !/^\/(?!\/)/.test(path) || path.includes('\\')) return fallback
  try {
    const parsed = new URL(path, window.location.origin)
    return parsed.origin === window.location.origin ? parsed.pathname + parsed.search + parsed.hash : fallback
  } catch {
    return fallback
  }
}
