import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required').max(200),
  studentId: z.string().trim().max(50).optional(),
  email: z.string().trim().toLowerCase().email(),
  department: z.string().trim().min(1, 'Department is required').max(120),
  gradYear: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Graduation year must be a 4-digit year'),
  // Optional: "my batch isn't listed" leaves it empty, to pick later.
  batchId: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.string().uuid().optional()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(200),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const verifyEmailSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});
export type ResendVerificationInput = z.infer<typeof resendVerificationSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(200),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
