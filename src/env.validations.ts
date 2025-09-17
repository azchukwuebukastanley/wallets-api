import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  EMAIL_HOST: z.string().min(1, 'EMAIL_HOST is required'),
  EMAIL_PORT: z.coerce.number().min(1, 'EMAIL_PORT must be a valid number'),
  EMAIL_USER: z.string().min(1, 'EMAIL_USER is required'),
  EMAIL_PASS: z.string().min(1, 'EMAIL_PASS is required'),
  EMAIL_FROM: z.string().min(1, 'EMAIL_FROM is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  OTP_EXPIRY_MIN: z.coerce
    .number()
    .min(1, 'OTP_EXPIRY_MIN must be a valid number')
    .default(10),
  SKIP_EMAIL_VERIFICATION: z.coerce.boolean().default(false),
});
