import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptField,
  encryptField,
  generateSessionToken,
  sha256Hex,
} from '../../src/lib/crypto.js';
import { hashPassword, verifyPassword } from '../../src/lib/password.js';

describe('crypto & password utilities', () => {
  const testKey = createHash('sha256').update('unit-test-key').digest();

  it('encryptField dan decryptField melakukan round-trip dengan IV acak', () => {
    const plain = 'Hari ini tugas menumpuk tetapi saya mencoba tenang.';
    const enc1 = encryptField(plain, testKey);
    const enc2 = encryptField(plain, testKey);

    expect(enc1).toMatch(/^v1:[^:]+:[^:]+:[^:]+$/);
    expect(enc1).not.toBe(enc2);
    expect(decryptField(enc1, testKey)).toBe(plain);
    expect(decryptField(enc2, testKey)).toBe(plain);
  });

  it('encryptField dan decryptField mendukung string kosong', () => {
    const enc = encryptField('', testKey);
    expect(decryptField(enc, testKey)).toBe('');
  });

  it('decryptField menolak ciphertext yang dimodifikasi atau kunci salah', () => {
    const enc = encryptField('teks rahasia', testKey);
    const parts = enc.split(':');
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:AAAAAAAAAAAAAAAAAAAAAA`;
    expect(() => decryptField(tampered, testKey)).toThrow();

    const wrongKey = createHash('sha256').update('wrong-key').digest();
    expect(() => decryptField(enc, wrongKey)).toThrow();
  });

  it('generateSessionToken unik dan sha256Hex deterministik', () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(sha256Hex(t1)).toHaveLength(64);
    expect(sha256Hex(t1)).toBe(sha256Hex(t1));
  });

  it('hashPassword memakai argon2id dan memverifikasi sandi dengan benar', async () => {
    const hash = await hashPassword('sandikuat123');
    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(verifyPassword(hash, 'sandikuat123')).resolves.toBe(true);
    await expect(verifyPassword(hash, 'salahsandi')).resolves.toBe(false);
    await expect(verifyPassword('bukan-hash', 'sandikuat123')).resolves.toBe(false);
  });
});
