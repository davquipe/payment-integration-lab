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
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

import type { PublicUser } from '../auth/types/auth.types.js';

import { PaymentsService } from './payments.service.js';

import { CreateCheckoutSessionDto } from './dto/create-checkout-session.dto.js';
import { CheckoutSessionResponseDto } from './dto/checkout-session-response.dto.js';
import { PaymentResponseDto } from './dto/payment-response.dto.js';

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('checkout/sessions')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create or reuse a Stripe Checkout Session',
  })
  @ApiOkResponse({
    type: CheckoutSessionResponseDto,
  })
  @ApiBadRequestResponse()
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse()
  @ApiServiceUnavailableResponse()
  createCheckoutSession(
    @CurrentUser() user: PublicUser,
    @Body() dto: CreateCheckoutSessionDto,
  ): Promise<CheckoutSessionResponseDto> {
    return this.paymentsService.createCheckoutSession(user.id, dto.orderId);
  }

  @Get('payments/:id')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Get an owned payment',
  })
  @ApiOkResponse({
    type: PaymentResponseDto,
  })
  @ApiUnauthorizedResponse()
  @ApiBadRequestResponse()
  @ApiNotFoundResponse()
  findOne(
    @CurrentUser() user: PublicUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.findOne(user.id, id);
  }

  @Get('payments/return/success')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Checkout success return page',
  })
  success(): {
    message: string;
    verified: boolean;
  } {
    return {
      message: 'Checkout returned. Awaiting payment verification.',
      verified: false,
    };
  }

  @Get('payments/return/cancel')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Checkout cancel return page',
  })
  cancel(): {
    message: string;
  } {
    return {
      message: 'Checkout was left. No payment status was changed.',
    };
  }
}
