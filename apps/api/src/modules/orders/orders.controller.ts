import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

import type { PublicUser } from '../auth/types/auth.types.js';

import { OrdersService } from './orders.service.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { QueryOrdersDto } from './dto/query-orders.dto.js';

import {
  OrderResponseDto,
  PaginatedOrdersDto,
} from './dto/order-response.dto.js';

@ApiTags('Orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({
    summary: 'Create an order or return an existing one',
  })
  @ApiCreatedResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse()
  @ApiConflictResponse()
  create(
    @CurrentUser() user: PublicUser,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderResponseDto> {
    return this.ordersService.create(user.id, dto);
  }

  @Get()
  @ApiOperation({
    summary: 'List current user orders',
  })
  @ApiOkResponse({ type: PaginatedOrdersDto })
  @ApiBadRequestResponse()
  findAll(
    @CurrentUser() user: PublicUser,
    @Query() query: QueryOrdersDto,
  ): Promise<PaginatedOrdersDto> {
    return this.ordersService.findAll(user.id, query);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get an order owned by the current user',
  })
  @ApiOkResponse({ type: OrderResponseDto })
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  findOne(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<OrderResponseDto> {
    return this.ordersService.findOne(user.id, id);
  }
}
