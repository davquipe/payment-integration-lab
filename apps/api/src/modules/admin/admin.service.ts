import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import {
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  Prisma,
} from '../../generated/prisma/client.js';

import type { AdminDashboard } from './admin.types.js';

const CURRENCY = 'usd';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(): Promise<AdminDashboard> {
    const [
      orderGroups,
      totalProducts,
      activeProducts,
      successfulPayments,
      pendingCount,
      successfulRefunds,
      recentOrders,
    ] = await this.prisma.$transaction(
      [
        this.prisma.order.groupBy({
          by: ['status'],
          where: {
            currency: CURRENCY,
          },
          _count: {
            _all: true,
          },
        }),

        this.prisma.product.count({
          where: {
            currency: CURRENCY,
          },
        }),

        this.prisma.product.count({
          where: {
            currency: CURRENCY,
            isActive: true,
          },
        }),

        this.prisma.payment.aggregate({
          where: {
            currency: CURRENCY,
            status: PaymentStatus.SUCCEEDED,
          },
          _sum: {
            amount: true,
          },
          _count: {
            _all: true,
          },
        }),

        this.prisma.payment.count({
          where: {
            currency: CURRENCY,
            status: PaymentStatus.PENDING,
          },
        }),

        this.prisma.refund.aggregate({
          where: {
            currency: CURRENCY,
            status: RefundStatus.SUCCEEDED,
            payment: {
              currency: CURRENCY,
              status: PaymentStatus.SUCCEEDED,
            },
          },
          _sum: {
            amount: true,
          },
        }),

        this.prisma.order.findMany({
          where: {
            currency: CURRENCY,
          },
          take: 5,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: {
            id: true,
            status: true,
            totalAmount: true,
            currency: true,
            createdAt: true,
          },
        }),
      ],
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    const byStatus: Record<OrderStatus, number> = {
      PENDING: 0,
      PAID: 0,
      CANCELLED: 0,
      EXPIRED: 0,
    };

    for (const group of orderGroups) {
      byStatus[group.status] = group._count._all;
    }

    const totalOrders = Object.values(byStatus).reduce(
      (total, count) => total + count,
      0,
    );

    const grossAmount = successfulPayments._sum.amount ?? 0;

    const refundedAmount = successfulRefunds._sum.amount ?? 0;

    return {
      currency: CURRENCY,
      generatedAt: new Date(),

      orders: {
        total: totalOrders,
        byStatus,
      },

      products: {
        total: totalProducts,
        active: activeProducts,
        inactive: totalProducts - activeProducts,
      },

      payments: {
        grossAmount,
        refundedAmount,
        netAmount: grossAmount - refundedAmount,
        succeededCount: successfulPayments._count._all,
        pendingCount,
      },

      recentOrders,
    };
  }
}
