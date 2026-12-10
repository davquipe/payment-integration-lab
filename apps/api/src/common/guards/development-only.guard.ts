import { ForbiddenException, Injectable } from '@nestjs/common';

import type { CanActivate } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

@Injectable()
export class DevelopmentOnlyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(): boolean {
    const environment = this.config.getOrThrow<string>('NODE_ENV');

    if (environment !== 'development') {
      throw new ForbiddenException(
        'This operation is only available in development',
      );
    }

    return true;
  }
}
