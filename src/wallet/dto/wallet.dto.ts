import { IsNotEmpty, IsNumber, IsString, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreditWalletDto {
  @ApiProperty({
    description: 'Amount to credit to wallet',
    example: 100.5,
    minimum: 0.01,
    maximum: 1000000,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(1000000)
  @Type(() => Number)
  amount: number;

  @ApiProperty({
    description: 'Account number to credit',
    example: '1234567890',
  })
  @IsString()
  @IsNotEmpty()
  accountNumber: string;
}

export class TransferFundsDto {
  @ApiProperty({
    description: 'your account number',
    example: '1234567890',
  })
  @IsString()
  @IsNotEmpty()
  fromAccountNumber: string;

  @ApiProperty({
    description: 'Beneficiary account number',
    example: '0987654321',
  })
  @IsString()
  @IsNotEmpty()
  toAccountNumber: string;

  @ApiProperty({
    description: 'Amount to transfer',
    example: 50.0,
    minimum: 0.01,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Type(() => Number)
  amount: number;
}

export class WalletResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: '0987654321' })
  accountNumber: string;

  @ApiProperty({ example: 1500.75 })
  balance: number;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  updatedAt: Date;
}

export class TransactionResponseDto {
  @ApiProperty({ example: 'success' })
  status: string;

  @ApiProperty({ example: 'Success' })
  message: string;

  @ApiProperty({ example: 1450.75 })
  newBalance: number;
}
