import { Controller, Post, Body, ValidationPipe } from '@nestjs/common';
import { AuthService } from './auth.service';
import {
  SignupDto,
  ValidateEmailDto,
  SignupResponseDto,
  ValidateEmailResponseDto,
  LoginDto,
} from './dto/auth.dto';
import { ApiOkResponse, ApiOperation } from '@nestjs/swagger';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('signup')
  @ApiOperation({ summary: 'Signup user and send OTP to email' })
  @ApiOkResponse({ description: 'OTP sent', type: SignupResponseDto })
  async signup(
    @Body(ValidationPipe) signupDto: SignupDto,
  ): Promise<SignupResponseDto> {
    return this.authService.signup(signupDto);
  }

  @Post('validate-email')
  @ApiOperation({ summary: 'Signup user and send OTP to email' })
  @ApiOkResponse({ description: 'OTP sent', type: ValidateEmailResponseDto })
  async validateEmail(
    @Body(ValidationPipe) validateEmailDto: ValidateEmailDto,
  ): Promise<ValidateEmailResponseDto> {
    return this.authService.validateEmail(validateEmailDto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Log in user and send OTP to email' })
  @ApiOkResponse({
    description: 'Log in successfully',
    type: SignupResponseDto,
  })
  async login(
    @Body(ValidationPipe) signupDto: LoginDto,
  ): Promise<ValidateEmailResponseDto> {
    return this.authService.login(signupDto);
  }

  @Post('resend-otp')
  @ApiOperation({ summary: 'Resend OTP to verify email' })
  @ApiOkResponse({ description: 'OTP sent', type: ValidateEmailResponseDto })
  async resendOTP(
    @Body(ValidationPipe) validateEmailDto: SignupDto,
  ): Promise<SignupResponseDto> {
    return this.authService.resendVerificationMail(validateEmailDto);
  }
}
