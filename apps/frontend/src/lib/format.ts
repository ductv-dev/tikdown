import type { VideoFormat } from './types.ts'

export function formatDuration(seconds: number | null): string | null {
  if (seconds == null || !Number.isFinite(seconds)) return null
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

const sizeFormatter = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function formatBytes(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null
  if (bytes < 1024 * 1024) return `${sizeFormatter.format(bytes / 1024)} KB`
  return `${sizeFormatter.format(bytes / 1024 / 1024)} MB`
}

export function qualityLabel(f: VideoFormat): string {
  return f.quality ? `${f.quality}p` : f.height ? `${f.height}p` : 'Gốc'
}

export function codecLabel(codec: string): string {
  if (codec === 'h264') return 'H.264'
  if (codec === 'h265') return 'HEVC'
  return codec.toUpperCase()
}
