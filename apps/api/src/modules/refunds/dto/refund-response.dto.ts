import { ApiProperty } from '@nestjs/swagger';

import {
  RefundReason,
  RefundStatus,
} from '../../../generated/prisma/client.js';

export class RefundResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  paymentId!: string;

  @ApiProperty({ format: 'uuid' })
  requestedById!: string;

  @ApiProperty({ format: 'uuid' })
  requestId!: string;

  @ApiProperty({
    type: String,
    nullable: true,
  })
  stripeRefundId!: string | null;

  @ApiProperty({ example: 4900 })
  amount!: number;

  @ApiProperty({ example: 'usd' })
  currency!: string;

  @ApiProperty({ enum: RefundReason })
  reason!: RefundReason;

  @ApiProperty({ enum: RefundStatus })
  status!: RefundStatus;

  @ApiProperty({
    type: String,
    nullable: true,
  })
  failureReason!: string | null;

  @ApiProperty()
  version!: number;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  createdAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  updatedAt!: Date;
}

export type RefundFinancialStatus =
  'NOT_REFUNDED' | 'PARTIALLY_REFUNDED' | 'REFUNDED';

export class RefundSummaryDto {
  @ApiProperty({ format: 'uuid' })
  paymentId!: string;

  @ApiProperty({ example: 22700 })
  originalAmount!: number;

  @ApiProperty({ example: 4900 })
  refundedAmount!: number;

  @ApiProperty({ example: 0 })
  reservedAmount!: number;

  @ApiProperty({ example: 17800 })
  availableAmount!: number;

  @ApiProperty({ example: 17800 })
  netAmount!: number;

  @ApiProperty({ example: 'usd' })
  currency!: string;

  @ApiProperty({
    enum: ['NOT_REFUNDED', 'PARTIALLY_REFUNDED', 'REFUNDED'],
  })
  financialStatus!: RefundFinancialStatus;

  @ApiProperty({ type: [RefundResponseDto] })
  refunds!: RefundResponseDto[];
}
