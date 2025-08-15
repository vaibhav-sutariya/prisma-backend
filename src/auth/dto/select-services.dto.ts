import { IsArray, IsString, IsNumber, IsOptional } from 'class-validator';

export class SelectServicesDto {
  @IsString({ message: 'Business details token is required' })
  businessDetailsToken: string;

  @IsArray({ message: 'Service IDs must be an array' })
  @IsString({ each: true, message: 'Each service ID must be a string' })
  serviceIds: string[];

  @IsArray({ message: 'Service prices must be an array' })
  @IsNumber({}, { each: true, message: 'Each price must be a number' })
  @IsOptional()
  servicePrices?: number[];

  @IsArray({ message: 'Service durations must be an array' })
  @IsString({ each: true, message: 'Each duration must be a string' })
  @IsOptional()
  serviceDurations?: string[];
}
