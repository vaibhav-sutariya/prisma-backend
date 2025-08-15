import { IsString, IsNumber, IsOptional } from 'class-validator';

export class AddServiceDto {
  @IsString({ message: 'Service name is required' })
  name: string;

  @IsNumber({}, { message: 'Price must be a number' })
  @IsOptional()
  price?: number;

  @IsString({ message: 'Next service duration must be a string' })
  @IsOptional()
  nextService?: string;
}
