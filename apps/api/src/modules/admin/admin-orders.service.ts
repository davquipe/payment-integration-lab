import { Injectable, NotFoundException } from '@nestjs/common';

import { isUUID } from 'class-validator';

import { PrismaService } from '../../database/prisma.service.js';

import { Prisma } from '../../generated/prisma/client.js';

import type { QueryAdminOrdersDto } from './dto/query-admin-orders.dto.js';

const customerSelect = {
  id: true,
  name: true,
  email: true,
} as const satisfies Prisma.UserSelect;

const paymentSelect = {
  id: true,
  status: true,
  amount: true,
  currency: true,
  paidAt: true,
  stripeCheckoutSessionId: true,
  stripePaymentIntentId: true,
} as const satisfies Prisma.PaymentSelect;

const orderListSelect = {
  id: true,
  status: true,
  totalAmount: true,
  currency: true,
  createdAt: true,
  user: {
    select: customerSelect,
  },
  payment: {
    select: {
      id: true,
      status: true,
    },
  },
  _count: {
    select: {
      items: true,
    },
  },
} as const satisfies Prisma.OrderSelect;

const orderDetailsInclude = {
  items: true,
  user: {
    select: customerSelect,
  },
  payment: {
    select: paymentSelect,
  },
} as const satisfies Prisma.OrderInclude;

type AdminOrderListItem = Prisma.OrderGetPayload<{
  select: typeof orderListSelect;
}>;

type AdminOrderRecord = Prisma.OrderGetPayload<{
  include: typeof orderDetailsInclude;
}>;

export interface AdminOrdersResponse {
  data: AdminOrderListItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface AdminOrderDetails {
  order: Omit<AdminOrderRecord, 'user' | 'payment'>;
  customer: AdminOrderRecord['user'];
  payment: AdminOrderRecord['payment'];
}

@Injectable()
export class AdminOrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryAdminOrdersDto): Promise<AdminOrdersResponse> {
    const { page, limit, status } = query;

    const search = query.search?.trim();

    const where: Prisma.OrderWhereInput = {
      currency: 'usd',
    };

    if (status !== 'all') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        {
          user: {
            is: {
              name: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        },
        {
          user: {
            is: {
              email: {
                contains: search,
                mode: 'insensitive',
              },
            },
          },
        },
      ];

      if (isUUID(search, '4')) {
        where.OR.push({
          id: search,
        });
      }
    }

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.order.findMany({
          where,
          select: orderListSelect,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),

        this.prisma.order.count({
          where,
        }),
      ],
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(id: string): Promise<AdminOrderDetails> {
    const record = await this.prisma.$transaction(
      (tx) =>
        tx.order.findUnique({
          where: {
            id,
            currency: 'usd',
          },
          include: orderDetailsInclude,
        }),
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      },
    );

    if (!record) {
      throw new NotFoundException('Order not found');
    }

    const { user, payment, ...order } = record;

    return {
      order,
      customer: user,
      payment,
    };
  }
}
