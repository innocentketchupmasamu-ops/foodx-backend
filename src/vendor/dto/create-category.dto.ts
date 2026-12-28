import { IsInt, IsString, Length, Min } from 'class-validator';

export class CreateCategoryDto {
  @IsString()
  @Length(2, 80)
  name!: string;

  @IsInt()
  @Min(0)
  sortOrder = 0;
}
