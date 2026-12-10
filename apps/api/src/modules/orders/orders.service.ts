import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { Prisma, OrderStatus } from '../../generated/prisma/client.js';

import type { CreateOrderDto } from './dto/create-order.dto.js';
import type { QueryOrdersDto } from './dto/query-orders.dto.js';
import type { PaginatedOrdersDto } from './dto/order-response.dto.js';

const ORDER_CURRENCY = 'usd';
const MIN_ORDER_AMOUNT = 50;
const MAX_ORDER_AMOUNT = 99_999_999;

const orderInclude = {
  items: {
    orderBy: {
      productId: 'asc',
    },
  },
} as const satisfies Prisma.OrderInclude;

type OrderWithItems = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrderDto): Promise<OrderWithItems> {
    const requestId = dto.requestId.toLowerCase();

    const items = dto.items.map((item) => ({
      productId: item.productId.toLowerCase(),
      quantity: item.quantity,
    }));

    const productIds = items.map((item) => item.productId);

    if (new Set(productIds).size !== productIds.length) {
      throw new BadRequestException('Duplicate products are not allowed');
    }

    const where = {
      userId_requestId: {
        userId,
        requestId,
      },
    };

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existingOrder = await tx.order.findUnique({
          where,
          include: orderInclude,
        });

        if (existingOrder) {
          return this.resolveExistingOrder(existingOrder, items);
        }

        const products = await tx.product.findMany({
          where: {
            id: {
              in: productIds,
            },
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            unitAmount: true,
            currency: true,
          },
        });

        if (products.length !== productIds.length) {
          throw new BadRequestException('One or more products are unavailable');
        }

        const productMap = new Map(
          products.map((product) => [product.id, product]),
        );

        const orderItems = items.map((item) => {
          const product = productMap.get(item.productId);

          if (!product) {
            throw new BadRequestException('Product unavailable');
          }

          if (product.currency !== ORDER_CURRENCY) {
            throw new BadRequestException('Unsupported product currency');
          }

          if (product.unitAmount <= 0) {
            throw new BadRequestException('Invalid product price');
          }

          return {
            productId: product.id,
            productName: product.name,
            quantity: item.quantity,
            unitAmount: product.unitAmount,
            totalAmount: product.unitAmount * item.quantity,
          };
        });

        const totalAmount = orderItems.reduce(
          (total, item) => total + item.totalAmount,
          0,
        );

        if (
          !Number.isSafeInteger(totalAmount) ||
          totalAmount < MIN_ORDER_AMOUNT ||
          totalAmount > MAX_ORDER_AMOUNT
        ) {
          throw new BadRequestException(
            'Order amount is outside the allowed range',
          );
        }

        return tx.order.create({
          data: {
            userId,
            requestId,
            status: OrderStatus.PENDING,
            currency: ORDER_CURRENCY,
            totalAmount,
            items: {
              create: orderItems,
            },
          },
          include: orderInclude,
        });
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const existingOrder = await this.prisma.order.findUnique({
          where,
          include: orderInclude,
        });

        if (existingOrder) {
          return this.resolveExistingOrder(existingOrder, items);
        }
      }

      throw error;
    }
  }

  async findAll(
    userId: string,
    query: QueryOrdersDto,
  ): Promise<PaginatedOrdersDto> {
    const { page, limit } = query;

    const where: Prisma.OrderWhereInput = {
      userId,
    };

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.order.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          include: orderInclude,
        }),
        this.prisma.order.count({ where }),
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
        hasPreviousPage: page > 1 && total > 0,
      },
    };
  }

  async findOne(userId: string, orderId: string): Promise<OrderWithItems> {
    const order = await this.prisma.order.findUnique({
      where: {
        id: orderId,
        userId,
      },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  private resolveExistingOrder(
    order: OrderWithItems,
    items: CreateOrderDto['items'],
  ): OrderWithItems {
    const quantities = new Map(
      order.items.map((item) => [item.productId, item.quantity]),
    );

    const matches =
      order.items.length === items.length &&
      items.every((item) => quantities.get(item.productId) === item.quantity);

    if (!matches) {
      throw new ConflictException(
        'Request ID was already used with different items',
      );
    }

    return order;
  }
}
