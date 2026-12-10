import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { isUUID } from 'class-validator';

import type Stripe from 'stripe';

import { PrismaService } from '../../database/prisma.service.js';

import {
  OrderStatus,
  PaymentStatus,
  Prisma,
} from '../../generated/prisma/client.js';

import { StripeService } from '../payments/stripe.service.js';
import { RefundsService } from '../refunds/refunds.service.js';

interface EventReference {
  id: string;
  type: string;
}

export interface ReconciliationResult {
  paymentId: string;
  orderId: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripeService: StripeService,
    private readonly config: ConfigService,
    private readonly refundsService: RefundsService,
  ) {}

  async handle(rawBody: Buffer, signature: string): Promise<void> {
    const event = this.verifySignature(rawBody, signature);

    if (event.livemode) {
      throw new BadRequestException('Live events are not supported');
    }

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.expired':
        await this.handleCheckoutEvent(event);
        break;

      case 'refund.created':
      case 'refund.updated':
      case 'refund.failed':
        await this.refundsService.handleStripeRefund(event.data.object, {
          id: event.id,
          type: event.type,
        });
        break;

      default:
        this.logger.debug(`Ignored event: ${event.type}`);
    }
  }

  async reconcile(
    userId: string,
    paymentId: string,
  ): Promise<ReconciliationResult> {
    const payment = await this.prisma.payment.findFirst({
      where: {
        id: paymentId,
        order: {
          userId,
        },
      },
    });

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    if (!payment.stripeCheckoutSessionId) {
      throw new ConflictException('Payment has no linked Checkout Session');
    }

    const session = await this.retrieveSession(payment.stripeCheckoutSessionId);

    return this.synchronizePayment(payment.id, session);
  }

  private verifySignature(rawBody: Buffer, signature: string): Stripe.Event {
    const secret = this.config.getOrThrow<string>('STRIPE_WEBHOOK_SECRET');

    try {
      return this.stripeService.client.webhooks.constructEvent(
        rawBody,
        signature,
        secret,
      );
    } catch {
      this.logger.warn('Invalid Stripe webhook signature');

      throw new BadRequestException('Invalid webhook signature');
    }
  }

  private async handleCheckoutEvent(
    event:
      Stripe.CheckoutSessionCompletedEvent | Stripe.CheckoutSessionExpiredEvent,
  ): Promise<void> {
    const processed = await this.prisma.webhookEvent.findUnique({
      where: {
        stripeEventId: event.id,
      },
      select: {
        id: true,
      },
    });

    if (processed) {
      this.logger.debug(`Duplicate event ignored: ${event.id}`);

      return;
    }

    const eventSession = event.data.object;

    const paymentId = eventSession.metadata?.paymentId;

    if (!paymentId || !isUUID(paymentId)) {
      this.logger.warn(`Unrelated Checkout Session: ${eventSession.id}`);

      return;
    }

    const payment = await this.prisma.payment.findUnique({
      where: {
        id: paymentId,
      },
      select: {
        id: true,
      },
    });

    if (!payment) {
      this.logger.warn(`Unknown local payment: ${paymentId}`);

      return;
    }

    const session = await this.retrieveSession(eventSession.id);

    await this.synchronizePayment(paymentId, session, {
      id: event.id,
      type: event.type,
    });

    this.logger.log(`Processed Stripe event: ${event.id}`);
  }

  private async retrieveSession(
    sessionId: string,
  ): Promise<Stripe.Checkout.Session> {
    try {
      return await this.stripeService.client.checkout.sessions.retrieve(
        sessionId,
      );
    } catch {
      this.logger.error(`Unable to retrieve Checkout Session ${sessionId}`);

      throw new ServiceUnavailableException(
        'Unable to verify payment with Stripe',
      );
    }
  }

  private async synchronizePayment(
    paymentId: string,
    session: Stripe.Checkout.Session,
    event?: EventReference,
  ): Promise<ReconciliationResult> {
    const maxAttempts = 3;

    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(
          async (tx) => {
            return this.applySession(tx, paymentId, session, event);
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error: unknown) {
        const isWriteConflict =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034';

        if (!isWriteConflict || attempt >= maxAttempts) {
          throw error;
        }
      }
    }
  }

  private async applySession(
    tx: Prisma.TransactionClient,
    paymentId: string,
    session: Stripe.Checkout.Session,
    event?: EventReference,
  ): Promise<ReconciliationResult> {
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

    const validSession =
      !session.livemode &&
      session.mode === 'payment' &&
      session.metadata?.paymentId === payment.id &&
      session.metadata?.orderId === payment.orderId &&
      session.client_reference_id === payment.orderId &&
      session.amount_total === payment.amount &&
      session.currency === payment.currency &&
      payment.amount === payment.order.totalAmount &&
      payment.currency === payment.order.currency &&
      (payment.stripeCheckoutSessionId === null ||
        payment.stripeCheckoutSessionId === session.id);

    if (!validSession) {
      this.logger.error(`Payment validation failed: ${payment.id}`);

      throw new ConflictException(
        'Checkout Session does not match local payment',
      );
    }

    const result: ReconciliationResult = {
      paymentId: payment.id,
      orderId: payment.orderId,
      paymentStatus: payment.status,
      orderStatus: payment.order.status,
    };

    if (event) {
      const inserted = await tx.webhookEvent.createMany({
        data: [
          {
            stripeEventId: event.id,
            paymentId: payment.id,
            type: event.type,
          },
        ],
        skipDuplicates: true,
      });

      if (inserted.count === 0) {
        return result;
      }
    }

    if (payment.status === PaymentStatus.SUCCEEDED) {
      if (payment.order.status !== OrderStatus.PAID) {
        throw new ConflictException('Inconsistent payment and order status');
      }

      return result;
    }

    if (session.status === 'complete' && session.payment_status === 'paid') {
      const paymentIntentId =
        typeof session.payment_intent === 'string'
          ? session.payment_intent
          : session.payment_intent?.id;

      if (!paymentIntentId) {
        throw new ConflictException('Payment Intent is missing');
      }

      if (
        payment.stripePaymentIntentId !== null &&
        payment.stripePaymentIntentId !== paymentIntentId
      ) {
        throw new ConflictException('Payment Intent does not match');
      }

      if (
        payment.status !== PaymentStatus.PENDING ||
        payment.order.status !== OrderStatus.PENDING
      ) {
        throw new ConflictException('Payment requires manual reconciliation');
      }

      await tx.payment.update({
        where: {
          id: payment.id,
        },
        data: {
          status: PaymentStatus.SUCCEEDED,
          stripeCheckoutSessionId: session.id,
          stripePaymentIntentId: paymentIntentId,
          paidAt: new Date(),
        },
      });

      await tx.order.update({
        where: {
          id: payment.orderId,
        },
        data: {
          status: OrderStatus.PAID,
        },
      });

      return {
        ...result,
        paymentStatus: PaymentStatus.SUCCEEDED,
        orderStatus: OrderStatus.PAID,
      };
    }

    if (
      session.status === 'expired' &&
      session.payment_status === 'unpaid' &&
      payment.status === PaymentStatus.PENDING &&
      payment.order.status === OrderStatus.PENDING
    ) {
      await tx.payment.update({
        where: {
          id: payment.id,
        },
        data: {
          status: PaymentStatus.EXPIRED,
          stripeCheckoutSessionId: session.id,
        },
      });

      await tx.order.update({
        where: {
          id: payment.orderId,
        },
        data: {
          status: OrderStatus.EXPIRED,
        },
      });

      return {
        ...result,
        paymentStatus: PaymentStatus.EXPIRED,
        orderStatus: OrderStatus.EXPIRED,
      };
    }

    return result;
  }
}
