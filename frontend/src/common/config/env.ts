import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.string().trim().min(1).default('/api'),
});

export interface FrontendEnv {
  apiBaseUrl: string;
}

function parseFrontendEnv(): FrontendEnv {
  const parsed = envSchema.safeParse({
    VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || '/api',
  });

  if (!parsed.success) {
    return { apiBaseUrl: '/api' };
  }

  return {
    apiBaseUrl: parsed.data.VITE_API_BASE_URL.replace(/\/+$/, '') || '/api',
  };
}

export const frontendEnv: FrontendEnv = parseFrontendEnv();
