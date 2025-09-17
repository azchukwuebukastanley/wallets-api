import {
  Body,
  Controller,
  Get,
  Post,
  Request,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import { WalletService } from './wallet.service';
import {
  CreditWalletDto,
  TransactionResponseDto,
  TransferFundsDto,
  WalletResponseDto,
} from './dto/wallet.dto';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { JwtAuthGuard } from 'src/auth/gaurd/jwt-auth.guards';

@ApiTags('Wallets')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Post('create')
  @ApiResponse({
    status: 201,
    description: 'Wallet created successfully',
    type: WalletResponseDto,
  })
  async createWallet(@Request() req): Promise<WalletResponseDto> {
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
    type: TransactionResponseDto,
  })
  async creditWallet(
    @Body(ValidationPipe) creditWalletDto: CreditWalletDto,
    @Request() req,
  ): Promise<TransactionResponseDto> {
    return this.walletService.creditWallet(req.user.id, creditWalletDto);
  }

  @Post('transfer')
  @ApiOperation({
    summary: 'Transfer funds between accounts',
    description:
      'Transfers funds from one wallet to another. Maximum single transfer: $100,000. Source wallet must belong to authenticated user.',
  })
  @ApiResponse({
    status: 200,
    description: 'Transfer completed successfully',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', example: 'success' },
        message: { type: 'string', example: 'Transfer completed successfully' },
        transactionId: { type: 'string', example: 'TXN123456789' },
        fromAccount: {
          type: 'object',
          properties: {
            accountNumber: { type: 'string', example: 'ACC001234567890' },
            newBalance: { type: 'number', example: 1450.75 },
          },
        },
        toAccount: {
          type: 'object',
          properties: {
            accountNumber: { type: 'string', example: 'ACC009876543210' },
            newBalance: { type: 'number', example: 550.25 },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description:
      'Bad Request - Insufficient funds, invalid amount, or same account transfer',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Invalid or missing token',
  })
  @ApiResponse({
    status: 404,
    description: 'Source or destination wallet not found',
  })
  async transferFunds(
    @Body(ValidationPipe) transferFundsDto: TransferFundsDto,
    @Request() req,
  ) {
    return this.walletService.transferFunds(req.user.id, transferFundsDto);
  }
}
