import { AppError } from '../lib/httpResponse.js';

export function getAuthUser<T extends { id: string; timezone: string }>(
  authUser?: T | null,
): T {
  if (!authUser) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Silakan masuk terlebih dahulu.');
  }

  return authUser;
}   