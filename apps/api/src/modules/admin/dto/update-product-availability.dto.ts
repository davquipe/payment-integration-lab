import { IsBoolean } from 'class-validator';

export class UpdateProductAvailabilityDto {
  @IsBoolean()
  isActive!: boolean;
}
