import { ApiProperty, OmitType } from '@nestjs/swagger';

import { Role } from '../../../generated/prisma/client.js';

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ format: 'email' })
  email!: string;

  @ApiProperty({ enum: Role })
  role!: Role;

  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  createdAt!: Date;
}

export class AuthResponseDto {
  @ApiProperty({
    type: String,
    format: 'date-time',
  })
  refreshExpiresAt!: Date;

  @ApiProperty()
  accessToken!: string;

  @ApiProperty()
  refreshToken!: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType!: 'Bearer';

  @ApiProperty({ example: 900 })
  expiresIn!: number;

  @ApiProperty({ type: UserResponseDto })
  user!: UserResponseDto;
}

export class BrowserAuthResponseDto extends OmitType(AuthResponseDto, [
  'refreshToken',
  'refreshExpiresAt',
] as const) {}
