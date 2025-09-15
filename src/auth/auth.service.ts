import {
  Injectable,
  ConflictException,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import { OtpService } from './otp.service';
import { EmailService } from './email.service';
import {
  SignupDto,
  ValidateEmailDto,
  SignupResponseDto,
  ValidateEmailResponseDto,
} from './dto/auth.dto';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private otpService: OtpService,
    private emailService: EmailService,
  ) {}

  async signup(signupDto: SignupDto): Promise<SignupResponseDto> {
    const { email, password } = signupDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
      },
    });
    const { code, referenceId } = await this.otpService.createOtp(email);

    try {
      await this.emailService.sendOtpEmail(email, code, referenceId);
    } catch (error) {
      await this.prisma.oTP.deleteMany({ where: { userEmail: email } });
      await this.prisma.user.delete({ where: { id: user.id } });
      throw new BadRequestException(
        'Failed to send verification email. Please try again.',
      );
    }

    return {
      message:
        'User created successfully. Please check your email for the verification code.',
      referenceId,
    };
  }

  async validateEmail(
    validateEmailDto: ValidateEmailDto,
  ): Promise<ValidateEmailResponseDto> {
    const { email, refId, otpCode } = validateEmailDto;

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new BadRequestException('User not found');
    }

    await this.otpService.validateOtp(email, refId, otpCode);

    const payload = {
      sub: user.id,
      email: user.email,
      pubId: user.pubId,
    };
    const accessToken = this.jwtService.sign(payload);

    return {
      message: 'Email verified successfully',
      accessToken,
      user: {
        id: user.id,
        pubId: user.pubId,
        email: user.email,
        createdAt: user.createdAt,
      },
    };
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (user && (await bcrypt.compare(password, user.password))) {
      const { password, ...result } = user;
      return result;
    }
    return null;
  }
}
