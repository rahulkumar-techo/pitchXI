import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL: z.string().default('7d'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  AUTO_SEED_ON_EMPTY: z
    .enum(['true', 'false'])
    .default('true')
    .transform((val) => val === 'true'),
  IMAGEKIT_PUBLIC_KEY: z.string().optional().default(''),
  IMAGEKIT_PRIVATE_KEY: z.string().optional().default(''),
  IMAGEKIT_URL_ENDPOINT: z.string().optional().default(''),
  RAZORPAY_KEY_ID: z.string().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional().default(''),
  GOOGLE_PROJECT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_WEB_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_AUTH_URI: z.string().optional().default('https://accounts.google.com/o/oauth2/auth'),
  GOOGLE_TOKEN_URI: z.string().optional().default('https://oauth2.googleapis.com/token'),
  GOOGLE_CERTS_URL: z.string().optional().default('https://www.googleapis.com/oauth2/v1/certs'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const googleClientIds = Array.from(
  new Set(
    [parsed.data.GOOGLE_CLIENT_ID, parsed.data.GOOGLE_WEB_CLIENT_ID]
      .flatMap((entry) => entry.split(','))
      .map((id) => id.trim())
      .filter(Boolean)
  )
);

export const env = {
  ...parsed.data,
  googleClientIds,
  corsOriginList: parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
};
