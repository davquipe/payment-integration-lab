import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import type Stripe from 'stripe';

import { isUUID } from 'class-validator';

import { PrismaService } from '../../database/prisma.service.js';

import { isTransactionConflict } from '../../common/utils/transaction-conflict.js';

import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  RefundStatus,
} from '../../generated/prisma/client.js';

import type { Refund } from '../../generated/prisma/client.js';

import { StripeService } from '../payments/stripe.service.js';

import type { CreateRefundDto } from './dto/create-refund.dto.js';

import type {
  RefundResponseDto,
  RefundSummaryDto,
  RefundFinancialStatus,
} from './dto/refund-response.dto.js';

const MAX_ATTEMPTS = 5;
const RETRY_WINDOW_MS = 20 * 60 * 60 * 1000;

const ACTIVE_REFUND_STATUSES: RefundStatus[] = [
  RefundStatus.REQUESTED,
  RefundStatus.PENDING,
  RefundStatus.REQUIRES_ACTION,
  RefundStatus.SUCCEEDED,
];

const refundInclude = {
  payment: true,
} as const satisfies Prisma.RefundInclude;

type RefundWithPayment = Prisma.RefundGetPayload<{
  include: typeof refundInclude;
}>;

class RefundConcurrencyError extends Error {}

@Injectable()
export class RefundsService {
  private readonly logger = new Logger(RefundsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
  ) {}

  async create(
    adminId: string,
    paymentId: string,
    dto: CreateRefundDto,
  ): Promise<RefundResponseDto> {
    const refund = await this.reserveRefund(adminId, paymentId, dto);

    if (refund.stripeRefundId) {
      return this.synchronizeRefund(refund.id, refund.stripeRefundId);
    }

    const elapsed = Date.now() - refund.createdAt.getTime();

    if (elapsed >= RETRY_WINDOW_MS) {
      throw new ConflictException(
        'Refund requires reconciliation before retrying',
      );
    }

    const paymentIntentId = refund.payment.stripePaymentIntentId;

    if (!paymentIntentId) {
      throw new ConflictException('Payment Intent is missing');
    }

    const remoteRefund = await this.requestStripe(() =>
      this.stripeService.client.refunds.create(
        {
          payment_intent: paymentIntentId,
          amount: refund.amount,
          reason: refund.reason,
          metadata: {
            refundId: refund.id,
            paymentId: refund.paymentId,
          },
        },
        {
          idempotencyKey: `refund:${refund.id}`,
        },
      ),
    );

    return this.synchronizeRefund(refund.id, remoteRefund.id);
  }

  async findAll(paymentId: string): Promise<RefundSummaryDto> {
    const payment = await this.prisma.payment.findUnique({
      where: {
        id: paymentId,
      },
      include: {
        refunds: {
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    const refundedAmount = payment.refunds
      .filter((refund) => refund.status === RefundStatus.SUCCEEDED)
      .reduce((total, refund) => total + refund.amount, 0);

    const reservedAmount = payment.refunds
      .filter(
        (refund) =>
          refund.status === RefundStatus.REQUESTED ||
          refund.status === RefundStatus.PENDING ||
          refund.status === RefundStatus.REQUIRES_ACTION,
      )
      .reduce((total, refund) => total + refund.amount, 0);

    const netAmount = payment.amount - refundedAmount;

    const availableAmount =
      payment.status === PaymentStatus.SUCCEEDED
        ? Math.max(0, netAmount - reservedAmount)
        : 0;

    let financialStatus: RefundFinancialStatus = 'NOT_REFUNDED';

    if (refundedAmount >= payment.amount) {
      financialStatus = 'REFUNDED';
    } else if (refundedAmount > 0) {
      financialStatus = 'PARTIALLY_REFUNDED';
    }

    return {
      paymentId: payment.id,
      originalAmount: payment.amount,
      refundedAmount,
      reservedAmount,
      availableAmount,
      netAmount,
      currency: payment.currency,
      financialStatus,
      refunds: payment.refunds,
    };
  }

  async reconcile(refundId: string): Promise<RefundResponseDto> {
    const refund = await this.prisma.refund.findUnique({
      where: {
        id: refundId,
      },
      include: refundInclude,
    });

    if (!refund) {
      throw new NotFoundException('Refund not found');
    }

    if (refund.stripeRefundId) {
      return this.synchronizeRefund(refund.id, refund.stripeRefundId);
    }

    const paymentIntentId = refund.payment.stripePaymentIntentId;

    if (!paymentIntentId) {
      throw new ConflictException('Payment Intent is missing');
    }

    const matches = await this.requestStripe(async () => {
      const ids: string[] = [];

      const remoteRefunds = this.stripeService.client.refunds.list({
        payment_intent: paymentIntentId,
        limit: 100,
      });

      for await (const remoteRefund of remoteRefunds) {
        if (remoteRefund.metadata?.refundId === refund.id) {
          ids.push(remoteRefund.id);
        }
      }

      return ids;
    });

    if (matches.length !== 1) {
      throw new ConflictException(
        'Refund could not be uniquely identified in Stripe',
      );
    }

    return this.synchronizeRefund(refund.id, matches[0]!);
  }

  async handleStripeRefund(
    stripeRefund: Stripe.Refund,
    event: {
      id: string;
      type: string;
    },
  ): Promise<void> {
    const refundId = stripeRefund.metadata?.refundId;

    if (!refundId || !isUUID(refundId)) {
      this.logger.warn(`Unmanaged Stripe refund: ${stripeRefund.id}`);

      return;
    }

    const refund = await this.prisma.refund.findUnique({
      where: {
        id: refundId,
      },
      select: {
        id: true,
      },
    });

    if (!refund) {
      this.logger.warn(`Unknown local refund: ${refundId}`);

      return;
    }

    await this.synchronizeRefund(refundId, stripeRefund.id, event);

    this.logger.log(`Processed refund event: ${event.id}`);
  }

  private async reserveRefund(
    adminId: string,
    paymentId: string,
    dto: CreateRefundDto,
  ): Promise<RefundWithPayment> {
    const requestId = dto.requestId.toLowerCase();

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            const existing = await tx.refund.findUnique({
              where: {
                paymentId_requestId: {
                  paymentId,
                  requestId,
                },
              },
              include: refundInclude,
            });

            if (existing) {
              if (
                existing.amount !== dto.amount ||
                existing.reason !== dto.reason
              ) {
                throw new ConflictException(
                  'Request ID was used with different parameters',
                );
              }

              return existing;
            }

            const payment = await tx.payment.findUnique({
              where: {
                id: paymentId,
              },
              include: {
                order: true,
              },
            });

            if (!payment) {
              throw new NotFoundException('Payment not found');
            }

            if (
              payment.status !== PaymentStatus.SUCCEEDED ||
              payment.order.status !== OrderStatus.PAID ||
              !payment.stripePaymentIntentId
            ) {
              throw new ConflictException('Payment is not refundable');
            }

            const aggregate = await tx.refund.aggregate({
              where: {
                paymentId,
                status: {
                  in: ACTIVE_REFUND_STATUSES,
                },
              },
              _sum: {
                amount: true,
              },
            });

            const allocatedAmount = aggregate._sum.amount ?? 0;

            const availableAmount = payment.amount - allocatedAmount;

            if (dto.amount > availableAmount) {
              throw new ConflictException(
                'Refund exceeds the available amount',
              );
            }

            return tx.refund.create({
              data: {
                paymentId,
                requestedById: adminId,
                requestId,
                amount: dto.amount,
                currency: payment.currency,
                reason: dto.reason,
                status: RefundStatus.REQUESTED,
              },
              include: refundInclude,
            });
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error: unknown) {
        const retryable =
          isTransactionConflict(error) ||
          (error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002');

        if (!retryable) {
          throw error;
        }

        if (attempt === MAX_ATTEMPTS) {
          throw new ServiceUnavailableException(
            'Refund reservation temporarily unavailable',
          );
        }
      }
    }

    throw new ServiceUnavailableException('Refund reservation unavailable');
  }

  private async synchronizeRefund(
    refundId: string,
    stripeRefundId: string,
    event?: {
      id: string;
      type: string;
    },
  ): Promise<Refund> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const local = await this.prisma.refund.findUnique({
        where: {
          id: refundId,
        },
        include: refundInclude,
      });

      if (!local) {
        throw new NotFoundException('Refund not found');
      }

      const remote = await this.requestStripe(() =>
        this.stripeService.client.refunds.retrieve(stripeRefundId),
      );

      this.validateRefund(local, remote);

      const status = this.mapStripeStatus(remote.status);

      try {
        return await this.prisma.$transaction(
          async (tx) => {
            if (event) {
              const processed = await tx.webhookEvent.findUnique({
                where: {
                  stripeEventId: event.id,
                },
              });

              if (processed) {
                return tx.refund.findUniqueOrThrow({
                  where: {
                    id: refundId,
                  },
                });
              }
            }

            const updated = await tx.refund.updateMany({
              where: {
                id: refundId,
                version: local.version,
                OR: [
                  {
                    stripeRefundId: null,
                  },
                  {
                    stripeRefundId: remote.id,
                  },
                ],
              },
              data: {
                stripeRefundId: remote.id,
                status,
                failureReason: remote.failure_reason ?? null,
                version: {
                  increment: 1,
                },
              },
            });

            if (updated.count !== 1) {
              throw new RefundConcurrencyError();
            }

            if (event) {
              await tx.webhookEvent.createMany({
                data: [
                  {
                    stripeEventId: event.id,
                    paymentId: local.paymentId,
                    type: event.type,
                  },
                ],
                skipDuplicates: true,
              });
            }

            return tx.refund.findUniqueOrThrow({
              where: {
                id: refundId,
              },
            });
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error: unknown) {
        const retryable =
          error instanceof RefundConcurrencyError ||
          isTransactionConflict(error);

        if (!retryable) {
          throw error;
        }

        if (attempt === MAX_ATTEMPTS) {
          throw new ServiceUnavailableException(
            'Refund synchronization temporarily unavailable',
          );
        }
      }
    }

    throw new ServiceUnavailableException('Refund synchronization unavailable');
  }

  private validateRefund(
    local: RefundWithPayment,
    remote: Stripe.Refund,
  ): void {
    const paymentIntentId =
      typeof remote.payment_intent === 'string'
        ? remote.payment_intent
        : remote.payment_intent?.id;

    const valid =
      remote.amount === local.amount &&
      remote.currency === local.currency &&
      remote.metadata?.refundId === local.id &&
      remote.metadata?.paymentId === local.paymentId &&
      paymentIntentId === local.payment.stripePaymentIntentId &&
      (local.stripeRefundId === null || local.stripeRefundId === remote.id);

    if (!valid) {
      this.logger.error(`Refund validation failed: ${local.id}`);

      throw new ConflictException('Stripe refund does not match local refund');
    }
  }

  private mapStripeStatus(status: Stripe.Refund['status']): RefundStatus {
    switch (status) {
      case 'pending':
        return RefundStatus.PENDING;

      case 'requires_action':
        return RefundStatus.REQUIRES_ACTION;

      case 'succeeded':
        return RefundStatus.SUCCEEDED;

      case 'failed':
        return RefundStatus.FAILED;

      case 'canceled':
        return RefundStatus.CANCELED;

      default:
        throw new ServiceUnavailableException(
          'Unsupported Stripe refund status',
        );
    }
  }

  private async requestStripe<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';

      this.logger.error(`Stripe refund request failed: ${errorName}`);

      throw new ServiceUnavailableException(
        'Refund provider response could not be confirmed',
      );
    }
  }
}
