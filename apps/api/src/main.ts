import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';

import { AppModule } from './app.module.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
  });

  app.use(cookieParser());

  const config = app.get(ConfigService);
  const logger = new Logger('Bootstrap');

  const port = config.getOrThrow<number>('PORT');
  const prefix = config.getOrThrow<string>('API_PREFIX');
  const origin = config.getOrThrow<string>('CORS_ORIGIN');
  const environment = config.getOrThrow<string>('NODE_ENV');

  app.setGlobalPrefix(prefix);

  app.enableCors({
    origin,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  app.enableShutdownHooks();

  if (environment !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Payment Integration API')
      .setDescription('Full-stack payment integration lab')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);

    SwaggerModule.setup(`${prefix}/docs`, app, document);
  }

  await app.listen(port);

  logger.log(`API: http://localhost:${port}/${prefix}`);

  if (environment !== 'production') {
    logger.log(`Swagger: http://localhost:${port}/${prefix}/docs`);
  }
}

void bootstrap();
