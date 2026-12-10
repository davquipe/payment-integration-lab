import {
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { PrismaService } from '../../database/prisma.service.js';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';

import type { PublicUser } from '../auth/types/auth.types.js';

import type { Prisma } from '../../generated/prisma/client.js';

const orderDetailsInclude = {
  items: true,
  payment: {
    select: {
      id: true,
      status: true,
      amount: true,
      currency: true,
      paidAt: true,
      stripeCheckoutSessionId: true,
      refunds: {
        select: {
          id: true,
          amount: true,
          currency: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      },
    },
  },
} as const satisfies Prisma.OrderInclude;

type OrderDetailsRecord = Prisma.OrderGetPayload<{
  include: typeof orderDetailsInclude;
}>;

type OrderPayment = NonNullable<OrderDetailsRecord['payment']>;

export type FinancialStatus =
  'UNPAID' | 'PAID' | 'PARTIALLY_REFUNDED' | 'REFUNDED';

export interface OrderDetailsResponse {
  order: Omit<OrderDetailsRecord, 'payment'>;
  payment: Omit<OrderPayment, 'refunds'> | null;
  refunds: OrderPayment['refunds'];
  financial: {
    status: FinancialStatus;
    paidAmount: number;
    refundedAmount: number;
    netPaidAmount: number;
    currency: string;
  };
}

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrderDetailsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get(':orderId/details')
  @Header('Cache-Control', 'no-store')
  async findDetails(
    @CurrentUser() user: PublicUser,
    @Param('orderId', new ParseUUIDPipe({ version: '4' }))
    orderId: string,
  ): Promise<OrderDetailsResponse> {
    const record = await this.prisma.$transaction(
      (tx) =>
        tx.order.findUnique({
          where: {
            id: orderId,
            userId: user.id,
          },
          include: orderDetailsInclude,
        }),
      {
        isolationLevel: 'RepeatableRead',
      },
    );

    if (!record) {
      throw new NotFoundException('Order not found');
    }

    const { payment, ...order } = record;

    const refunds = payment?.refunds ?? [];

    const paidAmount = payment?.status === 'SUCCEEDED' ? payment.amount : 0;

    const refundedAmount = refunds
      .filter((refund) => refund.status === 'SUCCEEDED')
      .reduce((total, refund) => total + refund.amount, 0);

    let status: FinancialStatus = 'UNPAID';

    if (paidAmount > 0) {
      if (refundedAmount === 0) {
        status = 'PAID';
      } else if (refundedAmount >= paidAmount) {
        status = 'REFUNDED';
      } else {
        status = 'PARTIALLY_REFUNDED';
      }
    }

    return {
      order,

      payment: payment
        ? {
            id: payment.id,
            status: payment.status,
            amount: payment.amount,
            currency: payment.currency,
            paidAt: payment.paidAt,
            stripeCheckoutSessionId: payment.stripeCheckoutSessionId,
          }
        : null,

      refunds,

      financial: {
        status,
        paidAmount,
        refundedAmount,
        netPaidAmount: paidAmount - refundedAmount,
        currency: order.currency,
      },
    };
  }
}
