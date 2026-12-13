import { Module } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { JwtModule } from '@nestjs/jwt';

import { PrismaModule } from '../../database/prisma.module.js';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

import { RolesGuard } from '../../common/guards/roles.guard.js';

import { AuthOriginGuard } from '../../common/guards/auth-origin.guard.js';

import { AuthController } from './auth.controller.js';

import { AuthService } from './auth.service.js';

import { LoginProtectionService } from './services/login-protection.service.js';

@Module({
  imports: [
    PrismaModule,

    JwtModule.registerAsync({
      inject: [ConfigService],

      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),

        signOptions: {
          algorithm: 'HS256',
          issuer: 'payment-api',
          audience: 'payment-web',
        },

        verifyOptions: {
          algorithms: ['HS256'],
          issuer: 'payment-api',
          audience: 'payment-web',
        },
      }),
    }),
  ],

  controllers: [AuthController],

  providers: [
    AuthService,
    LoginProtectionService,
    JwtAuthGuard,
    RolesGuard,
    AuthOriginGuard,
  ],

  exports: [JwtModule, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
