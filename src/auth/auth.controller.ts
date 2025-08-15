import {
  Controller,
  Post,
  Body,
  UsePipes,
  ValidationPipe,
  UseInterceptors,
  UploadedFile,
  Patch,
  UseGuards,
  Request,
  Delete,
  Get,
  Param,
  ForbiddenException,
  Put,
} from '@nestjs/common';
import { AuthService } from './auth.service';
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
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { Throttle } from '@nestjs/throttler';

@Controller('api/vendors')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UsePipes(new ValidationPipe({ transform: true }))
  register(@Body() createVendorDto: CreateVendorDto) {
    return this.authService.register(createVendorDto);
  }

  @Post('update-business')
  @UseInterceptors(FileInterceptor('file'))
  @UsePipes(new ValidationPipe({ transform: true }))
  updateBusiness(
    @Body() updateBusinessDto: UpdateBusinessDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    return this.authService.updateBusiness(updateBusinessDto, file);
  }

  @Post('select-services')
  @UsePipes(new ValidationPipe({ transform: true }))
  selectServices(@Body() selectServicesDto: SelectServicesDto) {
    return this.authService.selectServices(selectServicesDto);
  }

  @Post('add-service')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe({ transform: true }))
  addService(@Request() req, @Body() addServiceDto: AddServiceDto) {
    return this.authService.addService(req.user.id, addServiceDto);
  }

  @Get('vendor-services')
  @UseGuards(AuthGuard('jwt'))
  getVendorServices(@Request() req) {
    return this.authService.getVendorServices(req.user.id);
  }

  @Get('get-vendor-profile')
  @UseGuards(AuthGuard('jwt'))
  getVendorProfile(@Request() req) {
    return this.authService.getVendorProfile(req.user.id);
  }

  @Get('get-image-url')
  @UseGuards(AuthGuard('jwt'))
  getImageUrl(@Request() req) {
    return this.authService.getImageUrl(req.user.id);
  }

  @Post('login')
  @UsePipes(new ValidationPipe({ transform: true }))
  login(@Body() loginVendorDto: LoginVendorDto) {
    return this.authService.login(loginVendorDto);
  }

  @Post('refresh-token')
  @UsePipes(new ValidationPipe({ transform: true }))
  refreshToken(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe({ transform: true }))
  logout(@Request() req, @Body() logoutVendorDto: LogoutVendorDto) {
    return this.authService.logout(req.user.id, logoutVendorDto);
  }

  @Put('update/:id')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(FileInterceptor('file'))
  @UsePipes(new ValidationPipe({ transform: true }))
  updateVendor(
    @Request() req,
    @Param('id') id: string,
    @Body() updateVendorDto: UpdateVendorDto,
    @UploadedFile() file?: Express.Multer.File,
  ) {
    if (id !== req.user.id) {
      throw new ForbiddenException('Unauthorized: Cannot update other vendors');
    }
    return this.authService.updateVendor(id, updateVendorDto, file);
  }

  @Delete('delete/:id')
  @UseGuards(AuthGuard('jwt'))
  deleteVendor(@Request() req, @Param('id') id: string) {
    if (id !== req.user.id) {
      throw new ForbiddenException('Unauthorized: Cannot delete other vendors');
    }
    return this.authService.deleteVendor(id);
  }

  @Post('forgot-password')
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  @UsePipes(new ValidationPipe({ transform: true }))
  forgotPassword(@Body() forgotPasswordDto: ForgotPasswordDto) {
    return this.authService.forgotPassword(forgotPasswordDto);
  }

  @Post('resend-otp')
  @Throttle({ default: { limit: 5, ttl: 15 * 60 * 1000 } })
  @UsePipes(new ValidationPipe({ transform: true }))
  resendOtp(@Body() resendOtpDto: ResendOtpDto) {
    return this.authService.resendOtp(resendOtpDto);
  }

  @Post('verify-otp')
  @UsePipes(new ValidationPipe({ transform: true }))
  verifyOtp(@Body() verifyOtpDto: VerifyOtpDto) {
    return this.authService.verifyOtp(verifyOtpDto);
  }

  @Post('reset-password')
  @UsePipes(new ValidationPipe({ transform: true }))
  resetPassword(@Body() resetPasswordDto: ResetPasswordDto) {
    return this.authService.resetPassword(resetPasswordDto);
  }

  @Post('change-password')
  @UseGuards(AuthGuard('jwt'))
  @UsePipes(new ValidationPipe({ transform: true }))
  changePassword(@Request() req, @Body() changePasswordDto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.id, changePasswordDto);
  }
}
