import 'dotenv/config';
import { z } from 'zod';

const optionalTrimmedString = z
  .string()
  .optional()
  .transform((v) => (v && v.trim().length > 0 ? v.trim() : undefined));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    FRONTEND_ORIGIN: z.string().url().default('http://localhost:5173'),
    ENABLE_CORS: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    COOKIE_DOMAIN: optionalTrimmedString,
    TRUST_PROXY: z.coerce.number().int().nonnegative().default(0),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL wajib diisi'),
    FIELD_ENCRYPTION_KEY: z
      .string()
      .min(1, 'FIELD_ENCRYPTION_KEY wajib diisi')
      .refine(
        (val) => Buffer.from(val, 'base64').length === 32,
        'FIELD_ENCRYPTION_KEY harus berupa base64 sepanjang tepat 32 byte',
      ),
    DEFAULT_TIMEZONE: z
    .string()
    .trim()
    .min(1)
    .default('Asia/Jakarta')
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat('en-CA', { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'DEFAULT_TIMEZONE harus berupa zona waktu IANA yang valid'),
    POLICY_VERSION: z.string().min(1).default('1.0.0'),
    RATE_LIMIT_GLOBAL_MAX: z.coerce.number().int().positive().default(120),
    RATE_LIMIT_LOGIN_MAX: z.coerce.number().int().positive().default(10),
    AI_PROVIDER: z.enum(['gemini']).default('gemini'),
    GEMINI_API_KEY: optionalTrimmedString,
    GEMINI_MODEL: z.string().trim().min(1).default('gemini-2.5-flash'),
    AI_TIMEOUT_MS: z.coerce.number().int().positive().default(8000),
    AI_DAILY_USER_LIMIT: z.coerce.number().int().positive().default(5),
    AI_DAILY_GLOBAL_LIMIT: z.coerce.number().int().positive().default(500),
    EMAIL_REMINDER_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
    SMTP_HOST: optionalTrimmedString,
    SMTP_PORT: z.coerce.number().int().positive().default(465),
    SMTP_SECURE: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    SMTP_USER: optionalTrimmedString,
    SMTP_PASS: optionalTrimmedString,
    SMTP_FROM_NAME: z.string().trim().min(1).default('MindBalance'),
    SMTP_FROM_EMAIL: optionalTrimmedString.pipe(
      z.email('SMTP_FROM_EMAIL harus berupa alamat email yang valid').optional(),
    ),
    REMINDER_SCHEDULER_INTERVAL_MS: z.coerce.number().int().nonnegative().default(60000),
  })
  .superRefine((data, ctx) => {
    if (!data.EMAIL_REMINDER_ENABLED) {
      return;
    }
    const requiredFields = [
      ['SMTP_HOST', data.SMTP_HOST],
      ['SMTP_USER', data.SMTP_USER],
      ['SMTP_PASS', data.SMTP_PASS],
      ['SMTP_FROM_EMAIL', data.SMTP_FROM_EMAIL],
    ] as const;
    for (const [key, val] of requiredFields) {
      if (!val) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} wajib diisi saat EMAIL_REMINDER_ENABLED=true`,
        });
      }
    }
  });

export interface AppEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  PORT: number;
  LOG_LEVEL: 'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent';
  FRONTEND_ORIGIN: string;
  ENABLE_CORS: boolean;
  COOKIE_DOMAIN: string | undefined;
  TRUST_PROXY: number;
  DATABASE_URL: string;
  FIELD_ENCRYPTION_KEY: string;
  FIELD_ENCRYPTION_KEY_BUF: Buffer;
  DEFAULT_TIMEZONE: string;
  POLICY_VERSION: string;
  RATE_LIMIT_GLOBAL_MAX: number;
  RATE_LIMIT_LOGIN_MAX: number;
  AI_PROVIDER: 'gemini';
  GEMINI_API_KEY: string | undefined;
  GEMINI_MODEL: string;
  AI_TIMEOUT_MS: number;
  AI_DAILY_USER_LIMIT: number;
  AI_DAILY_GLOBAL_LIMIT: number;
  EMAIL_REMINDER_ENABLED: boolean;
  SMTP_HOST: string | undefined;
  SMTP_PORT: number;
  SMTP_SECURE: boolean;
  SMTP_USER: string | undefined;
  SMTP_PASS: string | undefined;
  SMTP_FROM_NAME: string;
  SMTP_FROM_EMAIL: string | undefined;
  REMINDER_SCHEDULER_INTERVAL_MS: number;
}

export function parseEnv(raw: NodeJS.ProcessEnv): AppEnv {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Konfigurasi environment tidak valid: ${details}`);
  }
  return {
    ...parsed.data,
    SMTP_FROM_EMAIL: parsed.data.SMTP_FROM_EMAIL,
    FIELD_ENCRYPTION_KEY_BUF: Buffer.from(parsed.data.FIELD_ENCRYPTION_KEY, 'base64'),
  };
}

export const env: AppEnv = parseEnv(process.env);
