/** Một phần output `yt-dlp -J` – chỉ các trường dùng tới. */
export interface YtdlpFormat {
  format_id: string;
  format_note?: string | null;
  ext?: string | null;
  protocol?: string | null;
  vcodec?: string | null;
  acodec?: string | null;
  width?: number | null;
  height?: number | null;
  filesize?: number | null;
  filesize_approx?: number | null;
  tbr?: number | null;
  url?: string;
}

export interface YtdlpThumbnail {
  url: string;
  width?: number;
  height?: number;
  preference?: number;
}

export interface YtdlpInfo {
  _type?: string;
  id: string;
  title?: string | null;
  webpage_url?: string | null;
  description?: string | null;
  uploader?: string | null;
  uploader_id?: string | null;
  channel?: string | null;
  creator?: string | null;
  thumbnail?: string | null;
  thumbnails?: YtdlpThumbnail[];
  duration?: number | null;
  formats?: YtdlpFormat[];
}

export interface YtdlpExit {
  code: number | null;
  stderr: string;
  /** Không tìm thấy binary yt-dlp */
  notInstalled: boolean;
}

export interface YtdlpStream {
  stdout: NodeJS.ReadableStream;
  /** Dừng tiến trình (idempotent) */
  kill(): void;
  /** Resolve khi tiến trình kết thúc (không bao giờ reject) */
  finished: Promise<YtdlpExit>;
}
