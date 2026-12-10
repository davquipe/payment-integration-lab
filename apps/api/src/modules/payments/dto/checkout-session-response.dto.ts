import { ApiProperty } from '@nestjs/swagger';

export class CheckoutSessionResponseDto {
  @ApiProperty({ format: 'uuid' })
  paymentId!: string;

  @ApiProperty({ format: 'uuid' })
  orderId!: string;

  @ApiProperty({ example: 'cs_test_...' })
  sessionId!: string;

  @ApiProperty({
    example: 'https://checkout.stripe.com/c/pay/cs_test_...',
  })
  checkoutUrl!: string;

  @ApiProperty({ example: 22700 })
  amount!: number;

  @ApiProperty({ example: 'usd' })
  currency!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  expiresAt!: Date;
}
