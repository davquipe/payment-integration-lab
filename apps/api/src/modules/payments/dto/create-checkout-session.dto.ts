import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CreateCheckoutSessionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Order to be paid',
  })
  @IsUUID('4')
  orderId!: string;
}
