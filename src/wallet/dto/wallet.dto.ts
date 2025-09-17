import {
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  Max,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { Decimal } from '@prisma/client/runtime/library';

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
  @Transform(({ value }) => parseFloat(value))
  @IsPositive()
  amount: number;

  @ApiProperty({
    description: 'Account number to credit',
    example: '1234567890',
  })
  @IsString()
  @IsNotEmpty()
  accountNumber: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;
}
export class DebitWalletDto {
  @IsString()
  accountNumber: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Min(0.01)
  @Transform(({ value }) => parseFloat(value))
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;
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
  @Transform(({ value }) => parseFloat(value))
  amount: number;

  @ApiProperty({
    description: 'Description of the transfer',
    example: 'Payment for services',
    minimum: 0.01,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description:
      'indempotency key to prevent duplicate transactions (optional) but advisable',
    example: 'f254aaab-eef6-4988-a1c6-ae1be99f6bdf',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;
}

export class TransactionResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'uuid-reference-123' })
  referenceId: string;

  @ApiProperty({ enum: ['CREDIT', 'DEBIT', 'TRANSFER'] })
  type: string;

  @ApiProperty({ example: 100.5 })
  amount: Decimal;

  @ApiProperty({ example: 'Payment for order 123', required: false })
  description: string | null;

  @ApiProperty({ enum: ['PENDING', 'COMPLETED', 'FAILED', 'REVERSED'] })
  status: string;

  @ApiProperty({ example: 1, nullable: true })
  debitWalletId: number | null;

  @ApiProperty({ example: 2, nullable: true })
  creditWalletId: number | null;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  updatedAt: Date;
}

export class WalletResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: '1234567890' })
  accountNumber: string;

  @ApiProperty({ example: 2500.75 })
  balance: Decimal;

  @ApiProperty({ example: 0 })
  version: number;

  @ApiProperty({ enum: ['ACTIVE', 'FROZEN', 'CLOSED'] })
  status: string;

  @ApiProperty({ example: 1 })
  userId: number;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  updatedAt: Date;

  @ApiProperty({ type: [TransactionResponseDto] })
  debitTransactions: TransactionResponseDto[];

  @ApiProperty({ type: [TransactionResponseDto] })
  creditTransactions: TransactionResponseDto[];
}

export class CreditTransactionDto {
  @ApiProperty({ example: 'SUCCESS' })
  status: string;

  @ApiProperty({ example: 1 })
  transactionId: string | null;

  @ApiProperty({ example: 1 })
  message: string;

  @ApiProperty({ example: 2 })
  newBalance: number;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  previousBalance: number;

  @ApiProperty({ example: '2025-09-17T12:34:56.000Z' })
  date: Date;
}

export class CreateWalletDto {
  @ApiProperty({
    description: 'Unique identifier for the account',
  })
  id: number;

  @ApiProperty({
    description: 'Bank account number',
  })
  accountNumber: string;

  @ApiProperty({
    description: 'Account balance (stored as string)',
  })
  balance: string;

  @ApiProperty({
    description: 'Entity version for optimistic locking',
  })
  version: number;

  @ApiProperty({
    example: 'ACTIVE',
    description: 'Current account status',
  })
  status: string;

  @ApiProperty()
  userId: number;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class AccountBalanceDto {
  @ApiProperty({
    example: '3961198258',
    description: 'Bank account number',
  })
  accountNumber: string;

  @ApiProperty({
    example: 950,
    description: 'New balance of the account after the transaction',
  })
  newBalance: number;

  @ApiProperty({
    example: 1000,
    description: 'Previous balance of the account before the transaction',
  })
  previousBalance: number;
}

export class TransferResponseDto {
  @ApiProperty({
    example: 'success',
    description: 'Indicates whether the transfer was successful or failed',
  })
  status: string;

  @ApiProperty({
    example: 'Transfer completed successfully',
    description: 'Message describing the transfer result',
  })
  message: string;

  @ApiProperty({
    example: 'd1f8b1a2-0a4f-47f7-a981-2d1e8c1b0a45',
    description: 'Unique transaction identifier (idempotency key)',
  })
  transactionId: string;

  @ApiProperty({
    type: AccountBalanceDto,
    description: 'Details of the source account after the transfer',
  })
  fromAccount: AccountBalanceDto;

  @ApiProperty({
    type: AccountBalanceDto,
    description: 'Details of the destination account after the transfer',
  })
  toAccount: AccountBalanceDto;
}
