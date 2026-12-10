import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProductDto {
  @ApiProperty({
    example: 'USB-C Charger',
    minLength: 3,
    maxLength: 150,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  @Matches(/\S/)
  name!: string;

  @ApiProperty({
    example: 'usb-c-charger',
    maxLength: 150,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug!: string;

  @ApiProperty({
    example: 'Compact USB-C charger with 65W power delivery.',
  })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  @Matches(/\S/)
  description!: string;

  @ApiProperty({
    example: 4990,
    minimum: 1,
    maximum: 99999999,
    description: 'Price in the smallest currency unit',
  })
  @IsInt()
  @Min(1)
  @Max(99999999)
  unitAmount!: number;
}
