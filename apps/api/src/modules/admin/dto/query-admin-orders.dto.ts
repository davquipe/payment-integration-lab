import { Type } from 'class-transformer';

import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export type AdminOrderStatus =
  'all' | 'PENDING' | 'PAID' | 'CANCELLED' | 'EXPIRED';

export class QueryAdminOrdersDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  page = 1;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 10;

  @IsOptional()
  @IsString()
  @MaxLength(254)
  search?: string;

  @IsIn(['all', 'PENDING', 'PAID', 'CANCELLED', 'EXPIRED'])
  status: AdminOrderStatus = 'all';
}
