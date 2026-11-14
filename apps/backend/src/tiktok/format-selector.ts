import type { YtdlpFormat } from '../ytdlp/ytdlp.types.js';
import type { VideoCodec, VideoFormat } from './tiktok.types.js';

const WATERMARK = /watermark/i;

/**
 * Selector cho `yt-dlp -f`. Nếu formatId đã chọn không còn (TikTok đổi danh sách giữa 2 lần gọi)
 * thì rơi về bản h264 tốt nhất, rồi bản tốt nhất bất kỳ – luôn loại bản có watermark.
 */
export const FALLBACK_SELECTOR = [
  'best[vcodec^=h264][acodec!=none][format_note!*=?watermark][format_id!*=?watermark]',
  'best[acodec!=none][format_note!*=?watermark][format_id!*=?watermark]',
].join('/');

export function downloadSelector(formatId?: string): string {
  return formatId ? `${formatId}/${FALLBACK_SELECTOR}` : FALLBACK_SELECTOR;
}

export function isWatermarked(f: Pick<YtdlpFormat, 'format_id' | 'format_note'>): boolean {
  return WATERMARK.test(f.format_id) || WATERMARK.test(f.format_note ?? '');
}

export function codecFamily(vcodec: string | null | undefined): VideoCodec {
  const v = (vcodec ?? '').toLowerCase();
  if (v.startsWith('h264') || v.startsWith('avc')) return 'h264';
  if (v.startsWith('h265') || v.startsWith('hevc') || v.startsWith('hvc') || v.startsWith('bytevc1')) return 'h265';
  return v || 'unknown';
}

/** Nhãn chất lượng: ưu tiên nhãn TikTok trong format_id ("h264_540p_…" dù thực tế 576x1024), sau đó cạnh ngắn. */
function shortSide(f: YtdlpFormat): number | null {
  const fromId = f.format_id.match(/(?:^|_)(\d{3,4})p(?:_|$)/);
  if (fromId) return Number(fromId[1]);
  if (f.width && f.height) return Math.min(f.width, f.height);
  return f.height ?? null;
}

const score = (f: YtdlpFormat) => f.tbr ?? f.filesize ?? f.filesize_approx ?? 0;

/**
 * Lọc & sắp xếp format:
 *  - chỉ giữ format có cả hình + tiếng, tải qua http(s) (stream ra stdout được, không cần ffmpeg)
 *  - bỏ format có "watermark" trong format_note / format_id
 *  - gộp các bản trùng (TikTok trả cùng 1 chất lượng trên nhiều CDN), giữ bitrate cao nhất
 *  - sắp xếp theo độ phân giải cao nhất; cùng độ phân giải thì ưu tiên h264 (tương thích mọi thiết bị)
 *  - bản đầu tiên (nét nhất) là `recommended`. TikTok thường chỉ có 1080p ở HEVC, h264 tối đa 720p.
 */
export function selectFormats(formats: YtdlpFormat[]): VideoFormat[] {
  const best = new Map<string, YtdlpFormat>();

  for (const f of formats) {
    if (!f.format_id) continue;
    if (!f.vcodec || f.vcodec === 'none') continue;
    if (!f.acodec || f.acodec === 'none') continue;
    if (f.protocol && !/^https?$/.test(f.protocol)) continue;
    if (isWatermarked(f)) continue;

    const key = `${codecFamily(f.vcodec)}:${shortSide(f) ?? '?'}`;
    const current = best.get(key);
    if (!current || score(f) > score(current)) best.set(key, f);
  }

  const result: VideoFormat[] = [...best.values()].map((f) => ({
    formatId: f.format_id,
    height: f.height ?? null,
    width: f.width ?? null,
    quality: shortSide(f),
    codec: codecFamily(f.vcodec),
    filesize: f.filesize ?? f.filesize_approx ?? null,
    bitrate: f.tbr ? Math.round(f.tbr) : null,
    recommended: false,
  }));

  result.sort(
    (a, b) =>
      (b.quality ?? b.height ?? 0) - (a.quality ?? a.height ?? 0) ||
      Number(b.codec === 'h264') - Number(a.codec === 'h264') ||
      (b.bitrate ?? 0) - (a.bitrate ?? 0),
  );
  if (result[0]) result[0].recommended = true;
  return result;
}
