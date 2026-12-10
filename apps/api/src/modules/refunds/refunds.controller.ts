import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { Role } from '../../generated/prisma/client.js';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Roles } from '../../common/decorators/roles.decorator.js';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { RolesGuard } from '../../common/guards/roles.guard.js';

import type { PublicUser } from '../auth/types/auth.types.js';

import { RefundsService } from './refunds.service.js';
import { CreateRefundDto } from './dto/create-refund.dto.js';

import {
  RefundResponseDto,
  RefundSummaryDto,
} from './dto/refund-response.dto.js';

@ApiTags('Refunds')
@ApiBearerAuth()
@ApiUnauthorizedResponse()
@ApiForbiddenResponse()
@ApiNotFoundResponse()
@ApiBadRequestResponse()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller()
export class RefundsController {
  constructor(private readonly refundsService: RefundsService) {}

  @Post('payments/:id/refunds')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Create or reuse a refund request',
  })
  @ApiOkResponse({ type: RefundResponseDto })
  @ApiConflictResponse()
  @ApiServiceUnavailableResponse()
  create(
    @CurrentUser() admin: PublicUser,
    @Param('id', new ParseUUIDPipe()) paymentId: string,
    @Body() dto: CreateRefundDto,
  ): Promise<RefundResponseDto> {
    return this.refundsService.create(admin.id, paymentId, dto);
  }

  @Get('payments/:id/refunds')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Get payment refund summary',
  })
  @ApiOkResponse({ type: RefundSummaryDto })
  findAll(
    @Param('id', new ParseUUIDPipe()) paymentId: string,
  ): Promise<RefundSummaryDto> {
    return this.refundsService.findAll(paymentId);
  }

  @Post('refunds/:id/reconcile')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Synchronize a refund with Stripe',
  })
  @ApiOkResponse({ type: RefundResponseDto })
  @ApiConflictResponse()
  @ApiServiceUnavailableResponse()
  reconcile(
    @Param('id', new ParseUUIDPipe()) refundId: string,
  ): Promise<RefundResponseDto> {
    return this.refundsService.reconcile(refundId);
  }
}
