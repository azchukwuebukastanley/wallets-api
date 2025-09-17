/*
  Warnings:

  - You are about to alter the column `balance` on the `Wallet` table. The data in that column could be lost. The data in that column will be cast from `DoublePrecision` to `Decimal(15,2)`.

*/
-- CreateEnum
CREATE TYPE "public"."WalletStatus" AS ENUM ('ACTIVE', 'FROZEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "public"."TransactionType" AS ENUM ('CREDIT', 'DEBIT', 'TRANSFER');

-- CreateEnum
CREATE TYPE "public"."TransactionStatus" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'REVERSED');

-- AlterTable
ALTER TABLE "public"."Wallet" ADD COLUMN     "status" "public"."WalletStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "version" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "balance" SET DATA TYPE DECIMAL(15,2);

-- CreateTable
CREATE TABLE "public"."Transaction" (
    "id" SERIAL NOT NULL,
    "referenceId" TEXT NOT NULL,
    "type" "public"."TransactionType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "description" TEXT,
    "status" "public"."TransactionStatus" NOT NULL DEFAULT 'PENDING',
    "debitWalletId" INTEGER,
    "creditWalletId" INTEGER,
    "debitBalanceBefore" DECIMAL(15,2),
    "debitBalanceAfter" DECIMAL(15,2),
    "creditBalanceBefore" DECIMAL(15,2),
    "creditBalanceAfter" DECIMAL(15,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Transaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_referenceId_key" ON "public"."Transaction"("referenceId");

-- CreateIndex
CREATE INDEX "Transaction_referenceId_idx" ON "public"."Transaction"("referenceId");

-- CreateIndex
CREATE INDEX "Transaction_debitWalletId_idx" ON "public"."Transaction"("debitWalletId");

-- CreateIndex
CREATE INDEX "Transaction_creditWalletId_idx" ON "public"."Transaction"("creditWalletId");

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_debitWalletId_fkey" FOREIGN KEY ("debitWalletId") REFERENCES "public"."Wallet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Transaction" ADD CONSTRAINT "Transaction_creditWalletId_fkey" FOREIGN KEY ("creditWalletId") REFERENCES "public"."Wallet"("id") ON DELETE SET NULL ON UPDATE CASCADE;
