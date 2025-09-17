import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreditWalletDto,
  DebitWalletDto,
  TransferFundsDto,
  WalletResponseDto,
} from './dto/wallet.dto';
import {
  TransactionType,
  TransactionStatus,
  WalletStatus,
} from '../prisma.enums';
import { Decimal } from '@prisma/client/runtime/library';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);
  private readonly MAX_RETRIES = 3;
  private readonly MAX_WALLET_BALANCE = new Decimal(1000000); // 1M limit

  constructor(private prisma: PrismaService) {}

  private generateAccountNumber(): string {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    return `${timestamp}${random}`;
  }

  private generateIdempotencyKey(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private toDecimal(amount: number): Decimal {
    return new Decimal(amount.toFixed(2));
  }

  private async executeWithRetry<T>(
    operation: () => Promise<T>,
    retries: number = this.MAX_RETRIES,
  ): Promise<T | undefined> {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        // Check if it's a serialization failure (SQLSTATE 40001)
        const isSerializationError =
          error.code === 'P2034' || // Prisma serialization error
          (error.message && error.message.includes('serialization'));

        if (isSerializationError && attempt < retries) {
          this.logger.warn(
            `Serialization error on attempt ${attempt}/${retries}, retrying...`,
          );
          // Exponential backoff with jitter
          const delay = Math.pow(2, attempt - 1) * 100 + Math.random() * 100;
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw error;
      }
    }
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
        balance: new Decimal(0),
      },
    });

    this.logger.log(`Wallet created: ${accountNumber} for user ${userId}`);
    return wallet;
  }

  async getUserWallets(userId: number): Promise<WalletResponseDto[]> {
    return this.prisma.wallet.findMany({
      where: {
        userId,
      },
      include: {
        debitTransactions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
        creditTransactions: {
          take: 10,
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async creditWallet(userId: number, creditWalletDto: CreditWalletDto) {
    const { accountNumber, amount, description, idempotencyKey } =
      creditWalletDto;
    const finalIdempotencyKey = idempotencyKey || this.generateIdempotencyKey();
    const decimalAmount = this.toDecimal(amount);

    // Check for existing transaction with same idempotency key
    const existingTx = await this.prisma.transaction.findUnique({
      where: { referenceId: finalIdempotencyKey },
    });

    if (existingTx) {
      if (existingTx.status === TransactionStatus.COMPLETED) {
        this.logger.log(
          `Duplicate credit request ignored: ${finalIdempotencyKey}`,
        );
        throw new ConflictException('Credit already processed');
      }
    }

    return this.executeWithRetry(async () => {
      return this.prisma.$transaction(
        async (prisma) => {
          // Lock the wallet row with SELECT FOR UPDATE
          const wallet = await prisma.$queryRaw<any[]>`
            SELECT id, "accountNumber", balance, version, status, "userId"
            FROM "Wallet" 
            WHERE "accountNumber" = ${accountNumber} AND "userId" = ${userId}
            FOR UPDATE
          `;

          if (!wallet || wallet.length === 0) {
            throw new NotFoundException('Wallet not found or access denied');
          }

          const walletData = wallet[0];

          if (walletData.status !== WalletStatus.ACTIVE) {
            throw new BadRequestException('Wallet is not active');
          }

          const currentBalance = new Decimal(walletData.balance);
          const newBalance = currentBalance.add(decimalAmount);

          // Business rule: Check maximum balance
          if (newBalance.gt(this.MAX_WALLET_BALANCE)) {
            throw new BadRequestException(
              'Credit would exceed maximum wallet balance',
            );
          }

          // Create transaction record first
          const transaction = await prisma.transaction.create({
            data: {
              referenceId: finalIdempotencyKey,
              type: TransactionType.CREDIT,
              amount: decimalAmount,
              description: description || 'Wallet credit',
              creditWalletId: walletData.id,
              creditBalanceBefore: currentBalance,
              creditBalanceAfter: newBalance,
              status: TransactionStatus.PENDING,
            },
          });

          // Update wallet with optimistic locking
          const updatedWallet = await prisma.wallet.updateMany({
            where: {
              id: walletData.id,
              version: walletData.version, // Optimistic lock
            },
            data: {
              balance: newBalance,
              version: walletData.version + 1,
              updatedAt: new Date(),
            },
          });

          if (updatedWallet.count === 0) {
            throw new ConflictException(
              'Wallet was modified by another transaction',
            );
          }

          // Mark transaction as completed
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: TransactionStatus.COMPLETED },
          });

          this.logger.log(
            `Wallet credited: ${accountNumber}, Amount: ${amount}, New Balance: ${newBalance.toString()}`,
          );

          return {
            status: 'SUCCESS',
            message: 'Wallet credited successfully',
            transactionId: finalIdempotencyKey,
            newBalance: newBalance.toNumber(),
            previousBalance: currentBalance.toNumber(),
            date: new Date(),
          };
        },
        {
          timeout: 10000,
          isolationLevel: 'Serializable',
        },
      );
    });
  }

  async debitWallet(userId: number, debitWalletDto: DebitWalletDto) {
    const { accountNumber, amount, description, idempotencyKey } =
      debitWalletDto;
    const finalIdempotencyKey = idempotencyKey || this.generateIdempotencyKey();
    const decimalAmount = this.toDecimal(amount);

    // Check for existing transaction
    const existingTx = await this.prisma.transaction.findUnique({
      where: { referenceId: finalIdempotencyKey },
    });

    if (existingTx?.status === TransactionStatus.COMPLETED) {
      throw new ConflictException('Debit already processed');
    }

    return this.executeWithRetry(async () => {
      return this.prisma.$transaction(
        async (prisma) => {
          // Lock the wallet row
          const wallet = await prisma.$queryRaw<any[]>`
            SELECT id, "accountNumber", balance, version, status, "userId"
            FROM "Wallet" 
            WHERE "accountNumber" = ${accountNumber} AND "userId" = ${userId}
            FOR UPDATE
          `;

          if (!wallet || wallet.length === 0) {
            throw new NotFoundException('Wallet not found or access denied');
          }

          const walletData = wallet[0];

          if (walletData.status !== WalletStatus.ACTIVE) {
            throw new BadRequestException('Wallet is not active');
          }

          const currentBalance = new Decimal(walletData.balance);
          const newBalance = currentBalance.sub(decimalAmount);

          // Check sufficient balance
          if (newBalance.lt(0)) {
            throw new BadRequestException('Insufficient balance');
          }

          // Create transaction record
          const transaction = await prisma.transaction.create({
            data: {
              referenceId: finalIdempotencyKey,
              type: TransactionType.DEBIT,
              amount: decimalAmount,
              description: description || 'Wallet debit',
              debitWalletId: walletData.id,
              debitBalanceBefore: currentBalance,
              debitBalanceAfter: newBalance,
              status: TransactionStatus.PENDING,
            },
          });

          // Update wallet with optimistic locking
          const updatedWallet = await prisma.wallet.updateMany({
            where: {
              id: walletData.id,
              version: walletData.version,
            },
            data: {
              balance: newBalance,
              version: walletData.version + 1,
              updatedAt: new Date(),
            },
          });

          if (updatedWallet.count === 0) {
            throw new ConflictException(
              'Wallet was modified by another transaction',
            );
          }

          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: TransactionStatus.COMPLETED },
          });

          this.logger.log(
            `Wallet debited: ${accountNumber}, Amount: ${amount}, New Balance: ${newBalance.toString()}`,
          );

          return {
            status: 'success',
            message: 'Wallet debited successfully',
            transactionId: finalIdempotencyKey,
            newBalance: newBalance.toNumber(),
            previousBalance: currentBalance.toNumber(),
          };
        },
        {
          timeout: 10000,
          isolationLevel: 'Serializable',
        },
      );
    });
  }

  async transferFunds(userId: number, transferFundsDto: TransferFundsDto) {
    const {
      fromAccountNumber,
      toAccountNumber,
      amount,
      description,
      idempotencyKey,
    } = transferFundsDto;
    const finalIdempotencyKey = idempotencyKey || this.generateIdempotencyKey();
    const decimalAmount = this.toDecimal(amount);

    if (fromAccountNumber === toAccountNumber) {
      throw new BadRequestException('Cannot transfer to the same account');
    }

    // Check for existing transaction
    const existingTx = await this.prisma.transaction.findUnique({
      where: { referenceId: finalIdempotencyKey },
    });

    if (existingTx?.status === TransactionStatus.COMPLETED) {
      return {
        status: 'success',
        message: 'Transfer already processed',
        transactionId: existingTx.referenceId,
      };
    }

    return this.executeWithRetry(async () => {
      return this.prisma.$transaction(
        async (prisma) => {
          // Lock both wallets in deterministic order (by account number) to prevent deadlocks
          const accountNumbers = [fromAccountNumber, toAccountNumber].sort();

          const wallets = await prisma.$queryRaw<any[]>`
            SELECT id, "accountNumber", balance, version, status, "userId"
            FROM "Wallet" 
            WHERE "accountNumber" = ANY(${accountNumbers})
            ORDER BY "accountNumber"
            FOR UPDATE
          `;

          const fromWallet = wallets.find(
            (w) => w.accountNumber === fromAccountNumber,
          );
          const toWallet = wallets.find(
            (w) => w.accountNumber === toAccountNumber,
          );

          if (!fromWallet || fromWallet.userId !== userId) {
            throw new NotFoundException(
              'Source wallet not found or access denied',
            );
          }

          if (!toWallet) {
            throw new NotFoundException('Destination wallet not found');
          }

          if (
            fromWallet.status !== WalletStatus.ACTIVE ||
            toWallet.status !== WalletStatus.ACTIVE
          ) {
            throw new BadRequestException('One or both wallets are not active');
          }

          const fromCurrentBalance = new Decimal(fromWallet.balance);
          const toCurrentBalance = new Decimal(toWallet.balance);

          const fromNewBalance = fromCurrentBalance.sub(decimalAmount);
          const toNewBalance = toCurrentBalance.add(decimalAmount);

          // Check sufficient balance
          if (fromNewBalance.lt(0)) {
            throw new BadRequestException('Insufficient balance');
          }

          // Check destination wallet limit
          if (toNewBalance.gt(this.MAX_WALLET_BALANCE)) {
            throw new BadRequestException(
              'Transfer would exceed destination wallet maximum balance',
            );
          }

          // Create transaction record
          const transaction = await prisma.transaction.create({
            data: {
              referenceId: finalIdempotencyKey,
              type: TransactionType.TRANSFER,
              amount: decimalAmount,
              description:
                description ||
                `Transfer from ${fromAccountNumber} to ${toAccountNumber}`,
              debitWalletId: fromWallet.id,
              creditWalletId: toWallet.id,
              debitBalanceBefore: fromCurrentBalance,
              debitBalanceAfter: fromNewBalance,
              creditBalanceBefore: toCurrentBalance,
              creditBalanceAfter: toNewBalance,
              status: TransactionStatus.PENDING,
            },
          });

          // Update wallets sequentially in deterministic order to prevent deadlocks
          const walletUpdates = [
            {
              wallet: fromWallet,
              newBalance: fromNewBalance,
            },
            {
              wallet: toWallet,
              newBalance: toNewBalance,
            },
          ].sort((a, b) => a.wallet.id - b.wallet.id); // Sort by ID for consistency

          for (const { wallet, newBalance } of walletUpdates) {
            const updateResult = await prisma.wallet.updateMany({
              where: {
                id: wallet.id,
                version: wallet.version,
              },
              data: {
                balance: newBalance,
                version: wallet.version + 1,
                updatedAt: new Date(),
              },
            });

            if (updateResult.count === 0) {
              throw new ConflictException(
                'Wallet was modified by another transaction',
              );
            }
          }

          // Mark transaction as completed
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { status: TransactionStatus.COMPLETED },
          });

          this.logger.log(
            `Transfer completed: ${fromAccountNumber} -> ${toAccountNumber}, Amount: ${amount}`,
          );

          return {
            status: 'success',
            message: 'Transfer completed successfully',
            transactionId: finalIdempotencyKey,
            fromAccount: {
              accountNumber: fromAccountNumber,
              newBalance: fromNewBalance.toNumber(),
              previousBalance: fromCurrentBalance.toNumber(),
            },
            toAccount: {
              accountNumber: toAccountNumber,
              newBalance: toNewBalance.toNumber(),
              previousBalance: toCurrentBalance.toNumber(),
            },
          };
        },
        {
          timeout: 15000,
          isolationLevel: 'Serializable',
        },
      );
    });
  }

  async getWalletBalance(userId: number, accountNumber: string) {
    const wallet = await this.prisma.wallet.findFirst({
      where: {
        accountNumber,
        userId,
      },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    return {
      accountNumber,
      balance: wallet.balance.toNumber(),
      status: wallet.status,
    };
  }

  async getTransactionHistory(userId: number, accountNumber: string) {
    const wallet = await this.prisma.wallet.findFirst({
      where: {
        accountNumber,
        userId,
      },
    });

    if (!wallet) {
      throw new NotFoundException('Wallet not found');
    }

    const transactions = await this.prisma.transaction.findMany({
      where: {
        OR: [{ debitWalletId: wallet.id }, { creditWalletId: wallet.id }],
        status: TransactionStatus.COMPLETED,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return transactions.map((tx) => ({
      id: tx.id,
      referenceId: tx.referenceId,
      type: tx.type,
      amount: tx.amount,
      description: tx.description ?? null,
      status: tx.status,
      debitWalletId: tx.debitWalletId ?? null,
      creditWalletId: tx.creditWalletId ?? null,
      createdAt: tx.createdAt,
      updatedAt: tx.updatedAt,
    }));
  }
}
