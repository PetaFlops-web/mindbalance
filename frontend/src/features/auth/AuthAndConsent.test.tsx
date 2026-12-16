import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { ConsentPage } from '../consent/ConsentPage';
import { RegisterPage } from './RegisterPage';

describe('RegisterPage & ConsentPage (validasi & error kontrak)', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('RegisterPage menolak pendaftaran bila usia 18+ belum dicentang', async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: 'error', error: { code: 'UNAUTHENTICATED', message: '' } }), {
        status: 401,
      }),
    );

    renderWithProviders(<RegisterPage />, { initialEntries: ['/daftar'] });
    await user.type(screen.getByLabelText(/email/i), 'mhs@kampus.ac.id');
    await user.type(screen.getByLabelText(/kata sandi/i), 'password123');
    await user.click(screen.getByRole('button', { name: 'Lanjut' }));

    expect(
      await screen.findByText(/kamu perlu mengonfirmasi berusia 18 tahun/i),
    ).toBeInTheDocument();
  });

  it('ConsentPage menampilkan checkbox AI bawaan tidak tercentang dan menangani 409 POLICY_VERSION_MISMATCH', async () => {
    const user = userEvent.setup();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/me')) {
        return new Response(
          JSON.stringify({
            status: 'success',
            data: {
              id: 'u1',
              email: 'mhs@kampus.ac.id',
              isSample: false,
              adultConfirmedAt: '2026-12-02T00:00:00Z',
              timezone: 'Asia/Jakarta',
              policyVersion: null,
              activePolicyVersion: '1.0.0',
              consentAt: null,
              consentOk: false,
              aiReflectionConsent: false,
              baselineDone: false,
              onboardingDone: false,
              lastActiveLocalDate: null,
              reassessment: { due: false },
            },
          }),
          { status: 200 },
        );
      }
      if (url.endsWith('/me/consent') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'error',
            error: { code: 'POLICY_VERSION_MISMATCH', message: 'Versi berubah' },
          }),
          { status: 409 },
        );
      }
      return new Response('{}', { status: 404 });
    });

    renderWithProviders(<ConsentPage />, { initialEntries: ['/setuju'] });

    const requiredBox = screen.getByLabelText(/saya paham dan menyetujui/i);
    const aiBox = screen.getByLabelText(/izinkan pemrosesan catatan refleksi/i);
    expect(aiBox).not.toBeChecked();

    await user.click(requiredBox);
    await user.click(screen.getByRole('button', { name: /setuju dan lanjut/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /muat ulang/i })).toBeInTheDocument();
    });
  });
});
