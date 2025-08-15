import { MailerService } from '@nestjs-modules/mailer';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class MailService {
  constructor(
    private readonly mailerService: MailerService,
    private configService: ConfigService,
  ) {}

  async sendOtpEmail(to: string, otp: string) {
    try {
      await this.mailerService.sendMail({
        to,
        from: this.configService.get<string>('MAILTRAP_SENDER_EMAIL'),
        subject: 'Password Reset OTP',
        template: './otpEmail',
        context: {
          otp,
          logoBase64: '',
        },
        text: `Your one-time password (OTP) for resetting your password is: ${otp}\nThis OTP is valid for 15 minutes.\nIf you did not request this, please ignore this email.`,
      });
    } catch (error) {
      throw new Error(`Failed to send OTP email: ${error.message}`);
    }
  }
}
