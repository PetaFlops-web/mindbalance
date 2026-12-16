import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

const FIELD_VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url');
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/**
 * Mengenkripsi teks sensitif dengan AES-256-GCM berformat `v1:iv:ciphertext:tag`.
 */
export function encryptField(
  plaintext: string,
  key: Buffer = env.FIELD_ENCRYPTION_KEY_BUF,
): string {
  if (key.length !== 32) {
    throw new Error('Kunci enkripsi AES-256-GCM harus berukuran 32 byte');
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [
    FIELD_VERSION,
    iv.toString('base64url'),
    ciphertext.toString('base64url'),
    tag.toString('base64url'),
  ].join(':');
}

/**
 * Mendekripsi nilai kolom terenkripsi berformat `v1:iv:ciphertext:tag`.
 */
export function decryptField(
  encoded: string,
  key: Buffer = env.FIELD_ENCRYPTION_KEY_BUF,
): string {
  if (key.length !== 32) {
    throw new Error('Kunci enkripsi AES-256-GCM harus berukuran 32 byte');
  }
  const parts = encoded.split(':');
  if (parts.length !== 4 || parts[0] !== FIELD_VERSION) {
    throw new Error('Format ciphertext tidak valid');
  }

  const [, ivB64, ctB64, tagB64] = parts;
  if (!ivB64 || ctB64 === undefined || !tagB64) {
    throw new Error('Komponen ciphertext tidak lengkap');
  }

  const iv = Buffer.from(ivB64, 'base64url');
  const ciphertext = Buffer.from(ctB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');

  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new Error('Panjang IV atau auth tag tidak valid');
  }

  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}
