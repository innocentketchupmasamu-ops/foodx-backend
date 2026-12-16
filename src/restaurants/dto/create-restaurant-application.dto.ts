import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class CreateRestaurantApplicationDto {
  @IsString()
  @Length(2, 120)
  businessName!: string;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string;

  @IsString()
  @Matches(/^\+?[0-9 ()-]{7,20}$/)
  contactPhone!: string;

  @IsString()
  @Length(5, 250)
  businessAddress!: string;
}
