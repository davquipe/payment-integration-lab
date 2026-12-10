import { Controller, Get, Header, UseGuards } from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';

import { RolesGuard } from '../../common/guards/roles.guard.js';

import { Roles } from '../../common/decorators/roles.decorator.js';

import { Role } from '../../generated/prisma/client.js';

import { AdminService } from './admin.service.js';

import type { AdminDashboard } from './admin.types.js';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Retrieve administrative dashboard metrics',
  })
  @ApiOkResponse()
  @ApiUnauthorizedResponse()
  @ApiForbiddenResponse()
  getDashboard(): Promise<AdminDashboard> {
    return this.adminService.getDashboard();
  }
}
