import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'Current opaque refresh token',
    writeOnly: true,
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  refreshToken!: string;
}
