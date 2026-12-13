import { Injectable, UnauthorizedException } from '@nestjs/common';

import type { CanActivate, ExecutionContext } from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';

import { isUUID } from 'class-validator';

import { PrismaService } from '../../database/prisma.service.js';

import { publicUserSelect } from '../../modules/auth/types/auth.types.js';

import type { AuthenticatedRequest } from '../../modules/auth/types/auth.types.js';

const MAX_ACCESS_TOKEN_TTL = 15 * 60;

const CLOCK_SKEW_SECONDS = 5;

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    const token = /^Bearer ([^\s]+)$/i.exec(authorization ?? '')?.[1];

    if (!token) {
      throw new UnauthorizedException('Access token is required');
    }

    let payload: Record<string, unknown>;

    try {
      payload =
        await this.jwtService.verifyAsync<Record<string, unknown>>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const now = Math.floor(Date.now() / 1000);

    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      !isUUID(payload.sub, '4') ||
      !isUUID(payload.sid, '4') ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number' ||
      !Number.isSafeInteger(payload.iat) ||
      !Number.isSafeInteger(payload.exp) ||
      payload.iat <= 0 ||
      payload.iat > now + CLOCK_SKEW_SECONDS ||
      payload.exp <= now ||
      payload.exp <= payload.iat ||
      payload.exp - payload.iat > MAX_ACCESS_TOKEN_TTL
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    const session = await this.prisma.authSession.findFirst({
      where: {
        id: payload.sid,
        userId: payload.sub,
        revokedAt: null,
        expiresAt: {
          gt: new Date(),
        },
        user: {
          isActive: true,
        },
      },
      select: {
        user: {
          select: publicUserSelect,
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired session');
    }

    request.user = session.user;

    return true;
  }
}
