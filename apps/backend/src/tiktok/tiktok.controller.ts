import { Body, Controller, Get, HttpCode, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { DownloadQueryDto, ResolveDto } from './dto/resolve.dto.js';
import { TiktokService } from './tiktok.service.js';
import type { ResolveResult } from './tiktok.types.js';

@Controller()
export class TiktokController {
  constructor(private readonly tiktok: TiktokService) {}

  /** POST /api/resolve { url } → thông tin video + danh sách chất lượng */
  @Post('resolve')
  @HttpCode(200)
  resolve(@Body() body: ResolveDto): Promise<ResolveResult> {
    return this.tiktok.resolve(body.url);
  }

  /** GET /api/download?url=&formatId= → stream file mp4 */
  @Get('download')
  async download(@Query() query: DownloadQueryDto, @Res() res: Response): Promise<void> {
    await this.tiktok.download(query.url, query.formatId, res);
  }
}
