import { IsIn, IsOptional, IsString, Length } from 'class-validator';

export class ReviewApplicationDto {
  @IsIn(['APPROVED', 'REJECTED'])
  status!: 'APPROVED' | 'REJECTED';

  @IsOptional()
  @IsString()
  @Length(0, 1000)
  reviewNotes?: string;
}
