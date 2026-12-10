import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import Stripe from 'stripe';

import { PrismaService } from '../../database/prisma.service.js';

import {
  OrderStatus,
  PaymentStatus,
  Prisma,
} from '../../generated/prisma/client.js';

import type { Payment } from '../../generated/prisma/client.js';

import { StripeService } from './stripe.service.js';

import type { CheckoutSessionResponseDto } from './dto/checkout-session-response.dto.js';
import type { PaymentResponseDto } from './dto/payment-response.dto.js';

const CHECKOUT_RETRY_WINDOW_MS = 20 * 60 * 60 * 1000;

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
    private readonly config: ConfigService,
  ) {}

  async createCheckoutSession(
    userId: string,
    orderId: string,
  ): Promise<CheckoutSessionResponseDto> {
    const order = await this.prisma.order.findUnique({
      where: {
        id: orderId,
        userId,
      },
      include: {
        items: {
          orderBy: {
            productId: 'asc',
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictException('Order is not available for payment');
    }

    const payment = await this.getOrCreatePayment(
      order.id,
      order.totalAmount,
      order.currency,
    );

    if (payment.status !== PaymentStatus.PENDING) {
      throw new ConflictException('Payment is no longer pending');
    }

    let sessionId = payment.stripeCheckoutSessionId;

    if (!sessionId) {
      const elapsed = Date.now() - payment.createdAt.getTime();

      if (elapsed >= CHECKOUT_RETRY_WINDOW_MS) {
        throw new ConflictException('Payment requires manual reconciliation');
      }

      const params: Stripe.Checkout.SessionCreateParams = {
        mode: 'payment',

        allowed_payment_method_types: ['card'],

        client_reference_id: order.id,

        line_items: order.items.map((item) => ({
          price_data: {
            currency: order.currency,
            product_data: {
              name: item.productName,
            },
            unit_amount: item.unitAmount,
          },
          quantity: item.quantity,
        })),

        automatic_tax: {
          enabled: false,
        },

        allow_promotion_codes: false,

        metadata: {
          orderId: order.id,
          paymentId: payment.id,
        },

        payment_intent_data: {
          metadata: {
            orderId: order.id,
            paymentId: payment.id,
          },
        },

        success_url:
          `${payment.returnBaseUrl}/success` +
          '?session_id={CHECKOUT_SESSION_ID}',

        cancel_url: `${payment.returnBaseUrl}/cancel`,
      };

      const createdSession = await this.executeStripeRequest(() =>
        this.stripeService.client.checkout.sessions.create(params, {
          idempotencyKey: `checkout:${payment.id}`,
        }),
      );

      this.validateSession(createdSession, payment);

      const updated = await this.prisma.payment.updateMany({
        where: {
          id: payment.id,
          OR: [
            {
              stripeCheckoutSessionId: null,
            },
            {
              stripeCheckoutSessionId: createdSession.id,
            },
          ],
        },
        data: {
          stripeCheckoutSessionId: createdSession.id,
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException('Payment session could not be linked');
      }

      sessionId = createdSession.id;
    }

    const session = await this.executeStripeRequest(() =>
      this.stripeService.client.checkout.sessions.retrieve(sessionId),
    );

    this.validateSession(session, payment);

    if (session.status === 'complete') {
      throw new ConflictException(
        'Checkout is complete and awaiting reconciliation',
      );
    }

    if (session.status === 'expired') {
      throw new ConflictException('Checkout session has expired');
    }

    if (
      session.status !== 'open' ||
      session.payment_status !== 'unpaid' ||
      !session.url
    ) {
      throw new ConflictException('Checkout session is not available');
    }

    return {
      paymentId: payment.id,
      orderId: order.id,
      sessionId: session.id,
      checkoutUrl: session.url,
      amount: payment.amount,
      currency: payment.currency,
      expiresAt: new Date(session.expires_at * 1000),
    };
  }

  async findOne(
    userId: string,
    paymentId: string,
  ): Promise<PaymentResponseDto> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        order: {
          userId,
        },
      },
      select: {
        id: true,
        orderId: true,
        status: true,
        amount: true,
        currency: true,
        stripeCheckoutSessionId: true,
        stripePaymentIntentId: true,
        paidAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }

  private async getOrCreatePayment(
    orderId: string,
    amount: number,
    currency: string,
  ): Promise<Payment> {
    const returnBaseUrl = this.config
      .getOrThrow<string>('STRIPE_RETURN_BASE_URL')
      .replace(/\/+$/, '');

    try {
      return await this.prisma.payment.upsert({
        where: {
          orderId,
        },
        update: {},
        create: {
          orderId,
          amount,
          currency,
          returnBaseUrl,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return this.prisma.payment.findUniqueOrThrow({
          where: {
            orderId,
          },
        });
      }

      throw error;
    }
  }

  private validateSession(
    session: Stripe.Checkout.Session,
    payment: Payment,
  ): void {
    const isValid =
      !session.livemode &&
      session.mode === 'payment' &&
      session.client_reference_id === payment.orderId &&
      session.metadata?.orderId === payment.orderId &&
      session.metadata?.paymentId === payment.id &&
      session.amount_total === payment.amount &&
      session.currency === payment.currency;

    if (!isValid) {
      this.logger.error(`Checkout validation failed for payment ${payment.id}`);

      throw new ServiceUnavailableException(
        'Checkout session could not be verified',
      );
    }
  }

  private async executeStripeRequest<T>(
    operation: () => Promise<T>,
  ): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      const errorName = error instanceof Error ? error.name : 'UnknownError';

      this.logger.error(`Stripe request failed: ${errorName}`);

      throw new ServiceUnavailableException(
        'Payment provider temporarily unavailable',
      );
    }
  }
}
