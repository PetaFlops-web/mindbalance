import { frontendEnv } from '../config/env';
import { safetyStore, type SafetyPayload } from '../lib/safetyStore';
import { ApiError, type ApiErrorPayload } from './errors';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface ApiSuccessEnvelope<T> {
  status: 'success';
  data: T;
  safety?: SafetyPayload;
}

interface ApiFailureEnvelope {
  status: 'error';
  error: ApiErrorPayload;
}

export const DEFAULT_REQUEST_TIMEOUT_MS = 15_000;

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** Dipanggil saat server mengembalikan 401 UNAUTHENTICATED */
  skipUnauthorizedHook?: boolean;
}

type UnauthorizedHandler = () => void;
type ConsentRequiredHandler = () => void;

let onUnauthorized: UnauthorizedHandler | null = null;
let onConsentRequired: ConsentRequiredHandler | null = null;

export function registerApiAuthHooks(handlers: {
  onUnauthorized?: UnauthorizedHandler;
  onConsentRequired?: ConsentRequiredHandler;
}): void {
  onUnauthorized = handlers.onUnauthorized ?? null;
  onConsentRequired = handlers.onConsentRequired ?? null;
}

const WRITE_METHODS = new Set<HttpMethod>(['POST', 'PUT', 'PATCH', 'DELETE']);

function buildUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${frontendEnv.apiBaseUrl}${normalized}`;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<{ data: T; safety?: SafetyPayload }> {
  const method: HttpMethod = options.method ?? 'GET';
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (WRITE_METHODS.has(method)) {
    headers['X-Requested-With'] = 'mindbalance';
  }

  let encodedBody: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    encodedBody = JSON.stringify(options.body);
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const externalSignal = options.signal;
  function handleExternalAbort(): void {
    controller.abort(externalSignal?.reason);
  }
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', handleExternalAbort, { once: true });
    }
  }

  const timeoutId =
    timeoutMs > 0
      ? globalThis.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers,
      credentials: 'include',
      body: encodedBody,
      signal: controller.signal,
    });
  } catch (networkErr) {
    if (timedOut) {
      throw new ApiError(0, {
        code: 'REQUEST_TIMEOUT',
        message: 'Permintaan memakan waktu terlalu lama. Periksa koneksi lalu coba lagi.',
      });
    }
    if (networkErr instanceof DOMException && networkErr.name === 'AbortError') {
      throw networkErr;
    }
    throw new ApiError(0, {
      code: 'NETWORK_ERROR',
      message: 'Belum tersimpan atau koneksi terganggu. Coba lagi ya.',
    });
  } finally {
    if (timeoutId !== null) {
      globalThis.clearTimeout(timeoutId);
    }
    if (externalSignal) {
      externalSignal.removeEventListener('abort', handleExternalAbort);
    }
  }

  if (response.status === 204) {
    return { data: undefined as T };
  }

  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw new ApiError(response.status, {
      code: 'INVALID_RESPONSE',
      message: 'Respons server tidak dapat dibaca. Silakan coba lagi.',
    });
  }

  if (!response.ok) {
    const failure = parsed as Partial<ApiFailureEnvelope>;
    const payload: ApiErrorPayload = failure.error ?? {
      code: 'HTTP_ERROR',
      message: 'Terjadi kendala saat menghubungi layanan.',
    };

    if (response.status === 401 && !options.skipUnauthorizedHook) {
      onUnauthorized?.();
    } else if (response.status === 403 && payload.code === 'CONSENT_REQUIRED') {
      onConsentRequired?.();
    }

    throw new ApiError(response.status, payload);
  }

  const envelope = parsed as ApiSuccessEnvelope<T>;
  if (envelope.safety?.triggered) {
    safetyStore.open(envelope.safety);
  }

  return {
    data: envelope.data,
    safety: envelope.safety,
  };
}

/**
 * Mengunduh berkas JSON ekspor data pribadi pengguna (GET /api/me/export).
 */
export async function downloadExportJson(): Promise<{ filename: string; blob: Blob }> {
  const response = await fetch(buildUrl('/me/export'), {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    let errorPayload: ApiErrorPayload = {
      code: 'EXPORT_FAILED',
      message: 'Gagal mengunduh ekspor data.',
    };
    try {
      const parsed = (await response.json()) as Partial<ApiFailureEnvelope>;
      if (parsed.error) errorPayload = parsed.error;
    } catch {
      // Abaikan jika bukan JSON
    }
    throw new ApiError(response.status, errorPayload);
  }

  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const filename = match?.[1] ?? 'mindbalance-export.json';
  const blob = await response.blob();
  return { filename, blob };
}
