import { Module } from '@nestjs/common';

import { APP_GUARD } from '@nestjs/core';

import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';

import {
  RATE_LIMITS,
  resolveRateLimit,
  shouldSkipRateLimit,
} from './rate-limit.policy.js';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: RATE_LIMITS.ttl,

        limit: resolveRateLimit,

        skipIf: shouldSkipRateLimit,
      },
    ]),
  ],

  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class SecurityModule {}
