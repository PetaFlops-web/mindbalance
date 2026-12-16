import { Prisma } from '@prisma/client';
import { generateSessionToken, sha256Hex } from '../../lib/crypto.js';
import { AppError } from '../../lib/httpResponse.js';
import {
  getDummyPasswordHash,
  hashPassword,
  verifyPassword,
} from '../../lib/password.js';
import { SESSION_TTL_MS } from '../../middleware/auth.js';
import {
  createSessionForUser,
  createUserWithSession,
  deleteSessionById,
  findUserByEmail,
} from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export interface AuthResult {
  rawToken: string;
  expiresAt: Date;
  user: {
    id: string;
    email: string;
    isSample: boolean;
    adultConfirmedAt: string | null;
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah dipakai.');
  }

  const passwordHash = await hashPassword(input.password);
  const rawToken = generateSessionToken();
  const tokenHash = sha256Hex(rawToken);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  try {
    const { user } = await createUserWithSession({
      email: input.email,
      password: passwordHash,
      adultConfirmedAt: now,
      tokenHash,
      expiresAt,
    });

    return {
      rawToken,
      expiresAt,
      user: {
        id: user.id,
        email: user.email,
        isSample: user.isSample,
        adultConfirmedAt: user.adultConfirmedAt ? user.adultConfirmedAt.toISOString() : null,
      },
    };
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === 'P2002'
    ) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah dipakai.');
    }
    throw err;
  }
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await findUserByEmail(input.email);

  if (!user) {
    // Samakan latensi respons terhadap email terdaftar vs tidak terdaftar
    await verifyPassword(await getDummyPasswordHash(), input.password);
    throw new AppError(401, 'UNAUTHENTICATED', 'Email atau kata sandi tidak cocok.');
  }

  const valid = await verifyPassword(user.password, input.password);
  
  if (!valid) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Email atau kata sandi tidak cocok.');
  }

  const rawToken = generateSessionToken();
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await createSessionForUser(user.id, tokenHash, expiresAt);

  return {
    rawToken,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      isSample: user.isSample,
      adultConfirmedAt: user.adultConfirmedAt ? user.adultConfirmedAt.toISOString() : null,
    },
  };
}

export async function logoutUser(userId: string, sessionId: string): Promise<void> {
  await deleteSessionById(userId, sessionId);
}
