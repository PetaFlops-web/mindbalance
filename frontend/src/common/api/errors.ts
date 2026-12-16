export interface ApiErrorDetail {
  path: string;
  issue: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: ApiErrorDetail[];
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: ApiErrorDetail[];

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code;
    this.details = payload.details;
  }
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof ApiError;
}

/**
 * Mengembalikan pesan error yang ramah dan aman untuk ditampilkan ke pengguna.
 */
export function getFriendlyErrorMessage(
  err: unknown,
  fallback = 'Terjadi kendala sementara. Coba lagi beberapa saat lagi.',
): string {
  if (isApiError(err)) {
    return err.message || fallback;
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return fallback;
  }
  return fallback;
}
