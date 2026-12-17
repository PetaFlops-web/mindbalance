import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequireAuth, RequireConsent, RequireOnboarded } from './OnboardingGuards';

function renderGuardRoutes(initialPath: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/masuk" element={<div>Halaman Masuk</div>} />
          <Route element={<RequireAuth />}>
            <Route path="/setuju" element={<div>Halaman Persetujuan</div>} />
          </Route>
          <Route element={<RequireConsent />}>
            <Route path="/mulai/ukur" element={<div>Halaman WHO-5 Awal</div>} />
            <Route path="/mulai/pengenalan" element={<div>Halaman Pengenalan</div>} />
          </Route>
          <Route element={<RequireOnboarded />}>
            <Route path="/beranda" element={<div>Halaman Beranda</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('OnboardingGuards', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it('mengarahkan tamu (401) ke /masuk', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ status: 'error', error: { code: 'UNAUTHENTICATED', message: 'No' } }), {
        status: 401,
      }),
    );
    renderGuardRoutes('/beranda');
    await waitFor(() => expect(screen.getByText('Halaman Masuk')).toBeInTheDocument());
  });

  it('mengarahkan user tanpa persetujuan ke /setuju', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            id: 'u1',
            email: 'a@kampus.ac.id',
            isSample: false,
            adultConfirmedAt: '2026-12-01T00:00:00Z',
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
      ),
    );
    renderGuardRoutes('/beranda');
    await waitFor(() => expect(screen.getByText('Halaman Persetujuan')).toBeInTheDocument());
  });

  it('mengarahkan user yang sudah setuju tapi belum baseline ke /mulai/ukur', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            id: 'u1',
            email: 'a@kampus.ac.id',
            isSample: false,
            adultConfirmedAt: '2026-12-01T00:00:00Z',
            timezone: 'Asia/Jakarta',
            policyVersion: '1.0.0',
            activePolicyVersion: '1.0.0',
            consentAt: '2026-12-01T00:00:00Z',
            consentOk: true,
            aiReflectionConsent: false,
            baselineDone: false,
            onboardingDone: false,
            lastActiveLocalDate: null,
            reassessment: { due: false },
          },
        }),
        { status: 200 },
      ),
    );
    renderGuardRoutes('/beranda');
    await waitFor(() => expect(screen.getByText('Halaman WHO-5 Awal')).toBeInTheDocument());
  });

  it('mengizinkan user penuh masuk ke /beranda', async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'success',
          data: {
            id: 'u1',
            email: 'a@kampus.ac.id',
            isSample: false,
            adultConfirmedAt: '2026-12-01T00:00:00Z',
            timezone: 'Asia/Jakarta',
            policyVersion: '1.0.0',
            activePolicyVersion: '1.0.0',
            consentAt: '2026-12-01T00:00:00Z',
            consentOk: true,
            aiReflectionConsent: false,
            baselineDone: true,
            onboardingDone: true,
            lastActiveLocalDate: null,
            reassessment: { due: false },
          },
        }),
        { status: 200 },
      ),
    );
    renderGuardRoutes('/beranda');
    await waitFor(() => expect(screen.getByText('Halaman Beranda')).toBeInTheDocument());
  });

  it('menampilkan LoadingState "Menyiapkan ruangmu..." saat status akun sedang dimuat', () => {
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    renderGuardRoutes('/beranda');
    expect(screen.getByRole('status')).toHaveTextContent(/menyiapkan ruangmu/i);
  });
});
