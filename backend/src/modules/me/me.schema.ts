import { z } from 'zod';

export const consentSchema = z.object({
  policyVersion: z.string().trim().min(1, 'Versi kebijakan wajib diisi.'),
  aiReflectionConsent: z.boolean(),
});

export const updateSettingsSchema = z
  .object({
    aiReflectionConsent: z.boolean().optional(),
    emailReminderEnabled: z.boolean().optional(),
    emailReminderHour: z
      .number()
      .int('Jam pengingat harus berupa bilangan bulat.')
      .min(0, 'Jam pengingat minimal 0.')
      .max(23, 'Jam pengingat maksimal 23.')
      .optional(),
  })
  .refine(
    (data) =>
      data.aiReflectionConsent !== undefined ||
      data.emailReminderEnabled !== undefined ||
      data.emailReminderHour !== undefined,
    'Minimal satu pengaturan wajib dikirim.',
  );

export const deleteMeSchema = z.object({
  password: z
    .string()
    .min(1, 'Kata sandi wajib diisi untuk konfirmasi penghapusan.')
    .max(128, 'Kata sandi maksimal 128 karakter.'),
});

export type ConsentInput = z.infer<typeof consentSchema>;
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;
export type DeleteMeInput = z.infer<typeof deleteMeSchema>;
