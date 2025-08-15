import { IsString, MinLength } from 'class-validator';

export class LoginVendorDto {
  @IsString({ message: 'Phone number is required' })
  identifier: string;

  @IsString({ message: 'Password is required' })
  password: string;
}
