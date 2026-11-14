import { HttpStatus } from '@nestjs/common';

export interface YtdlpFailure {
  stderr: string;
  timedOut?: boolean;
  notInstalled?: boolean;
}

export interface DescribedError {
  status: HttpStatus;
  message: string;
}

interface Rule {
  test: RegExp;
  status: HttpStatus;
  message: string;
}

// Thứ tự quan trọng: rule cụ thể đặt trước rule chung.
const RULES: Rule[] = [
  {
    test: /log ?in(to)? (to )?(an )?account|private|permission to view|login required/i,
    status: HttpStatus.FORBIDDEN,
    message: 'Video ở chế độ riêng tư hoặc cần đăng nhập mới xem được.',
  },
  {
    // TikTok status 10204 – yt-dlp báo "IP blocked" nhưng thực tế thường là video không tồn tại / bị chặn theo vùng
    test: /ip address is blocked from accessing this post/i,
    status: HttpStatus.NOT_FOUND,
    message: 'Video không tồn tại, đã bị xoá hoặc bị chặn ở khu vực của máy chủ.',
  },
  {
    test: /requested format is not available/i,
    status: HttpStatus.NOT_FOUND,
    message: 'Chất lượng video này không còn, vui lòng bấm "Lấy video" lại.',
  },
  {
    test: /unsupported url/i,
    status: HttpStatus.BAD_REQUEST,
    message: 'Link không phải video TikTok hợp lệ.',
  },
  {
    test: /http error 429|too many requests/i,
    status: HttpStatus.SERVICE_UNAVAILABLE,
    message: 'TikTok đang giới hạn truy cập từ máy chủ, vui lòng thử lại sau ít phút.',
  },
  {
    test: /http error 403|forbidden|captcha|verify/i,
    status: HttpStatus.BAD_GATEWAY,
    message: 'TikTok đang chặn máy chủ. Cần cấu hình cookies hoặc proxy (xem README).',
  },
  {
    test: /http error 404|not found|not available|unavailable|unable to find|unable to extract|deleted|removed/i,
    status: HttpStatus.NOT_FOUND,
    message: 'Không tìm thấy video. Link có thể sai hoặc video đã bị xoá.',
  },
  {
    test: /unable to connect|connection|timed out|name or service|getaddrinfo|proxy|ssl|network/i,
    status: HttpStatus.BAD_GATEWAY,
    message: 'Máy chủ không kết nối được tới TikTok, vui lòng thử lại sau.',
  },
];

/** Chuyển lỗi của yt-dlp thành mã HTTP + thông điệp tiếng Việt dễ hiểu. */
export function describeYtdlpError(failure: YtdlpFailure): DescribedError {
  if (failure.notInstalled) {
    return { status: HttpStatus.SERVICE_UNAVAILABLE, message: 'Máy chủ chưa cài đặt yt-dlp.' };
  }
  if (failure.timedOut) {
    return { status: HttpStatus.GATEWAY_TIMEOUT, message: 'TikTok phản hồi quá chậm, vui lòng thử lại.' };
  }

  // Chỉ xét các dòng ERROR để tránh khớp nhầm vào log thường
  const errorLines = failure.stderr
    .split('\n')
    .filter((line) => line.startsWith('ERROR'))
    .join('\n');
  const haystack = errorLines || failure.stderr;

  for (const rule of RULES) {
    if (rule.test.test(haystack)) return { status: rule.status, message: rule.message };
  }
  return {
    status: HttpStatus.BAD_GATEWAY,
    message: 'Không lấy được video do yt-dlp gặp lỗi. Vui lòng thử lại sau.',
  };
}

/** Dòng lỗi cuối cùng – dùng để ghi log. */
export function lastErrorLine(stderr: string): string {
  const lines = stderr.trim().split('\n').filter(Boolean);
  return (lines.findLast((l) => l.startsWith('ERROR')) ?? lines.at(-1) ?? '').slice(0, 500);
}
