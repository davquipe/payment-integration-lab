import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';

import { AuthModule } from '../auth/auth.module.js';

import { AdminController } from './admin.controller.js';

import { AdminService } from './admin.service.js';

import { AdminProductsController } from './admin-products.controller.js';

import { AdminProductsService } from './admin-products.service.js';

import { AdminOrdersController } from './admin-orders.controller.js';

import { AdminOrdersService } from './admin-orders.service.js';

@Module({
  imports: [PrismaModule, AuthModule],

  controllers: [
    AdminController,
    AdminProductsController,
    AdminOrdersController,
  ],

  providers: [AdminService, AdminProductsService, AdminOrdersService],
})
export class AdminModule {}
