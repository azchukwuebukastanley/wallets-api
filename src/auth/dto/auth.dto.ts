import { ApiProperty, OmitType } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  MinLength,
  IsUUID,
  IsBoolean,
  IsOptional,
} from 'class-validator';

export class SignupDto {
  @IsEmail()
  @IsNotEmpty()
  @ApiProperty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @ApiProperty()
  password: string;

  @IsBoolean()
  @IsOptional()
  @ApiProperty({ required: false, default: false })
  skipEmailVerification?: boolean;
}

export class LoginDto extends OmitType(SignupDto, [
  'skipEmailVerification',
] as const) {}

export class ValidateEmailDto {
  @IsEmail()
  @IsNotEmpty()
  @ApiProperty()
  email: string;

  @IsUUID()
  @IsNotEmpty()
  @ApiProperty()
  refId: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty()
  otpCode: string;
}

export class SignupResponseDto {
  @ApiProperty()
  message: string;
  @ApiProperty()
  referenceId: string;
}

class UserDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  pubId: string;

  @ApiProperty()
  email: string;

  @ApiProperty()
  createdAt: Date;
}

export class ValidateEmailResponseDto {
  @ApiProperty()
  message: string;
  @ApiProperty()
  accessToken: string;
  @ApiProperty({ type: UserDto })
  user: UserDto;
}
