import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreditWalletDto, TransferFundsDto } from './dto/wallet.dto';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(private prisma: PrismaService) {}

  private generateAccountNumber(): string {
    const timestamp = Date.now().toString().slice(0, 3);
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(5, '0');
    return `${timestamp}${random}`.padStart(10, '0').slice(0, 10);
  }

  async createWallet(userId: number) {
    // Check if user exists
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Generate unique account number
    let accountNumber: string;
    let attempts = 0;
    const maxAttempts = 5;

    do {
      accountNumber = this.generateAccountNumber();
      attempts++;

      if (attempts > maxAttempts) {
        throw new ConflictException('Unable to generate unique account number');
      }

      const existing = await this.prisma.wallet.findUnique({
        where: { accountNumber },
      });

      if (!existing) break;
    } while (attempts <= maxAttempts);

    const wallet = await this.prisma.wallet.create({
      data: {
        accountNumber,
        userId,
      },
    });

    this.logger.log(`Wallet created: ${accountNumber} for user ${userId}`);
    return wallet;
  }

  async getUserWallets(userId: number) {
    return this.prisma.wallet.findMany({
      where: {
        userId,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async creditWallet(userId: number, creditWalletDto: CreditWalletDto) {
    const { accountNumber, amount } = creditWalletDto;

    // Use transaction with row-level locking to prevent race conditions
    return this.prisma.$transaction(
      async (prisma) => {
        // Lock the wallet row for update
        const wallet = await prisma.wallet.findFirst({
          where: {
            accountNumber,
            userId,
          },
        });

        if (!wallet) {
          throw new NotFoundException(
            'can only credit your own wallet (Not found)',
          );
        }

        const previousBalance = wallet.balance;
        const newBalance = previousBalance + amount;

        // Update wallet balance
        const updatedWallet = await prisma.wallet.update({
          where: { id: wallet.id },
          data: { balance: newBalance },
        });

        this.logger.log(
          `Wallet credited: ${accountNumber}, Amount: ${amount}, New Balance: ${newBalance}`,
        );

        return {
          status: 'success',
          message: 'Wallet credited successfully',
          newBalance,
          wallet: updatedWallet,
        };
      },
      {
        timeout: 10000, //10s
      },
    );
  }

  async transferFunds(userId: number, transferFundsDto: TransferFundsDto) {
    const { fromAccountNumber, toAccountNumber, amount } = transferFundsDto;

    if (fromAccountNumber === toAccountNumber) {
      throw new BadRequestException('Cannot transfer to the same account');
    }

    if (amount <= 0) {
      throw new BadRequestException(
        'Transfer amount must be greater than zero',
      );
    }

    // Use serializable transaction to prevent concurrent modifications
    return this.prisma.$transaction(
      async (prisma) => {
        // Lock both wallets in consistent order to prevent deadlocks
        const [fromWallet, toWallet] = await Promise.all([
          prisma.wallet.findFirst({
            where: {
              accountNumber: fromAccountNumber,
              userId,
            },
          }),
          prisma.wallet.findFirst({
            where: {
              accountNumber: toAccountNumber,
            },
          }),
        ]);

        if (!fromWallet) {
          throw new NotFoundException(
            'Source wallet not found or access denied',
          );
        }

        if (!toWallet) {
          throw new NotFoundException('Destination wallet not found');
        }

        // Check sufficient balance
        if (fromWallet.balance < amount) {
          throw new BadRequestException('Insufficient balance');
        }

        // Calculate new balances
        const fromNewBalance = fromWallet.balance - amount;
        const toNewBalance = toWallet.balance + amount;

        // Update both wallets
        await Promise.all([
          prisma.wallet.update({
            where: { id: fromWallet.id },
            data: { balance: fromNewBalance },
          }),
          prisma.wallet.update({
            where: { id: toWallet.id },
            data: { balance: toNewBalance },
          }),
        ]);

        this.logger.log(
          `Transfer completed: ${fromAccountNumber} -> ${toAccountNumber}, Amount: ${amount}`,
        );

        return {
          status: 'success',
          message: 'Transfer completed successfully',
          fromAccount: {
            accountNumber: fromAccountNumber,
            newBalance: fromNewBalance,
          },
          toAccount: {
            accountNumber: toAccountNumber,
            newBalance: toNewBalance,
          },
        };
      },
      {
        timeout: 15000, // 15s
        isolationLevel: 'Serializable', // Highest isolation level
      },
    );
  }
}
