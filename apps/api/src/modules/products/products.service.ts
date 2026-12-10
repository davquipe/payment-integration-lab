import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';

import type { Product } from '../../generated/prisma/client.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';
import type { QueryProductsDto } from './dto/query-products.dto.js';
import type { PaginatedProductsDto } from './dto/product-response.dto.js';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryProductsDto): Promise<PaginatedProductsDto> {
    const { page, limit, search } = query;
    const skip = (page - 1) * limit;
    const term = search?.trim();

    const where: Prisma.ProductWhereInput = {
      isActive: true,
      ...(term
        ? {
            OR: [
              {
                name: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: term,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction(
      [
        this.prisma.product.findMany({
          where,
          skip,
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
        hasPreviousPage: page > 1 && total > 0,
      },
    };
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.prisma.product.findUnique({
      where: {
        id,
        isActive: true,
      },
    });

    if (!product) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  async create(dto: CreateProductDto): Promise<Product> {
    try {
      return await this.prisma.product.create({
        data: dto,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async update(id: string, dto: UpdateProductDto): Promise<Product> {
    if (Object.values(dto).every((value) => value === undefined)) {
      throw new BadRequestException('At least one property is required');
    }

    try {
      return await this.prisma.product.update({
        where: {
          id,
          isActive: true,
        },
        data: dto,
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.product.update({
        where: { id },
        data: {
          isActive: false,
        },
      });
    } catch (error: unknown) {
      this.handleDatabaseError(error);
    }
  }

  private handleDatabaseError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      switch (error.code) {
        case 'P2002':
          throw new ConflictException(
            'A product with this slug already exists',
          );

        case 'P2025':
          throw new NotFoundException('Product not found');
      }
    }

    throw error;
  }
}
