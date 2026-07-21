import { logger } from '../logger/index.js';

/**
 * Dev-only mailer stub: logs what would have been emailed instead of
 * actually sending it. The real mailer/queue platform pieces from
 * architecture §11 are out of scope for this pass — wire a real provider
 * (Resend/SendGrid) behind this same function signature when that work
 * starts, and nothing calling it needs to change.
 */
export function sendVerificationCodeEmail(to: string, code: string): void {
  logger.info({ to, code }, `[dev-mailer] Verification code for ${to}: ${code}`);
}

export function sendPasswordResetEmail(to: string, resetToken: string): void {
  logger.info(
    { to, resetToken },
    `[dev-mailer] Password reset token for ${to}: ${resetToken}`,
  );
}
