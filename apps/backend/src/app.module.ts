import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { HealthModule } from './health/health.module.js';
import { TiktokModule } from './tiktok/tiktok.module.js';

@Module({
  imports: [
    // 10 request / phút / IP (tính riêng cho từng endpoint: resolve và download)
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 60_000, limit: 10 }],
      errorMessage: 'Bạn thao tác quá nhanh, vui lòng thử lại sau 1 phút.',
    }),
    TiktokModule,
    HealthModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
