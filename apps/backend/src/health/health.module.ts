import { Module } from '@nestjs/common';
import { YtdlpModule } from '../ytdlp/ytdlp.module.js';
import { HealthController } from './health.controller.js';

@Module({
  imports: [YtdlpModule],
  controllers: [HealthController],
})
export class HealthModule {}
