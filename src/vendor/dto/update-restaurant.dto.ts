import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class UpdateRestaurantDto {
  @IsOptional()
  @IsString()
  @Length(2, 120)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\+?[0-9 ()-]{7,20}$/)
  phone?: string;

  @IsOptional()
  @IsString()
  @Length(5, 250)
  address?: string;
}
