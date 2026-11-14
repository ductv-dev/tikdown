import { Module } from '@nestjs/common';
import { YtdlpService } from './ytdlp.service.js';

@Module({
  providers: [YtdlpService],
  exports: [YtdlpService],
})
export class YtdlpModule {}
