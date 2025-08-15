import { IsString, Matches, IsOptional } from 'class-validator';

export class UpdateBusinessDto {
  @IsString({ message: 'Business details token is required' })
  businessDetailsToken: string;

  @IsString({ message: 'Business name is required' })
  businessName: string;

  @IsString({ message: 'Business address is required' })
  businessAddress: string;

  @IsString({ message: 'State is required' })
  state: string;

  @IsString({ message: 'City is required' })
  city: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Invalid postal code format (must be 6 digits, e.g., 382350)',
  })
  postalCode: string;

  @IsString()
  @Matches(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, {
    message: 'Invalid GST number format (e.g., 27AAAAA0000B1Z5)',
  })
  @IsOptional()
  gstNumber?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}
