import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { CookieOptions, Request, Response } from 'express';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { AuthOriginGuard } from '../../common/guards/auth-origin.guard.js';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

import {
  BrowserAuthResponseDto,
  UserResponseDto,
} from './dto/auth-response.dto.js';

import type { AuthResponseDto } from './dto/auth-response.dto.js';
import type { PublicUser } from './types/auth.types.js';

const REFRESH_COOKIE = 'refresh_token';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @UseGuards(AuthOriginGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Register a customer' })
  @ApiCreatedResponse({ type: UserResponseDto })
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  @ApiForbiddenResponse()
  register(@Body() dto: RegisterDto): Promise<UserResponseDto> {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthOriginGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Authenticate a user' })
  @ApiOkResponse({ type: BrowserAuthResponseDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserAuthResponseDto> {
    const session = await this.authService.login(dto);

    return this.writeSession(response, session);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthOriginGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Rotate refresh cookie' })
  @ApiOkResponse({ type: BrowserAuthResponseDto })
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<BrowserAuthResponseDto> {
    const token = this.readRefreshToken(request);

    if (!token) {
      throw new UnauthorizedException('Refresh token is required');
    }

    const session = await this.authService.refresh(token);

    return this.writeSession(response, session);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthOriginGuard)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Revoke current session' })
  @ApiNoContentResponse()
  @ApiForbiddenResponse()
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.readRefreshToken(request);

    if (token) {
      await this.authService.logout(token);
    }

    response.clearCookie(REFRESH_COOKIE, this.cookieOptions());
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiUnauthorizedResponse()
  me(@CurrentUser() user: PublicUser): UserResponseDto {
    return user;
  }

  private writeSession(
    response: Response,
    session: AuthResponseDto,
  ): BrowserAuthResponseDto {
    const { refreshToken, refreshExpiresAt, ...publicSession } = session;

    response.cookie(REFRESH_COOKIE, refreshToken, {
      ...this.cookieOptions(),
      maxAge: Math.max(0, refreshExpiresAt.getTime() - Date.now()),
    });

    return publicSession;
  }

  private cookieOptions(): CookieOptions {
    const prefix = this.config
      .getOrThrow<string>('API_PREFIX')
      .replace(/^\/+|\/+$/g, '');

    return {
      httpOnly: true,
      secure: this.config.getOrThrow<string>('NODE_ENV') === 'production',
      sameSite: 'strict',
      path: `/${prefix}/auth`,
    };
  }

  private readRefreshToken(request: Request): string | null {
    const cookies: unknown = request.cookies;

    if (
      typeof cookies !== 'object' ||
      cookies === null ||
      !(REFRESH_COOKIE in cookies)
    ) {
      return null;
    }

    const token = cookies[REFRESH_COOKIE];

    return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
      ? token
      : null;
  }
}
