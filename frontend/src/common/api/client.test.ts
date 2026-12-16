import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shouldRetryQuery } from '../../app/providers';
import { safetyStore } from '../lib/safetyStore';
import { apiRequest, registerApiAuthHooks } from './client';
import { ApiError } from './errors';

describe('apiRequest', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    safetyStore.dismiss();
    registerApiAuthHooks({});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
    safetyStore.dismiss();
  });

  it('menyertakan credentials: include dan header X-Requested-With pada metode tulis', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: 'success', data: { ok: true } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const res = await apiRequest<{ ok: boolean }>('/checkins', {
      method: 'POST',
      body: { mood: 3 },
    });

    expect(res.data.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-Requested-With']).toBe('mindbalance');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('tidak menyertakan X-Requested-With pada GET dan tetap membawa credentials', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: 'success', data: { status: 'ok' } }), {
        status: 200,
      }),
    );

    await apiRequest('/health');
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.credentials).toBe('include');
    const headers = init.headers as Record<string, string>;
    expect(headers['X-Requested-With']).toBeUndefined();
  });

  it('membuka safetyStore saat respons membawa safety.triggered = true', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: { id: 'r1' },
          safety: { triggered: true, tier: 2, reasons: ['TEXT_MATCH'], screen: 'crisis' },
        }),
        { status: 200 },
      ),
    );

    await apiRequest('/reflections/2026-12-02', { method: 'PUT', body: { hard: 'tes' } });
    expect(safetyStore.getSnapshot().active).toEqual({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });
  });

  it('memanggil hook 401 dan melempar ApiError berstruktur', async () => {
    const onUnauthorized = vi.fn();
    registerApiAuthHooks({ onUnauthorized });

    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'error',
          error: { code: 'UNAUTHENTICATED', message: 'Silakan masuk terlebih dahulu.' },
        }),
        { status: 401 },
      ),
    );

    await expect(apiRequest('/me')).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('memanggil hook 403 CONSENT_REQUIRED', async () => {
    const onConsentRequired = vi.fn();
    registerApiAuthHooks({ onConsentRequired });

    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'error',
          error: { code: 'CONSENT_REQUIRED', message: 'Perlu persetujuan privasi.' },
        }),
        { status: 403 },
      ),
    );

    await expect(apiRequest('/checkins/latest')).rejects.toMatchObject({
      status: 403,
      code: 'CONSENT_REQUIRED',
    });
    expect(onConsentRequired).toHaveBeenCalledTimes(1);
  });

  it('melempar ApiError REQUEST_TIMEOUT saat permintaan melampaui batas waktu', async () => {
    fetchMock.mockImplementation((_url: string, init?: RequestInit) => {
      return new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('The operation was aborted.', 'AbortError'));
        });
      });
    });

    await expect(apiRequest('/me', { timeoutMs: 25 })).rejects.toMatchObject({
      status: 0,
      code: 'REQUEST_TIMEOUT',
    });
  });

  it('shouldRetryQuery tidak mengulang error 4xx dan mengulang maks 1x untuk 5xx/jaringan', () => {
    expect(shouldRetryQuery(0, new ApiError(404, { code: 'NOT_FOUND', message: 'Tidak ada' }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(422, { code: 'VALIDATION_ERROR', message: 'Salah' }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(500, { code: 'INTERNAL_ERROR', message: 'Server' }))).toBe(true);
    expect(shouldRetryQuery(1, new ApiError(500, { code: 'INTERNAL_ERROR', message: 'Server' }))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError(0, { code: 'NETWORK_ERROR', message: 'Putus' }))).toBe(true);
  });
});
