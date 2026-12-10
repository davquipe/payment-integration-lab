import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';

import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { OrderDetailsController } from './order-details.controller.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [OrdersController, OrderDetailsController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
