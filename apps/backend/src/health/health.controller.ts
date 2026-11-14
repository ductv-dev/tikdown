import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { HealthResponse } from '@mytiktok/shared';
import type { Response } from 'express';
import { YtdlpService } from '../ytdlp/ytdlp.service.js';

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly ytdlp: YtdlpService) {}

  /** GET /api/health → { status, ytdlp: "<version>" } */
  @Get()
  async check(@Res({ passthrough: true }) res: Response): Promise<HealthResponse> {
    try {
      return { status: 'ok', ytdlp: await this.ytdlp.version() };
    } catch (err) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: 'error', ytdlp: null, message: (err as Error).message };
    }
  }
}
