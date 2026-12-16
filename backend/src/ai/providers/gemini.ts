import { z } from 'zod';
import { AiError, type AiGenerateJsonRequest, type AiProvider } from '../types.js';

const geminiResponseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z.object({
          parts: z.array(
            z.object({
              text: z.string().optional(),
            }),
          ),
        }),
      }),
    )
    .min(1),
});

export interface GeminiProviderOptions {
  apiKey: string | undefined;
  model: string;
  fetchFn?: typeof fetch;
}

/**
 * Adaptor Google Gemini API (kuota gratis, REST v1beta) berbasis fetch bawaan Node 24.
 */
export function createGeminiProvider(options: GeminiProviderOptions): AiProvider {
  const fetchImpl = options.fetchFn ?? fetch;
  const apiKey = typeof options.apiKey === 'string' ? options.apiKey.trim() : '';

  return {
    name: 'gemini',

    isConfigured(): boolean {
      return apiKey.length > 0;
    },

    async generateJson<TOutput>(req: AiGenerateJsonRequest<TOutput>): Promise<TOutput> {
      if (!apiKey) {
        throw new AiError('AI_NOT_CONFIGURED', 'GEMINI_API_KEY belum dikonfigurasi.', false);
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        options.model,
      )}:generateContent`;

      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: req.system }],
            },
            contents: [
              {
                role: 'user',
                parts: [{ text: JSON.stringify(req.input) }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.3,
              maxOutputTokens: 1536,
            },
          }),
          signal: AbortSignal.timeout(req.timeoutMs),
        });
      } catch (err) {
        if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
          throw new AiError('AI_TIMEOUT', 'Permintaan ke Gemini melebihi batas waktu.', true);
        }
        throw new AiError('AI_NETWORK', 'Gagal terhubung ke layanan Gemini.', true);
      }

      if (!response.ok) {
        await response.body?.cancel();
        const retryable = response.status === 429 || response.status >= 500;
        throw new AiError(
          'AI_PROVIDER_ERROR',
          `Gemini mengembalikan status HTTP ${response.status}.`,
          retryable,
        );
      }

      let rawBody: unknown;
      try {
        rawBody = (await response.json()) as unknown;
      } catch {
        throw new AiError('AI_PROVIDER_ERROR', 'Respons Gemini bukan JSON valid.', false);
      }

      const envelope = geminiResponseSchema.safeParse(rawBody);
      if (!envelope.success) {
        throw new AiError('AI_PROVIDER_ERROR', 'Struktur kandidat Gemini tidak sesuai.', false);
      }

      const rawText = envelope.data.candidates[0]?.content.parts
        .map((part) => part.text ?? '')
        .join('')
        .trim();
      if (!rawText) {
        throw new AiError('AI_PROVIDER_ERROR', 'Kandidat Gemini tidak berisi teks.', false);
      }

      let parsedContent: unknown;
      try {
        parsedContent = JSON.parse(rawText) as unknown;
      } catch {
        throw new AiError('AI_PROVIDER_ERROR', 'Keluaran JSON Gemini gagal diurai.', false);
      }

      const validated = req.schema.safeParse(parsedContent);
      if (!validated.success) {
        throw new AiError(
          'AI_GUARD_REJECTED',
          `Skema keluaran Gemini tidak cocok: ${validated.error.message}`,
          false,
        );
      }

      return validated.data;
    },
  };
}
