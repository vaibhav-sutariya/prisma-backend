import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PrismaService } from 'src/prisma/prisma.service';
import { S3Service } from 'src/common/s3.service';
import { MailService } from 'src/common/mail.service';
import { UtilsService } from 'src/common/utils.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailerModule } from '@nestjs-modules/mailer';
import { EjsAdapter } from '@nestjs-modules/mailer/dist/adapters/ejs.adapter';
import { join } from 'path';
import { JwtStrategy } from './jwt.strategy';
import { LoggerService } from 'src/common/logger.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: process.env.JWT_SECRET,
        signOptions: { expiresIn: '30d' },
      }),
    }),
    MailerModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        transport: {
          host: configService.get<string>(
            'MAILTRAP_HOST',
            'sandbox.smtp.mailtrap.io',
          ),
          port: configService.get<number>('MAILTRAP_PORT', 2525),
          auth: {
            user: configService.get<string>('MAILTRAP_TOKEN'),
            pass: configService.get<string>('MAILTRAP_TOKEN'),
          },
        },
        defaults: {
          from: `"Vendox Team" <${configService.get<string>('MAILTRAP_SENDER_EMAIL')}>`,
        },
        template: {
          dir: join(__dirname, '../templates'),
          adapter: new EjsAdapter(),
          options: { strict: false },
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PrismaService,
    S3Service,
    MailService,
    UtilsService,
    JwtStrategy,
    LoggerService,
  ],
})
export class AuthModule {}
