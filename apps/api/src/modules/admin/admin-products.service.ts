import { Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import { Prisma } from '../../generated/prisma/client.js';

import type { Product } from '../../generated/prisma/client.js';

import type { QueryAdminProductsDto } from './dto/query-admin-products.dto.js';

interface AdminProductsResponse {
  data: Product[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export type { AdminProductsResponse };

@Injectable()
export class AdminProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryAdminProductsDto): Promise<AdminProductsResponse> {
    const { page, limit, availability } = query;

    const search = query.search?.trim();

    const where: Prisma.ProductWhereInput = {
      currency: 'usd',
    };

    if (availability !== 'all') {
      where.isActive = availability === 'active';
    }

    if (search) {
      where.OR = [
        {
          name: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          slug: {
            contains: search,
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: search,
            mode: 'insensitive',
          },
        },
      ];
    }

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.product.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        }),

        this.prisma.product.count({ where }),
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

  async updateAvailability(id: string, isActive: boolean): Promise<Product> {
    try {
      return await this.prisma.product.update({
        where: {
          id,
          currency: 'usd',
        },
        data: {
          isActive,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Product not found');
      }

      throw error;
    }
  }
}
