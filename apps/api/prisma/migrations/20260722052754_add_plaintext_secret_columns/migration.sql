-- AlterTable
ALTER TABLE "EmailVerification" ADD COLUMN     "plainCode" TEXT;

-- AlterTable
ALTER TABLE "PasswordReset" ADD COLUMN     "plainToken" TEXT;
