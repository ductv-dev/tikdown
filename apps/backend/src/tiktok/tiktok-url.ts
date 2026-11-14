import { HttpStatus } from '@nestjs/common';
import { AppException } from '../common/app.exception.js';

export interface TiktokTarget {
  /** URL đã chuẩn hoá, an toàn để truyền cho yt-dlp */
  url: string;
  /** Có sẵn khi là link đầy đủ /@user/video/<id> */
  videoId?: string;
  author?: string;
  isShortLink: boolean;
}

const SHORT_HOSTS = new Set(['vm.tiktok.com', 'vt.tiktok.com']);
// m.tiktok.com được chuẩn hoá về www.tiktok.com
const MAIN_HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);

const SHORT_CODE = /^[A-Za-z0-9_-]{4,32}$/;
const USERNAME = /^[A-Za-z0-9_.-]{1,64}$/;
const VIDEO_ID = /^\d{5,25}$/;

function invalid(message = 'Link không hợp lệ. Hãy dán link video TikTok (vd. https://www.tiktok.com/@user/video/123...).'): never {
  throw new AppException(HttpStatus.BAD_REQUEST, message);
}

/**
 * Kiểm tra và chuẩn hoá link TikTok bằng `new URL()`.
 * Chấp nhận:
 *  - https://(www.|m.)tiktok.com/@user/video/<id>
 *  - https://www.tiktok.com/t/<code>
 *  - https://vm.tiktok.com/<code>, https://vt.tiktok.com/<code>
 */
export function parseTiktokUrl(input: string): TiktokTarget {
  let raw = input.trim();

  // Người dùng hay dán nguyên đoạn chia sẻ từ app ("Xem video này... https://vt.tiktok.com/xxx/"):
  // tách lấy URL đầu tiên rồi mới kiểm tra nghiêm ngặt bằng new URL().
  const embedded = raw.match(/https?:\/\/[^\s<>"']+/i);
  if (embedded) raw = embedded[0];
  else if (!/^[a-z][a-z\d+.-]*:/i.test(raw)) raw = `https://${raw}`;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    invalid();
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') invalid();
  if (parsed.username || parsed.password || parsed.port) invalid();

  const host = parsed.hostname.toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (SHORT_HOSTS.has(host)) {
    const [code] = segments;
    if (segments.length === 1 && code && SHORT_CODE.test(code)) {
      return { url: `https://${host}/${code}/`, isShortLink: true };
    }
    invalid();
  }

  if (!MAIN_HOSTS.has(host)) {
    invalid('Chỉ hỗ trợ link từ tiktok.com, vm.tiktok.com hoặc vt.tiktok.com.');
  }

  // /t/<code>
  if (segments.length === 2 && segments[0] === 't' && SHORT_CODE.test(segments[1]!)) {
    return { url: `https://www.tiktok.com/t/${segments[1]}/`, isShortLink: true };
  }

  // /@user/(video|photo)/<id>
  const [userSeg, kind, id] = segments;
  if (userSeg?.startsWith('@') && id && VIDEO_ID.test(id)) {
    const author = userSeg.slice(1);
    if (!USERNAME.test(author)) invalid();
    if (kind === 'photo') {
      invalid('Đây là bài đăng ảnh (slideshow), hiện chỉ hỗ trợ tải video.');
    }
    if (kind === 'video') {
      return { url: `https://www.tiktok.com/@${author}/video/${id}`, videoId: id, author, isShortLink: false };
    }
  }

  if (userSeg?.startsWith('@') && segments.length === 1) {
    invalid('Đây là link trang cá nhân. Hãy mở một video cụ thể rồi copy link.');
  }
  invalid();
}
