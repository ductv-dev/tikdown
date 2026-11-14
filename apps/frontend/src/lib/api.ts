import type { ApiErrorResponse, ResolveResult } from './types.ts'

const API_BASE = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '')

/** Render free có thể mất ~1 phút để "thức dậy" */
const RESOLVE_TIMEOUT_MS = 90_000

export class ApiError extends Error {}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

export function downloadUrl(url: string, formatId: string): string {
  const params = new URLSearchParams({ url, formatId })
  return apiUrl(`/api/download?${params.toString()}`)
}

export async function resolveVideo(url: string, signal?: AbortSignal): Promise<ResolveResult> {
  const timeout = AbortSignal.timeout(RESOLVE_TIMEOUT_MS)
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout

  let res: Response
  try {
    res = await fetch(apiUrl('/api/resolve'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: combined,
    })
  } catch (err) {
    if (signal?.aborted) throw err
    if (timeout.aborted) throw new ApiError('Máy chủ phản hồi quá lâu, vui lòng thử lại.')
    throw new ApiError('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.')
  }

  const data: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    const message = (data as Partial<ApiErrorResponse> | null)?.message
    throw new ApiError(typeof message === 'string' ? message : `Có lỗi xảy ra (mã ${res.status}), vui lòng thử lại.`)
  }
  return data as ResolveResult
}
