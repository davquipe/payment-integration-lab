import { ForbiddenException, Injectable } from '@nestjs/common';

import type { CanActivate, ExecutionContext } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import type { Request } from 'express';

@Injectable()
export class AuthOriginGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    const origin = request.headers.origin;

    const allowedOrigin = new URL(this.config.getOrThrow<string>('CORS_ORIGIN'))
      .origin;

    if (origin !== allowedOrigin) {
      throw new ForbiddenException('Invalid request origin');
    }

    return true;
  }
}
