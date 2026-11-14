import { HttpStatus, Injectable } from '@nestjs/common';
import type { Response } from 'express';
import { AppException } from '../common/app.exception.js';
import { TtlCache } from '../common/ttl-cache.js';
import { getConfig } from '../config.js';
import { describeYtdlpError } from '../ytdlp/ytdlp-errors.js';
import { YtdlpService } from '../ytdlp/ytdlp.service.js';
import type { YtdlpInfo, YtdlpStream } from '../ytdlp/ytdlp.types.js';
import { contentDisposition } from './filename.js';
import { downloadSelector, selectFormats } from './format-selector.js';
import { parseTiktokUrl, type TiktokTarget } from './tiktok-url.js';
import type { ResolveResult } from './tiktok.types.js';

@Injectable()
export class TiktokService {
  private readonly config = getConfig();
  /** video id → kết quả */
  private readonly cache = new TtlCache<ResolveResult>(this.config.cacheTtlMs);
  /** URL đã chuẩn hoá → video id (để link rút gọn cũng trúng cache) */
  private readonly aliases = new TtlCache<string>(this.config.cacheTtlMs);
  /** Gộp các request trùng URL đang chạy */
  private readonly inflight = new Map<string, Promise<ResolveResult>>();

  constructor(private readonly ytdlp: YtdlpService) {}

  async resolve(input: string): Promise<ResolveResult> {
    const target = parseTiktokUrl(input);
    const hit = this.fromCache(target);
    if (hit) return hit;

    const running = this.inflight.get(target.url);
    if (running) return running;

    const job = this.fetchInfo(target).finally(() => this.inflight.delete(target.url));
    this.inflight.set(target.url, job);
    return job;
  }

  /** Stream video từ stdout của yt-dlp thẳng về response, không ghi ra đĩa. */
  async download(input: string, formatId: string | undefined, res: Response): Promise<void> {
    const target = parseTiktokUrl(input);
    if (formatId && /watermark/i.test(formatId)) {
      throw new AppException(HttpStatus.BAD_REQUEST, 'Chỉ hỗ trợ tải bản không logo.');
    }

    const cached = this.fromCache(target);
    const disposition = contentDisposition(cached?.author ?? target.author, cached?.id ?? target.videoId);

    const release = this.ytdlp.acquire();
    try {
      const stream = await this.ytdlp.openStream(target.url, downloadSelector(formatId));
      await this.pipeToResponse(stream, res, disposition);
    } finally {
      release();
    }
  }

  private fromCache(target: TiktokTarget): ResolveResult | undefined {
    const id = target.videoId ?? this.aliases.get(target.url);
    return id ? this.cache.get(id) : undefined;
  }

  private async fetchInfo(target: TiktokTarget): Promise<ResolveResult> {
    const release = this.ytdlp.acquire();
    let info: YtdlpInfo;
    try {
      info = await this.ytdlp.extractInfo(target.url);
    } finally {
      release();
    }

    const result = toResolveResult(info, target);
    this.cache.set(result.id, result);
    this.aliases.set(target.url, result.id);
    return result;
  }

  private pipeToResponse(stream: YtdlpStream, res: Response, disposition: string): Promise<void> {
    return new Promise<void>((resolve) => {
      let started = false;
      let timedOut = false;

      // Không nhận được byte nào sau N giây → huỷ
      const startTimer = setTimeout(() => {
        timedOut = true;
        stream.kill();
      }, this.config.downloadStartTimeoutMs);

      // Client ngắt kết nối (đóng tab, huỷ tải) → kill yt-dlp ngay
      res.once('close', () => {
        if (!res.writableFinished) stream.kill();
      });

      // Chỉ gửi header khi đã có byte đầu tiên: nếu yt-dlp lỗi sớm vẫn còn trả được JSON lỗi.
      stream.stdout.once('data', (chunk: Buffer) => {
        clearTimeout(startTimer);
        if (res.destroyed) return stream.kill();
        started = true;
        res.status(200).set({
          'Content-Type': 'video/mp4',
          'Content-Disposition': disposition,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'X-Accel-Buffering': 'no', // tắt buffer của nginx
        });
        res.write(chunk);
        stream.stdout.pipe(res, { end: false });
      });

      void stream.finished.then((exit) => {
        clearTimeout(startTimer);
        if (started) {
          // Thành công → kết thúc bình thường; lỗi giữa chừng → cắt kết nối để trình duyệt báo tải hỏng
          if (exit.code === 0) res.end();
          else res.destroy();
        } else if (!res.headersSent && !res.destroyed) {
          const { status, message } = describeYtdlpError({
            stderr: exit.stderr,
            timedOut,
            notInstalled: exit.notInstalled,
          });
          res.status(status).json({ message });
        }
        resolve();
      });
    });
  }
}

function pickThumbnail(info: YtdlpInfo): string | null {
  if (info.thumbnail) return info.thumbnail;
  const thumbs = [...(info.thumbnails ?? [])].sort((a, b) => (b.preference ?? 0) - (a.preference ?? 0));
  return thumbs[0]?.url ?? null;
}

export function toResolveResult(info: YtdlpInfo, target?: TiktokTarget): ResolveResult {
  if (info._type && info._type !== 'video') {
    throw new AppException(HttpStatus.BAD_REQUEST, 'Link này không phải một video đơn lẻ.');
  }

  const formats = selectFormats(info.formats ?? []);
  if (formats.length === 0) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'Không tìm thấy bản video không logo (có thể đây là bài đăng ảnh hoặc video bị giới hạn).',
    );
  }

  const author = info.uploader ?? info.uploader_id ?? target?.author ?? 'tiktok';
  const title = (info.title ?? info.description ?? '').trim() || `Video của @${author}`;

  return {
    id: info.id,
    title,
    author,
    authorName: info.channel ?? info.creator ?? null,
    thumbnail: pickThumbnail(info),
    duration: typeof info.duration === 'number' ? info.duration : null,
    webpageUrl: canonicalUrl(info, target),
    formats,
  };
}

/** Link chuẩn /@user/video/<id> (đã qua kiểm tra), để frontend không gửi lại đoạn text chia sẻ hay link rút gọn. */
function canonicalUrl(info: YtdlpInfo, target?: TiktokTarget): string {
  const candidates = [info.webpage_url, info.uploader ? `https://www.tiktok.com/@${info.uploader}/video/${info.id}` : null];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = parseTiktokUrl(candidate);
      if (parsed.videoId === info.id) return parsed.url;
    } catch {
      // bỏ qua, thử ứng viên tiếp theo
    }
  }
  return target?.url ?? '';
}
