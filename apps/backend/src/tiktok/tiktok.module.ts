import { Module } from '@nestjs/common';
import { YtdlpModule } from '../ytdlp/ytdlp.module.js';
import { TiktokController } from './tiktok.controller.js';
import { TiktokService } from './tiktok.service.js';

@Module({
  imports: [YtdlpModule],
  controllers: [TiktokController],
  providers: [TiktokService],
})
export class TiktokModule {}
