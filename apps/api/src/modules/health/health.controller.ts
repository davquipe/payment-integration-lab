import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
  uptime: number;
}

@ApiTags('Health')
@Controller('health')
export class HealthController {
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
}
