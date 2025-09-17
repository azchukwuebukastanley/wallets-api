import { ApiProperty } from '@nestjs/swagger';

export class UserWalletDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'ACC001234567890' })
  accountNumber: string;

  @ApiProperty({ example: 'Main Savings Account' })
  accountName: string;

  @ApiProperty({ example: 1500.75 })
  balance: number;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  updatedAt: Date;
}

export class ProfileResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: '550e8400-e29b-41d4-a716-446655440000' })
  pubId: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2023-09-15T10:30:00.000Z' })
  updatedAt: Date;

  @ApiProperty({ type: [UserWalletDto] })
  wallets: UserWalletDto[];

  @ApiProperty({ example: 2 })
  totalWallets: number;

  @ApiProperty({ example: 2450.5 })
  totalBalance: number;
}
