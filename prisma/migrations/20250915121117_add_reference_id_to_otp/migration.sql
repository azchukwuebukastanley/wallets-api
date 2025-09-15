/*
  Warnings:

  - A unique constraint covering the columns `[referenceId]` on the table `OTP` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `referenceId` to the `OTP` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "public"."OTP" ADD COLUMN     "referenceId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "OTP_referenceId_key" ON "public"."OTP"("referenceId");
