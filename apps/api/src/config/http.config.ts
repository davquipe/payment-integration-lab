import { ValidationPipe } from '@nestjs/common';

import type { INestApplication } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import cookieParser from 'cookie-parser';

import helmet from 'helmet';

export function configureHttp(app: INestApplication): void {
  const config = app.get(ConfigService);

  const environment = config.getOrThrow<string>('NODE_ENV');

  const prefix = config.getOrThrow<string>('API_PREFIX');

  const origin = config.getOrThrow<string>('CORS_ORIGIN');

  const isProduction = environment === 'production';

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: isProduction ? [] : null,
        },
      },

      strictTransportSecurity: isProduction
        ? {
            maxAge: 31536000,
            includeSubDomains: false,
            preload: false,
          }
        : false,

      xFrameOptions: {
        action: 'deny',
      },

      referrerPolicy: {
        policy: 'no-referrer',
      },
    }),
  );

  app.use(cookieParser());

  app.setGlobalPrefix(prefix);

  app.enableCors({
    origin,

    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],

    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
