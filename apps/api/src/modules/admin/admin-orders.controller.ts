import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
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

import { AdminOrdersService } from './admin-orders.service.js';

import type {
  AdminOrdersResponse,
  AdminOrderDetails,
} from './admin-orders.service.js';

import { QueryAdminOrdersDto } from './dto/query-admin-orders.dto.js';

@ApiTags('Admin Orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin/orders')
export class AdminOrdersController {
  constructor(private readonly ordersService: AdminOrdersService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse()
  findAll(@Query() query: QueryAdminOrdersDto): Promise<AdminOrdersResponse> {
    return this.ordersService.findAll(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse()
  @ApiNotFoundResponse()
  findOne(
    @Param('id', new ParseUUIDPipe({ version: '4' }))
    id: string,
  ): Promise<AdminOrderDetails> {
    return this.ordersService.findOne(id);
  }
}
