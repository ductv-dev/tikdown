import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { HealthResponse } from '@mytiktok/shared';
import { YtdlpService } from '../ytdlp/ytdlp.service.js';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly ytdlp: YtdlpService) {}

  /**
   * GET /api/health → { status: "ok", ytdlp: "<version>" | null }
   * Trả ngay lập tức, không chạy yt-dlp (Render dùng endpoint này để quyết định restart).
   * ytdlp = null nghĩa là chưa đọc được version (đang khởi động hoặc lỗi – xem log).
   */
  @Get()
  check(): HealthResponse {
    return { status: 'ok', ytdlp: this.ytdlp.cachedVersion() };
  }
}
