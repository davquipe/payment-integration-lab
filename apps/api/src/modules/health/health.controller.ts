import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';

import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { PrismaService } from '../../database/prisma.service.js';

interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  uptime: number;
}

interface ReadinessResponse {
  status: 'ok';
  database: 'connected';
  timestamp: string;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Check API availability' })
  check(): HealthResponse {
    return {
      status: 'ok',
      service: 'payment-api',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Check database availability' })
  async readiness(): Promise<ReadinessResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;

      return {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        status: 'error',
        database: 'disconnected',
      });
    }
  }
}
