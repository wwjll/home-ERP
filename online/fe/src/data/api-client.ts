import { queryClient } from '../queryClient'
import type { Actor } from './types'
export { prepareFile } from './files.js'

export type ApiError = Error & { status?: number }
export type RequestOptions = { method?: string; data?: unknown; signal?: AbortSignal }
let scope: readonly (string | null)[] = ['anonymous']
export function setIdentity(actor?: Actor) {
  queryClient.clear()
  scope = actor ? [actor.operator?.id ?? actor.id, actor.operator ? actor.id : null] : ['anonymous']
}

async function request<T>(path: string, { method = 'GET', data, signal }: RequestOptions): Promise<T> {
  const form = data instanceof FormData
  const response = await fetch('/api' + path, {
    method, signal, credentials: 'same-origin',
    body: form ? data : data === undefined ? undefined : JSON.stringify(data),
    headers: form || data === undefined ? undefined : { 'Content-Type': 'application/json' },
  }).catch(error => {
    if (signal?.aborted) throw error
    throw new Error('Could not reach Home-ERP. Check your connection and try again.')
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw Object.assign(new Error(result.error || 'The request failed'), { status: response.status })
  return result as T
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!options.method || options.method === 'GET') {
    return queryClient.fetchQuery({
      queryKey: ['api', ...scope, path], staleTime: 0, retry: false,
      queryFn: ({ signal }) => request<T>(path, { ...options, signal }),
    })
  }
  const result = await request<T>(path, options)
  if (['/auth/login', '/auth/logout', '/auth/act-as', '/auth/code/sign-in'].includes(path)) setIdentity()
  else await queryClient.invalidateQueries({ queryKey: ['api', ...scope], refetchType: 'none' })
  return result
}
export const post = <T>(path: string, data?: unknown) => api<T>(path, { method: 'POST', data })
export const patch = <T>(path: string, data: unknown) => api<T>(path, { method: 'PATCH', data })
export const remove = <T>(path: string) => api<T>(path, { method: 'DELETE' })
