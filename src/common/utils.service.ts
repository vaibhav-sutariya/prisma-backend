import { Injectable } from '@nestjs/common';
import { LoggerService } from './logger.service';

@Injectable()
export class UtilsService {
  constructor(private logger: LoggerService) {}

  generateOtp(): string {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    this.logger.log(`Generated OTP: ${otp}`, 'UtilsService');
    return otp;
  }
}
