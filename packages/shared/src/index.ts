/**
 * Hợp đồng API giữa backend (NestJS) và frontend (React).
 * Chỉ chứa type → backend/frontend import bằng `import type`, không phát sinh code runtime.
 */

export type VideoCodec = 'h264' | 'h265' | (string & {});

export interface VideoFormat {
  formatId: string;
  /** Chiều cao thực (video dọc 540p có height = 1024) */
  height: number | null;
  width: number | null;
  /** Nhãn chất lượng: 540, 720, 1080... */
  quality: number | null;
  codec: VideoCodec;
  filesize: number | null;
  /** Bitrate (kbps) */
  bitrate: number | null;
  /** Lựa chọn mặc định: bản có độ phân giải cao nhất (thường là 1080p HEVC) */
  recommended: boolean;
}

/** Response của `POST /api/resolve` */
export interface ResolveResult {
  id: string;
  title: string;
  /** Username (@handle) – dùng cho tên file */
  author: string;
  /** Tên hiển thị của kênh */
  authorName: string | null;
  thumbnail: string | null;
  /** Giây */
  duration: number | null;
  /** Link video đã chuẩn hoá – frontend dùng link này để tải */
  webpageUrl: string;
  formats: VideoFormat[];
}

/** Body của `POST /api/resolve` */
export interface ResolveRequest {
  url: string;
}

/** Query của `GET /api/download` */
export interface DownloadQuery {
  url: string;
  formatId?: string;
}

/** Response của `GET /api/health` */
export interface HealthResponse {
  status: 'ok' | 'error';
  ytdlp: string | null;
  message?: string;
}

/** Mọi lỗi API đều có dạng này (thông điệp tiếng Việt) */
export interface ApiErrorResponse {
  message: string;
}
