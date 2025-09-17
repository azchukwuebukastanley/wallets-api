import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Request,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { WalletService } from './wallet.service';
import {
  CreateWalletDto,
  CreditTransactionDto,
  CreditWalletDto,
  TransactionResponseDto,
  TransferFundsDto,
  TransferResponseDto,
  WalletResponseDto,
} from './dto/wallet.dto';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/gaurd/jwt-auth.guards';
import { Decimal } from '@prisma/client/runtime/library';

@ApiTags('Wallets')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Post('create')
  @ApiResponse({
    status: 201,
    description: 'Wallet created successfully',
    type: CreateWalletDto,
  })
  async createWallet(
    @Request() req,
  ): Promise<{ accountNumber: string; balance: Decimal; userId: number }> {
    return this.walletService.createWallet(req.user.id);
  }

  @Get('my-wallets')
  @ApiOperation({
    summary: 'Get user wallets',
    description: 'Retrieves all active wallets for the authenticated user',
  })
  @ApiResponse({
    status: 200,
    description: 'Wallets retrieved successfully',
    type: [WalletResponseDto],
  })
  async getUserWallets(@Request() req): Promise<WalletResponseDto[]> {
    return this.walletService.getUserWallets(req.user.id);
  }

  @Post('credit')
  @ApiOperation({
    summary: 'Credit wallet',
    description:
      'Credits the specified wallet with the given amount. Maximum single transaction: $100,000',
  })
  @ApiResponse({
    status: 200,
    description: 'Wallet credited successfully',
    type: CreditTransactionDto,
  })
  async creditWallet(
    @Body(ValidationPipe) creditWalletDto: CreditWalletDto,
    @Request() req,
  ): Promise<CreditTransactionDto | undefined> {
    return this.walletService.creditWallet(req.user.id, creditWalletDto);
  }

  @Post('transfer')
  @ApiOperation({
    summary: 'Transfer funds between accounts',
    description:
      'Transfers funds from one wallet to another. Maximum single transfer: $100,000. Source wallet must belong to authenticated user.',
  })
  @ApiOkResponse({
    description: 'Funds transferred successfully',
    type: TransferResponseDto,
  })
  async transferFunds(
    @Body(ValidationPipe) transferFundsDto: TransferFundsDto,
    @Request() req,
  ) {
    return this.walletService.transferFunds(req.user.id, transferFundsDto);
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'Get All Transactions',
    description:
      'Retrieves all transactions (debit and credit) for a specified wallet account number belonging to the authenticated user.',
  })
  @ApiQuery({
    name: 'acc',
    required: true,
    type: String,
    description: 'Wallet account number (10–20 digits)',
    example: '1234567890',
  })
  async getAllTransactions(
    @Request() req,
    @Query('acc') accountNumber,
  ): Promise<TransactionResponseDto[]> {
    return this.walletService.getTransactionHistory(req.user.id, accountNumber);
  }

  @Get('uuid')
  @ApiOperation({
    summary: 'Get UUID',
    description:
      'Generates and retrieves a new UUID (Can be used for transactions)',
  })
  generateUUID(): { uuid: string } {
    return { uuid: this.walletService.generateUUID() };
  }
}
