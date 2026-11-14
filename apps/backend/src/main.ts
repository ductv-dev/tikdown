import './env.js';
import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { getConfig } from './config.js';

async function bootstrap() {
  const config = getConfig();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Sau reverse proxy (nginx, Render) cần trust proxy để req.ip là IP thật → rate limit đúng từng người
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.useBodyParser('json', { limit: '10kb' });

  app.setGlobalPrefix('api');
  if (config.corsOrigin) {
    app.enableCors({
      origin: config.corsOrigin,
      methods: ['GET', 'POST'],
      exposedHeaders: ['Content-Disposition'],
    });
  }
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, stopAtFirstError: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.enableShutdownHooks();

  await app.listen(config.port, '0.0.0.0');
  Logger.log(`API chạy tại http://localhost:${config.port}/api`, 'Bootstrap');
}

await bootstrap();
