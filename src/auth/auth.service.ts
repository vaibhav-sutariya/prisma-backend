import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { S3Service } from '../common/s3.service';
import { MailService } from '../common/mail.service';
import { UtilsService } from '../common/utils.service';
import { CreateVendorDto } from './dto/create-vendor.dto';
import { LoginVendorDto } from './dto/login-vendor.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResendOtpDto } from './dto/resend-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { UpdateVendorDto } from './dto/update-vendor.dto';
import { SelectServicesDto } from './dto/select-services.dto';
import { AddServiceDto } from './dto/add-service.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutVendorDto } from './dto/logout-vendor.dto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from '../common/logger.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private s3Service: S3Service,
    private mailService: MailService,
    private utilsService: UtilsService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private logger: LoggerService,
  ) {}

  async register(createVendorDto: CreateVendorDto) {
    const existingVendor = await this.prisma.vendor.findFirst({
      where: {
        phoneNumber: createVendorDto.phoneNumber,
      },
    });
    if (existingVendor) {
      throw new BadRequestException(
        'Vendor with this phone number already exists',
      );
    }

    const hashedPassword = await bcrypt.hash(createVendorDto.password, 10);
    const businessDetailsToken = crypto.randomBytes(32).toString('hex');
    const businessDetailsTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(businessDetailsToken)
      .digest('hex');

    const vendor = await this.prisma.vendor.create({
      data: {
        firstName: createVendorDto.firstName,
        lastName: createVendorDto.lastName,
        phoneNumber: createVendorDto.phoneNumber,
        password: hashedPassword,
        createdById: null,
        updatedById: null,
      },
    });

    await this.prisma.vendor.update({
      where: { id: vendor.id },
      data: { createdById: vendor.id, updatedById: vendor.id },
    });

    await this.prisma.token.create({
      data: {
        vendorId: vendor.id,
        type: 'business_details',
        token: businessDetailsTokenHash,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      },
    });

    return {
      message: 'Vendor registered successfully. Please add business details.',
      businessDetailsToken,
      data: vendor,
    };
  }

  async updateBusiness(
    updateBusinessDto: UpdateBusinessDto,
    file?: Express.Multer.File,
  ) {
    const businessDetailsTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(updateBusinessDto.businessDetailsToken)
      .digest('hex');

    const token = await this.prisma.token.findFirst({
      where: {
        type: 'business_details',
        token: businessDetailsTokenHash,
        expiresAt: { gt: new Date() },
      },
      include: { vendor: true },
    });

    if (!token || !token.vendor) {
      throw new BadRequestException(
        'Invalid or expired business details token',
      );
    }

    const vendor = token.vendor;
    let imageData = vendor.image;
    let presignedUrl: string | null = null;

    if (file) {
      const result = await this.s3Service.saveFile(file);
      imageData = result.key;
      if (this.configService.get<string>('STORAGE_TYPE') === 's3') {
        presignedUrl = result.presignedUrl;
      }
    }

    const updatedVendor = await this.prisma.vendor.update({
      where: { id: vendor.id },
      data: {
        businessName: updateBusinessDto.businessName,
        businessAddress: updateBusinessDto.businessAddress,
        state: updateBusinessDto.state,
        city: updateBusinessDto.city,
        postalCode: updateBusinessDto.postalCode,
        gstNumber: updateBusinessDto.gstNumber,
        notes: updateBusinessDto.notes,
        image: imageData,
        updatedById: vendor.id,
      },
    });

    return {
      message: 'Business details updated successfully. Please select services.',
      businessDetailsToken: updateBusinessDto.businessDetailsToken,
      presignedUrl,
      data: updatedVendor,
    };
  }

  async selectServices(selectServicesDto: SelectServicesDto) {
    const businessDetailsTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(selectServicesDto.businessDetailsToken)
      .digest('hex');

    const token = await this.prisma.token.findFirst({
      where: {
        type: 'business_details',
        token: businessDetailsTokenHash,
        expiresAt: { gt: new Date() },
      },
      include: { vendor: true },
    });

    if (!token || !token.vendor) {
      throw new BadRequestException(
        'Invalid or expired business details token',
      );
    }

    const vendorId = token.vendor.id;
    const { serviceIds, servicePrices, serviceDurations } = selectServicesDto;

    const standardServices = await this.prisma.service.findMany({
      where: { id: { in: serviceIds } },
    });

    const customServices = await this.prisma.vendorServices.findMany({
      where: {
        id: { in: serviceIds },
        isCustom: true,
        vendorId,
      },
    });

    const customServiceIds = new Set(customServices.map((s) => s.id));
    if (customServiceIds.size !== customServices.length) {
      throw new BadRequestException('Duplicate custom service IDs');
    }

    const allServicesMap = new Map<string, any>();
    standardServices.forEach((s) =>
      allServicesMap.set(s.id, {
        id: s.id,
        name: s.name,
        price: s.price,
        icon: s.icon,
        nextService: s.nextService,
        isCustom: false,
        serviceId: s.id,
      }),
    );
    customServices.forEach((s) =>
      allServicesMap.set(s.id, {
        id: s.id,
        name: s.name,
        price: s.price,
        nextService: s.nextService,
        isCustom: true,
        serviceId: null,
      }),
    );

    const requestedServiceIds = new Set(serviceIds);
    const foundServiceIds = new Set(allServicesMap.keys());
    const invalidIds = [...requestedServiceIds].filter(
      (id) => !foundServiceIds.has(id),
    );
    if (invalidIds.length > 0) {
      throw new BadRequestException('Contains invalid service IDs');
    }

    const existingVendorServices = await this.prisma.vendorServices.findMany({
      where: { vendorId },
    });
    const existingServiceIds = new Set(
      existingVendorServices.map((vs) => (vs.isCustom ? vs.id : vs.serviceId)),
    );

    const newServiceIds = [...requestedServiceIds].filter(
      (id) => !existingServiceIds.has(id),
    );

    const vendorServicesData = await Promise.all(
      newServiceIds.map(async (serviceId, index) => {
        const source = allServicesMap.get(serviceId);
        let customPrice = source.price;
        if (
          servicePrices &&
          index < servicePrices.length &&
          servicePrices[index] !== undefined &&
          servicePrices[index] !== null
        ) {
          customPrice = Number(servicePrices[index]);
          if (isNaN(customPrice)) {
            throw new BadRequestException('Invalid price');
          }
        }

        let customDuration = source.nextService;
        if (
          serviceDurations &&
          index < serviceDurations.length &&
          serviceDurations[index] !== undefined &&
          serviceDurations[index] !== null
        ) {
          customDuration = serviceDurations[index];
        }

        return {
          id: uuidv4(),
          vendorId,
          serviceId: source.serviceId,
          name: source.name,
          icon: source.icon || null,
          price: customPrice,
          nextService: customDuration,
          isCustom: source.isCustom,
          createdBy: vendorId,
          createdAt: new Date(),
        };
      }),
    );

    if (vendorServicesData.length > 0) {
      await this.prisma.vendorServices.createMany({
        data: vendorServicesData,
      });
    }

    const vendorServices = await this.prisma.vendorServices.findMany({
      where: {
        vendorId,
        OR: [
          { id: { in: serviceIds }, isCustom: true },
          { serviceId: { in: serviceIds }, isCustom: false },
        ],
      },
      include: { service: true },
    });

    await this.prisma.token.delete({ where: { id: token.id } });

    return {
      message:
        'Business registration completed successfully. Please login now.',
      data: vendorServices,
    };
  }

  async addService(vendorId: string, addServiceDto: AddServiceDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new UnauthorizedException('Vendor not found');
    }

    const newService = await this.prisma.vendorServices.create({
      data: {
        id: uuidv4(),
        vendorId,
        name: addServiceDto.name,
        price: addServiceDto.price || 236,
        nextService: addServiceDto.nextService || '3 Months',
        isCustom: true,
        createdBy: vendorId,
      },
    });

    return { message: 'Service added successfully', data: newService };
  }

  async getVendorServices(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    const vendorServices = await this.prisma.vendorServices.findMany({
      where: { vendorId },
      include: { service: true },
      orderBy: { createdAt: 'desc' },
    });

    return {
      message: 'Vendor services retrieved successfully',
      data: vendorServices,
    };
  }

  async login(loginVendorDto: LoginVendorDto) {
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
      loginVendorDto.identifier,
    );
    const whereClause = isEmail
      ? { email: loginVendorDto.identifier }
      : { phoneNumber: loginVendorDto.identifier };

    const vendor = await this.prisma.vendor.findFirst({ where: whereClause });
    if (!vendor) {
      throw new BadRequestException('User not found with this identifier');
    }

    const isPasswordValid = await bcrypt.compare(
      loginVendorDto.password,
      vendor.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Invalid password');
    }

    const accessToken = this.jwtService.sign({ id: vendor.id });
    const refreshToken = crypto.randomBytes(32).toString('hex');
    const refreshTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('REFRESH_TOKEN_SECRET') ?? '',
      )
      .update(refreshToken)
      .digest('hex');

    await this.prisma.token.create({
      data: {
        vendorId: vendor.id,
        type: 'refresh_token',
        token: refreshTokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    return { accessToken, refreshToken, data: vendor };
  }

  async refreshToken(refreshTokenDto: RefreshTokenDto) {
    const refreshTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('REFRESH_TOKEN_SECRET') ?? '',
      )
      .update(refreshTokenDto.refreshToken)
      .digest('hex');

    const token = await this.prisma.token.findFirst({
      where: {
        type: 'refresh_token',
        token: refreshTokenHash,
        expiresAt: { gt: new Date() },
        revoked: false,
      },
      include: { vendor: true },
    });

    if (!token || !token.vendor) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const accessToken = this.jwtService.sign(
      { id: token.vendor.id },
      { expiresIn: '15m' },
    );

    await this.prisma.token.update({
      where: { id: token.id },
      data: { revoked: true },
    });

    const newRefreshToken = crypto.randomBytes(32).toString('hex');
    const newRefreshTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('REFRESH_TOKEN_SECRET') ?? '',
      )
      .update(newRefreshToken)
      .digest('hex');

    await this.prisma.token.create({
      data: {
        vendorId: token.vendor.id,
        type: 'refresh_token',
        token: newRefreshTokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken: newRefreshToken };
  }

  async logout(vendorId: string, logoutVendorDto: LogoutVendorDto) {
    if (!vendorId) {
      throw new UnauthorizedException('Invalid vendor data');
    }

    if (logoutVendorDto.refreshToken) {
      const refreshTokenHash = crypto
        .createHmac(
          'sha256',
          this.configService.get<string>('REFRESH_TOKEN_SECRET') ?? '',
        )
        .update(logoutVendorDto.refreshToken)
        .digest('hex');

      await this.prisma.token.updateMany({
        where: {
          vendorId,
          type: 'refresh_token',
          token: refreshTokenHash,
        },
        data: { revoked: true },
      });
    } else {
      await this.prisma.token.updateMany({
        where: {
          vendorId,
          type: 'refresh_token',
        },
        data: { revoked: true },
      });
    }

    return { message: 'Logged out successfully' };
  }

  async updateVendor(
    vendorId: string,
    updateVendorDto: UpdateVendorDto,
    file?: Express.Multer.File,
  ) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    let imageData = vendor.image;
    let presignedUrl: string | null = null;

    if (file) {
      const result = await this.s3Service.saveFile(file);
      imageData = result.key;
      if (this.configService.get<string>('STORAGE_TYPE') === 's3') {
        presignedUrl = result.presignedUrl;
      }
    }

    const updatedVendor = await this.prisma.vendor.update({
      where: { id: vendorId },
      data: {
        ...updateVendorDto,
        image: imageData,
        updatedById: vendorId,
      },
      include: { vendorServices: { orderBy: { createdAt: 'desc' } } },
    });

    return {
      message: 'Vendor updated successfully',
      presignedUrl,
      data: updatedVendor,
    };
  }

  async deleteVendor(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    await this.prisma.vendor.delete({
      where: { id: vendorId },
    });

    return { message: 'Vendor deleted successfully' };
  }

  async forgotPassword(forgotPasswordDto: ForgotPasswordDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { email: forgotPasswordDto.email },
    });
    if (!vendor) {
      throw new BadRequestException('User not found');
    }

    const otp = this.utilsService.generateOtp();
    const otpHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(otp)
      .digest('hex');

    await this.prisma.token.create({
      data: {
        vendorId: vendor.id,
        type: 'reset_otp',
        token: otpHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000), // 15 minutes
      },
    });

    await this.mailService.sendOtpEmail(vendor.email ?? '', otp);

    return { message: 'OTP sent to your email' };
  }

  async resendOtp(resendOtpDto: ResendOtpDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { email: resendOtpDto.email },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    const recentOtps = await this.prisma.token.count({
      where: {
        vendorId: vendor.id,
        type: 'reset_otp',
        createdAt: { gte: fifteenMinutesAgo },
      },
    });

    if (recentOtps >= 3) {
      throw new BadRequestException(
        'Too many OTP requests. Please try again later.',
      );
    }

    await this.prisma.token.updateMany({
      where: {
        vendorId: vendor.id,
        type: 'reset_otp',
        expiresAt: { gt: new Date() },
        revoked: false,
      },
      data: { revoked: true },
    });

    const otp = this.utilsService.generateOtp();
    const otpHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(otp)
      .digest('hex');

    await this.prisma.token.create({
      data: {
        vendorId: vendor.id,
        type: 'reset_otp',
        token: otpHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    await this.mailService.sendOtpEmail(vendor.email ?? '', otp);
    return { message: 'New OTP sent to your email' };
  }

  async verifyOtp(verifyOtpDto: VerifyOtpDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { email: verifyOtpDto.email },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    const otpHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(verifyOtpDto.otp)
      .digest('hex');

    const token = await this.prisma.token.findFirst({
      where: {
        vendorId: vendor.id,
        type: 'reset_otp',
        token: otpHash,
        expiresAt: { gt: new Date() },
        revoked: false,
      },
    });

    if (!token) {
      throw new BadRequestException('Invalid or expired OTP');
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(resetToken)
      .digest('hex');

    await this.prisma.token.create({
      data: {
        vendorId: vendor.id,
        type: 'reset_password',
        token: resetTokenHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
      },
    });

    await this.prisma.token.update({
      where: { id: token.id },
      data: { revoked: true },
    });

    return { message: 'OTP verified successfully', resetToken };
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto) {
    const resetTokenHash = crypto
      .createHmac(
        'sha256',
        this.configService.get<string>('RESET_TOKEN_SECRET') ?? '',
      )
      .update(resetPasswordDto.token)
      .digest('hex');

    const token = await this.prisma.token.findFirst({
      where: {
        type: 'reset_password',
        token: resetTokenHash,
        expiresAt: { gt: new Date() },
        revoked: false,
      },
      include: { vendor: true },
    });

    if (!token || !token.vendor) {
      throw new BadRequestException('Invalid or expired reset token');
    }

    const hashedPassword = await bcrypt.hash(resetPasswordDto.password, 10);
    await this.prisma.vendor.update({
      where: { id: token.vendor.id },
      data: { password: hashedPassword },
    });

    await this.prisma.token.updateMany({
      where: {
        vendorId: token.vendor.id,
        type: { in: ['reset_password', 'reset_otp', 'refresh_token'] },
      },
      data: { revoked: true },
    });

    await this.prisma.token.delete({ where: { id: token.id } });

    return { message: 'Password reset successfully' };
  }

  async changePassword(vendorId: string, changePasswordDto: ChangePasswordDto) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    const isPasswordValid = await bcrypt.compare(
      changePasswordDto.currentPassword,
      vendor.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    const hashedPassword = await bcrypt.hash(changePasswordDto.newPassword, 10);
    await this.prisma.vendor.update({
      where: { id: vendorId },
      data: { password: hashedPassword, updatedById: vendorId },
    });

    await this.prisma.token.updateMany({
      where: {
        vendorId,
        type: 'refresh_token',
      },
      data: { revoked: true },
    });

    return { message: 'Password changed successfully' };
  }

  async getVendorProfile(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      include: { vendorServices: { orderBy: { createdAt: 'desc' } } },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    return { message: 'Vendor profile fetched successfully', data: vendor };
  }

  async getImageUrl(vendorId: string) {
    const vendor = await this.prisma.vendor.findUnique({
      where: { id: vendorId },
      select: { id: true, image: true },
    });
    if (!vendor) {
      throw new BadRequestException('Vendor not found');
    }

    let imageUrl: string | null = null;
    if (
      this.configService.get<string>('STORAGE_TYPE') === 's3' &&
      vendor.image
    ) {
      imageUrl = await this.s3Service.getPresignedUrl(vendor.image);
    } else if (vendor.image) {
      imageUrl = `${this.configService.get<string>('BASE_URL')}${vendor.image}`;
    }

    return { message: 'Image URL retrieved successfully', data: imageUrl };
  }
}
