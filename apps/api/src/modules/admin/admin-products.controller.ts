import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

import { RolesGuard } from '../../common/guards/roles.guard.js';

import { Roles } from '../../common/decorators/roles.decorator.js';

import { Role } from '../../generated/prisma/client.js';

import type { Product } from '../../generated/prisma/client.js';

import { AdminProductsService } from './admin-products.service.js';

import type { AdminProductsResponse } from './admin-products.service.js';

import { QueryAdminProductsDto } from './dto/query-admin-products.dto.js';

import { UpdateProductAvailabilityDto } from './dto/update-product-availability.dto.js';

@ApiTags('Admin Products')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly productsService: AdminProductsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse()
  findAll(
    @Query() query: QueryAdminProductsDto,
  ): Promise<AdminProductsResponse> {
    return this.productsService.findAll(query);
  }

  @Patch(':id/availability')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse()
  @ApiNotFoundResponse()
  updateAvailability(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,

    @Body() dto: UpdateProductAvailabilityDto,
  ): Promise<Product> {
    return this.productsService.updateAvailability(id, dto.isActive);
  }
}
