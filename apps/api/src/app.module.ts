import { Module } from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { envValidationSchema } from './config/env.validation.js';

import { SecurityModule } from './common/security/security.module.js';

import { HealthModule } from './modules/health/health.module.js';

import { ProductsModule } from './modules/products/products.module.js';

import { AuthModule } from './modules/auth/auth.module.js';

import { OrdersModule } from './modules/orders/orders.module.js';

import { PaymentsModule } from './modules/payments/payments.module.js';

import { RefundsModule } from './modules/refunds/refunds.module.js';

import { WebhooksModule } from './modules/webhooks/webhooks.module.js';

import { AdminModule } from './modules/admin/admin.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validationSchema: envValidationSchema,
    }),

    SecurityModule,

    HealthModule,
    ProductsModule,
    AuthModule,
    OrdersModule,
    PaymentsModule,
    RefundsModule,
    WebhooksModule,
    AdminModule,
  ],
})
export class AppModule {}
