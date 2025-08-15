import { IsString, IsEmail, Matches, IsOptional } from 'class-validator';

export class UpdateVendorDto {
  @IsString()
  @IsOptional()
  firstName?: string;

  @IsString()
  @IsOptional()
  lastName?: string;

  @IsEmail({}, { message: 'Valid email is required' })
  @IsOptional()
  email?: string;

  @IsString()
  @Matches(/^\+?[1-9]\d{1,14}$/, {
    message: 'Invalid phone number format (e.g., +1234567890)',
  })
  @IsOptional()
  phoneNumber?: string;

  @IsString()
  @IsOptional()
  businessName?: string;

  @IsString()
  @IsOptional()
  businessAddress?: string;

  @IsString()
  @IsOptional()
  state?: string;

  @IsString()
  @IsOptional()
  city?: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Invalid postal code format (must be 6 digits, e.g., 382350)',
  })
  @IsOptional()
  postalCode?: string;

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
