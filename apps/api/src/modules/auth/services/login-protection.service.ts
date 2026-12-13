import { createHash, randomBytes } from 'node:crypto';

import {
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { OnModuleInit } from '@nestjs/common';

import * as argon2 from 'argon2';

interface LoginBucket {
  attempts: number;
  expiresAt: number;
}

const MAX_ATTEMPTS = 5;

const WINDOW_MS = 15 * 60 * 1000;

const MAX_TRACKED_ACCOUNTS = 50000;

export const PASSWORD_HASH_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
} as const;

@Injectable()
export class LoginProtectionService implements OnModuleInit {
  private readonly buckets = new Map<string, LoginBucket>();

  private dummyPasswordHash: string | null = null;

  async onModuleInit(): Promise<void> {
    this.dummyPasswordHash = await argon2.hash(
      randomBytes(32).toString('hex'),
      PASSWORD_HASH_OPTIONS,
    );
  }

  consume(email: string): void {
    const key = createHash('sha256')
      .update(email.trim().toLowerCase())
      .digest('hex');

    const now = Date.now();

    const existing = this.buckets.get(key);

    if (existing && existing.expiresAt > now) {
      if (existing.attempts >= MAX_ATTEMPTS) {
        throw new HttpException(
          'Too many login attempts. Try again later.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      existing.attempts += 1;

      return;
    }

    this.buckets.delete(key);

    if (this.buckets.size >= MAX_TRACKED_ACCOUNTS) {
      this.removeExpiredBuckets(now);
    }

    if (this.buckets.size >= MAX_TRACKED_ACCOUNTS) {
      throw new ServiceUnavailableException(
        'Authentication temporarily unavailable',
      );
    }

    this.buckets.set(key, {
      attempts: 1,
      expiresAt: now + WINDOW_MS,
    });
  }

  async verifyPassword(
    password: string,
    passwordHash?: string,
  ): Promise<boolean> {
    const hash = passwordHash ?? this.dummyPasswordHash;

    if (!hash) {
      throw new ServiceUnavailableException(
        'Authentication temporarily unavailable',
      );
    }

    const valid = await argon2.verify(hash, password);

    return passwordHash !== undefined && valid;
  }

  private removeExpiredBuckets(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.expiresAt <= now) {
        this.buckets.delete(key);
      }
    }
  }
}
