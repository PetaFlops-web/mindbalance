import argon2 from 'argon2';

let dummyHashPromise: Promise<string> | null = null;

/**
 * Menghasilkan hash kata sandi menggunakan Argon2id sesuai.
 */
export async function hashPassword(plain: string): Promise<string> {
  return argon2.hash(plain, {
    type: argon2.argon2id,
  });
}

/**
 * Mengembalikan hash Argon2id dummy untuk menyamakan waktu komputasi login ketika email tidak ditemukan.
 */
export function getDummyPasswordHash(): Promise<string> {
  if (!dummyHashPromise) {
    dummyHashPromise = hashPassword('MindBalance-Dummy-Timing-Guard-2026!');
  }
  return dummyHashPromise;
}

/**
 * Memverifikasi kecocokan kata sandi terhadap hash Argon2id tersimpan.
 */
export async function verifyPassword(hash: string, plain: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plain);
  } catch {
    return false;
  }
}
