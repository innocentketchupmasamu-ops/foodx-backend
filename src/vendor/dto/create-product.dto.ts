import { IsInt, IsOptional, IsString, IsUrl, Length, Min } from 'class-validator';

export class CreateProductDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  description?: string;

  @IsInt()
  @Min(1)
  priceNgwee!: number;

  @IsOptional()
  @IsUrl({ require_protocol: true })
  imageUrl?: string;

  @IsInt()
  @Min(1)
  categoryId!: number;
}
