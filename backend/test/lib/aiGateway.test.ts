import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createAiGateway, type AiQuotaStore } from '../../src/ai/gateway.js';
import { createGeminiProvider } from '../../src/ai/providers/gemini.js';
import { AiError, type AiProvider } from '../../src/ai/types.js';
import { loadAiGuardContent } from '../../src/config/aiContent.js';
import type { InsightCandidate } from '../../src/engines/insightStats.js';

const CANDIDATES: InsightCandidate[] = [
  {
    id: 'fact_weekday_energy',
    type: 'weekday_energy',
    effectSize: 0.2,
    facts: {
      weekdayName: 'Senin',
      weekdayIndex: 1,
      weekdayAvg: 2.1,
      overallAvg: 2.9,
      diff: 0.8,
      observations: 4,
    },
  },
];

function createInMemoryQuotaStore(): AiQuotaStore {
  const counts = new Map<string, number>();
  return {
    async consumeQuota({ userId, localDate, userLimit, globalLimit }) {
      let globalTotal = 0;
      for (const [key, val] of counts.entries()) {
        if (key.endsWith(`:${localDate}`)) {
          globalTotal += val;
        }
      }
      if (globalTotal >= globalLimit) {
        return { allowed: false, reason: 'GLOBAL_LIMIT' };
      }
      const userKey = `${userId}:${localDate}`;
      const cur = counts.get(userKey) ?? 0;
      if (cur >= userLimit) {
        return { allowed: false, reason: 'USER_LIMIT' };
      }
      counts.set(userKey, cur + 1);
      return { allowed: true };
    },
  };
}

describe('ai/gateway & gemini provider', () => {
  const guardContent = loadAiGuardContent();

  it('gemini provider mengembalikan AI_NOT_CONFIGURED tanpa crash jika GEMINI_API_KEY kosong', async () => {
    const provider = createGeminiProvider({
      apiKey: undefined,
      model: 'gemini-2.5-flash',
    });
    expect(provider.isConfigured()).toBe(false);

    const gateway = createAiGateway({
      provider,
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
    });

    await expect(
      gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      }),
    ).rejects.toMatchObject({ code: 'AI_NOT_CONFIGURED' });
  });

  it('melakukan 1x coba ulang saat error jaringan sementara lalu berhasil', async () => {
    let calls = 0;
    const provider: AiProvider = {
      name: 'test-retry',
      isConfigured: () => true,
      async generateJson(req) {
        calls += 1;
        if (calls === 1) {
          throw new AiError('AI_NETWORK', 'koneksi putus', true);
        }
        return req.schema.parse({
          items: [
            {
              id: 'fact_weekday_energy',
              text: 'Tampaknya energimu di hari Senin berada di rata-rata 2,1 dibanding 2,9.',
            },
          ],
        });
      },
    };

    const gateway = createAiGateway({
      provider,
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
    });

    const out = await gateway.generateInsightsFromCandidates({
      userId: 'u1',
      localDate: '2026-11-29',
      candidates: CANDIDATES,
    });
    expect(calls).toBe(2);
    expect(out[0]?.id).toBe('fact_weekday_energy');
  });

  it('membuka circuit breaker setelah 3 kegagalan beruntun hingga cooldown selesai', async () => {
    let now = 1_000_000;
    const providerCalls = vi.fn(async () => {
      throw new AiError('AI_PROVIDER_ERROR', 'HTTP 500', false);
    });

    const gateway = createAiGateway({
      provider: {
        name: 'always-fail',
        isConfigured: () => true,
        generateJson: providerCalls,
      },
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
      perMinuteLimit: 10,
      userDailyLimit: 10,
      circuitFailureThreshold: 3,
      circuitOpenMs: 60_000,
      nowFn: () => now,
    });

    for (let i = 0; i < 3; i += 1) {
      await expect(
        gateway.generateInsightsFromCandidates({
          userId: 'u1',
          localDate: '2026-11-29',
          candidates: CANDIDATES,
        }),
      ).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR' });
    }
    expect(providerCalls).toHaveBeenCalledTimes(3);

    // Panggilan ke-4 ditolak cepat oleh circuit breaker tanpa memanggil provider
    await expect(
      gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      }),
    ).rejects.toMatchObject({ code: 'AI_CIRCUIT_OPEN' });
    expect(providerCalls).toHaveBeenCalledTimes(3);

    // Setelah cooldown lewat, mencoba memanggil provider kembali
    now += 61_000;
    await expect(
      gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      }),
    ).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR' });
    expect(providerCalls).toHaveBeenCalledTimes(4);
  });

  it('menegakkan batas per-menit (3) dan batas kuota harian (5)', async () => {
    let now = 2_000_000;
    const gateway = createAiGateway({
      provider: {
        name: 'ok',
        isConfigured: () => true,
        async generateJson(req) {
          return req.schema.parse({
            items: [
              {
                id: 'fact_weekday_energy',
                text: 'Tampaknya energimu pada Senin rata-rata 2,1 dari 4 catatan.',
              },
            ],
          });
        },
      },
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
      perMinuteLimit: 3,
      userDailyLimit: 5,
      nowFn: () => now,
    });

    for (let i = 0; i < 3; i += 1) {
      await gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      });
    }
    // Ke-4 dalam menit sama -> AI_RATE_LIMITED
    await expect(
      gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      }),
    ).rejects.toMatchObject({ code: 'AI_RATE_LIMITED' });

    // Maju 61 detik -> sisa kuota harian tinggal 2 (total batas 5)
    now += 61_000;
    await gateway.generateInsightsFromCandidates({
      userId: 'u1',
      localDate: '2026-11-29',
      candidates: CANDIDATES,
    });
    await gateway.generateInsightsFromCandidates({
      userId: 'u1',
      localDate: '2026-11-29',
      candidates: CANDIDATES,
    });
    await expect(
      gateway.generateInsightsFromCandidates({
        userId: 'u1',
        localDate: '2026-11-29',
        candidates: CANDIDATES,
      }),
    ).rejects.toMatchObject({ code: 'AI_QUOTA_EXCEEDED' });
  });

  it('gemini provider memanggil endpoint generateContent dan mengurai JSON sesuai skema', async () => {
    const mockFetch = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      items: [
                        {
                          id: 'fact_weekday_energy',
                          text: 'Tampaknya energimu pada Senin (2,1) cenderung lebih rendah dibanding rata-rata 2,9.',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const provider = createGeminiProvider({
      apiKey: 'dummy-test-key',
      model: 'gemini-2.5-flash',
      fetchFn: mockFetch,
    });
    const gateway = createAiGateway({
      provider,
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
    });

    const out = await gateway.generateInsightsFromCandidates({
      userId: 'u2',
      localDate: '2026-11-29',
      candidates: CANDIDATES,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0] ?? [];
    expect(String(calledUrl)).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
    );
    expect(String(calledUrl)).not.toContain('?key=');
    expect(String(calledUrl)).not.toContain('dummy-test-key');
    expect(calledInit?.headers).toMatchObject({
      'Content-Type': 'application/json',
      'x-goog-api-key': 'dummy-test-key',
    });
    expect(out[0]?.text).toContain('Tampaknya');
  });

  it('gemini provider mengirim maxOutputTokens=1536, menggabungkan multi-part JSON, dan membatalkan body saat !ok', async () => {
    const fullJson = JSON.stringify({
      items: [
        {
          id: 'fact_weekday_energy',
          text: 'Tampaknya energimu pada Senin (2,1) cenderung lebih rendah dibanding rata-rata 2,9.',
        },
      ],
    });
    const splitAt = Math.floor(fullJson.length / 2);

    const mockFetchMultiPart = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: fullJson.slice(0, splitAt) },
                  { text: fullJson.slice(splitAt) },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as unknown as typeof fetch;

    const provider = createGeminiProvider({
      apiKey: 'dummy-test-key',
      model: 'gemini-2.5-flash',
      fetchFn: mockFetchMultiPart,
    });
    const gateway = createAiGateway({
      provider,
      quotaStore: createInMemoryQuotaStore(),
      guardContent,
    });

    const out = await gateway.generateInsightsFromCandidates({
      userId: 'u3',
      localDate: '2026-11-29',
      candidates: CANDIDATES,
    });

    const [, reqInit] = mockFetchMultiPart.mock.calls[0] ?? [];
    const parsedReqBody = JSON.parse(String(reqInit?.body ?? '{}')) as {
      generationConfig?: { maxOutputTokens?: number };
    };
    expect(parsedReqBody.generationConfig?.maxOutputTokens).toBe(1536);
    expect(out[0]?.text).toContain('Senin');

    const cancelSpy = vi.fn(async () => undefined);
    const errorFetch = vi.fn(async () => ({
      ok: false,
      status: 429,
      body: { cancel: cancelSpy },
    })) as unknown as typeof fetch;

    const errProvider = createGeminiProvider({
      apiKey: 'dummy-test-key',
      model: 'gemini-2.5-flash',
      fetchFn: errorFetch,
    });

    await expect(
      errProvider.generateJson({
        system: 'sys',
        input: {},
        schema: z.object({}),
        timeoutMs: 5000,
      }),
    ).rejects.toMatchObject({ code: 'AI_PROVIDER_ERROR', retryable: true });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });
});
