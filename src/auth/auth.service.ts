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

    if (existingUser)
      throw new ConflictException('User with this email already exists');

    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const user = await this.prisma.user.create({
      data: {
        email,
        password: hashedPassword,
      },
    });
    const { code, referenceId } = await this.otpService.createOtp(email);

    if (
      process.env.SKIP_EMAIL_VERIFICATION === 'true' ||
      signupDto.skipEmailVerification
    ) {
      return {
        message: `User created successfully, your code is ${code}`,
        referenceId,
      };
    }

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
  async resendVerificationMail(signupDto: SignupDto): Promise<any> {
    const { email, password } = signupDto;
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!existingUser)
      throw new ConflictException(
        'No User with this email exists, signup first',
      );

    const success = await bcrypt.compare(password, existingUser.password);
    if (!success) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.oTP.deleteMany({ where: { userEmail: email } });

    const { code, referenceId } = await this.otpService.createOtp(email);

    if (
      process.env.SKIP_EMAIL_VERIFICATION === 'true' ||
      signupDto.skipEmailVerification
    ) {
      return {
        message: `User created successfully, your code is ${code}`,
        referenceId,
      };
    }
    try {
      await this.emailService.sendOtpEmail(email, code, referenceId);
    } catch (error) {
      await this.prisma.oTP.deleteMany({ where: { userEmail: email } });
    }
    return {
      message: 'Verification code sent successfully to your email',
      referenceId,
    };
  }
  async login(signupDto: SignupDto): Promise<any> {
    const { email, password } = signupDto;

    const existingUser = await this.prisma.user.findUnique({
      where: { email, isVerified: true },
    });

    if (!existingUser) {
      throw new ConflictException(
        'No User with this email already exists (or not verified)',
      );
    }

    var success = await bcrypt.compare(password, existingUser.password);
    if (!success) throw new UnauthorizedException('Invalid credentials');

    const payload = {
      sub: existingUser.id,
      email: existingUser.email,
      pubId: existingUser.pubId,
    };
    const accessToken = this.jwtService.sign(payload);

    return {
      message: 'User Logged in successfully.',
      accessToken,
      user: {
        id: existingUser.id,
        pubId: existingUser.pubId,
        email: existingUser.email,
        createdAt: existingUser.createdAt,
      },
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

    await this.prisma.user.update({
      where: { email },
      data: { isVerified: true },
    });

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
