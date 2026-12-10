import { ApiProperty } from '@nestjs/swagger';

import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

import { LoginDto } from './login.dto.js';

export class RegisterDto extends LoginDto {
  @ApiProperty({
    example: 'Demo Customer',
  })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/\S/)
  name!: string;
}
