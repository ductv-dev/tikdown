export interface AppConfig {
  port: number;
  /** false = tắt CORS (dùng chung domain qua proxy), true = cho phép mọi origin, mảng = danh sách cụ thể */
  corsOrigin: boolean | string[];
  /** Giá trị cho Express `trust proxy` – cần đúng để rate limit lấy được IP thật sau reverse proxy */
  trustProxy: boolean | number | string;
  ytdlpPath: string;
  ytdlpCookiesFile?: string;
  ytdlpProxy?: string;
  resolveTimeoutMs: number;
  /** Thời gian tối đa chờ byte đầu tiên khi tải */
  downloadStartTimeoutMs: number;
  /** Số tiến trình yt-dlp chạy đồng thời tối đa (Render free chỉ có 512MB RAM) */
  maxConcurrent: number;
  cacheTtlMs: number;
}

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function optional(value: string | undefined): string | undefined {
  const v = value?.trim();
  return v ? v : undefined;
}

function parseCors(value: string | undefined): AppConfig['corsOrigin'] {
  const v = value?.trim();
  if (!v) return false;
  if (v === '*') return true;
  return v
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function parseTrustProxy(value: string | undefined): AppConfig['trustProxy'] {
  const v = value?.trim();
  if (!v) return 'loopback';
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^\d+$/.test(v)) return Number(v);
  return v;
}

let cached: AppConfig | undefined;

export function getConfig(): AppConfig {
  cached ??= Object.freeze({
    port: int(process.env.PORT, 3000),
    corsOrigin: parseCors(process.env.CORS_ORIGIN),
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    ytdlpPath: optional(process.env.YTDLP_PATH) ?? 'yt-dlp',
    ytdlpCookiesFile: optional(process.env.YTDLP_COOKIES_FILE),
    ytdlpProxy: optional(process.env.YTDLP_PROXY),
    resolveTimeoutMs: int(process.env.YTDLP_RESOLVE_TIMEOUT_MS, 30_000),
    downloadStartTimeoutMs: int(process.env.YTDLP_DOWNLOAD_START_TIMEOUT_MS, 30_000),
    maxConcurrent: int(process.env.YTDLP_MAX_CONCURRENT, 3),
    cacheTtlMs: 10 * 60 * 1000,
  });
  return cached;
}
