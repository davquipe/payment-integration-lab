import { createHash, randomBytes } from 'node:crypto';

import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';

import * as argon2 from 'argon2';

import { PrismaService } from '../../database/prisma.service.js';

import { Prisma } from '../../generated/prisma/client.js';

import { publicUserSelect } from './types/auth.types.js';

import {
  LoginProtectionService,
  PASSWORD_HASH_OPTIONS,
} from './services/login-protection.service.js';

import type { AccessTokenPayload, PublicUser } from './types/auth.types.js';

import type { LoginDto } from './dto/login.dto.js';

import type { RegisterDto } from './dto/register.dto.js';

import type { AuthResponseDto } from './dto/auth-response.dto.js';

const ACCESS_TOKEN_TTL = 15 * 60;

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly loginProtection: LoginProtectionService,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const email = this.normalizeEmail(dto.email);

    const name = dto.name.trim();

    const passwordHash = await argon2.hash(dto.password, PASSWORD_HASH_OPTIONS);

    try {
      return await this.prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: publicUserSelect,
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Unable to register with this email');
      }

      throw error;
    }
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const email = this.normalizeEmail(dto.email);

    this.loginProtection.consume(email);

    const account = await this.prisma.user.findUnique({
      where: { email },
      select: {
        ...publicUserSelect,
        passwordHash: true,
        isActive: true,
      },
    });

    const isValid = await this.loginProtection.verifyPassword(
      dto.password,
      account?.passwordHash,
    );

    if (!account || !account.isActive || !isValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const user: PublicUser = {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      createdAt: account.createdAt,
    };

    const refreshToken = this.generateRefreshToken();

    const session = await this.prisma.authSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.hashRefreshToken(refreshToken),
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
      select: {
        id: true,
        expiresAt: true,
      },
    });

    return this.issueTokens(user, session.id, refreshToken, session.expiresAt);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    const tokenHash = this.hashRefreshToken(refreshToken);

    const now = new Date();

    const nextRefreshToken = this.generateRefreshToken();

    const nextTokenHash = this.hashRefreshToken(nextRefreshToken);

    const result = await this.prisma.$transaction(async (tx) => {
      const session = await tx.authSession.findUnique({
        where: {
          refreshTokenHash: tokenHash,
        },
        include: {
          user: {
            select: {
              ...publicUserSelect,
              isActive: true,
            },
          },
        },
      });

      if (
        !session ||
        session.revokedAt ||
        session.expiresAt <= now ||
        !session.user.isActive
      ) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const updated = await tx.authSession.updateMany({
        where: {
          id: session.id,
          refreshTokenHash: tokenHash,
          revokedAt: null,
          expiresAt: {
            gt: now,
          },
        },
        data: {
          refreshTokenHash: nextTokenHash,
        },
      });

      if (updated.count !== 1) {
        throw new UnauthorizedException('Invalid or expired session');
      }

      const user: PublicUser = {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
        createdAt: session.user.createdAt,
      };

      return {
        user,
        sessionId: session.id,
        expiresAt: session.expiresAt,
      };
    });

    return this.issueTokens(
      result.user,
      result.sessionId,
      nextRefreshToken,
      result.expiresAt,
    );
  }

  async logout(refreshToken: string): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: {
        refreshTokenHash: this.hashRefreshToken(refreshToken),
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });
  }

  private async issueTokens(
    user: PublicUser,
    sessionId: string,
    refreshToken: string,
    refreshExpiresAt: Date,
  ): Promise<AuthResponseDto> {
    const payload: AccessTokenPayload = {
      sub: user.id,
      sid: sessionId,
    };

    const accessToken = await this.jwtService.signAsync(payload, {
      expiresIn: ACCESS_TOKEN_TTL,
    });

    return {
      accessToken,
      refreshToken,
      refreshExpiresAt,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL,
      user,
    };
  }

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private generateRefreshToken(): string {
    return randomBytes(32).toString('hex');
  }

  private hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
