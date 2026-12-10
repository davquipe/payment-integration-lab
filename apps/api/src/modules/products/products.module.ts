import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';
import { DevelopmentOnlyGuard } from '../../common/guards/development-only.guard.js';

import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [ProductsController],
  providers: [ProductsService, DevelopmentOnlyGuard],
  exports: [ProductsService],
})
export class ProductsModule {}
