import { ApiProperty } from '@nestjs/swagger';

import { IsEnum, IsInt, IsUUID, Max, Min } from 'class-validator';

import { RefundReason } from '../../../generated/prisma/client.js';

export class CreateRefundDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Unique identifier for the refund request',
  })
  @IsUUID('4')
  requestId!: string;

  @ApiProperty({
    example: 4900,
    minimum: 1,
    maximum: 99999999,
    description: 'Refund amount in minor currency units',
  })
  @IsInt()
  @Min(1)
  @Max(99_999_999)
  amount!: number;

  @ApiProperty({
    enum: RefundReason,
    example: RefundReason.requested_by_customer,
  })
  @IsEnum(RefundReason)
  reason!: RefundReason;
}
