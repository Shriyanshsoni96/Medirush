import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const intFromEnv = (fallback) => z.coerce.number().int().nonnegative().default(fallback);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: intFromEnv(5000),

  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('1d'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(10),

  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174,http://localhost:5175'),

  DELIVERY_FEE: intFromEnv(25),
  FREE_DELIVERY_ABOVE: intFromEnv(499),
  PHARMACY_OFFER_TTL_MIN: intFromEnv(7),
  MAX_PHARMACY_ATTEMPTS: intFromEnv(5),
  PAYMENT_PENDING_TTL_MIN: intFromEnv(15),
  RIDER_EARNING_PER_DELIVERY: intFromEnv(25),
  DELIVERY_CODE_MAX_ATTEMPTS: intFromEnv(5),
  DEFAULT_LOW_STOCK_THRESHOLD: intFromEnv(10),
  MAX_QTY_PER_ITEM: intFromEnv(10),
  JOB_INTERVAL_SEC: intFromEnv(30),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const problems = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${problems}\nSee backend/.env.example`);
  process.exit(1);
}

export const env = Object.freeze({
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean),
});
