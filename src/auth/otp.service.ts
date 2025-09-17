import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class OtpService {
  constructor(private prisma: PrismaService) {}

  generateOtpCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  generateReferenceId(): string {
    return uuidv4();
  }

  async createOtp(
    email: string,
  ): Promise<{ code: string; referenceId: string }> {
    const code = this.generateOtpCode();
    const referenceId = this.generateReferenceId();
    const expiry = new Date();
    expiry.setMinutes(
      expiry.getMinutes() + parseInt(process.env.OTP_EXPIRY_MIN!),
    );

    await this.prisma.oTP.deleteMany({
      where: { userEmail: email },
    });

    await this.prisma.oTP.create({
      data: {
        code,
        expiry,
        userEmail: email,
        referenceId,
      },
    });

    return { code, referenceId };
  }

  async validateOtp(
    email: string,
    refId: string,
    otpCode: string,
  ): Promise<boolean> {
    const otpRecord = await this.prisma.oTP.findUnique({
      where: { userEmail: email },
    });

    if (!otpRecord) {
      throw new BadRequestException('OTP not found');
    }

    if (new Date() > otpRecord.expiry) {
      await this.prisma.oTP.delete({
        where: { userEmail: email },
      });
      throw new BadRequestException('OTP has expired');
    }

    if (otpRecord.code !== otpCode) {
      throw new BadRequestException('Invalid OTP code');
    }

    await this.prisma.oTP.delete({
      where: { userEmail: email },
    });

    return true;
  }
}
