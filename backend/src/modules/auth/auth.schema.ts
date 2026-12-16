import { z } from 'zod';

const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email maksimal 254 karakter.')
  .pipe(z.email('Format email tidak valid.'));

export const registerSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string()
    .min(8, 'Kata sandi minimal 8 karakter.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
  isAdultConfirmed: z.literal(true, {
    message: 'Kamu harus menyatakan berusia 18 tahun atau lebih untuk mendaftar.',
  }),
});

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string()
    .min(1, 'Kata sandi wajib diisi.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
