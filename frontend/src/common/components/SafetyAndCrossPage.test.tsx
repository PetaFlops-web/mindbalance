import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { safetyStore } from '../lib/safetyStore';
import { AiStatusNote } from './AiStatusNote';
import { HelpFab } from './HelpFab';
import { SafetyGate } from './SafetyGate';
import { SampleDataBanner } from './SampleDataBanner';
import { WarmWelcome } from './WarmWelcome';

describe('Komponen lintas halaman', () => {
  afterEach(() => {
    safetyStore.dismiss();
  });

  it('HelpFab tampil pada rute aplikasi utama (/beranda) dan disembunyikan pada rute publik/onboarding', () => {
    const { unmount } = renderWithProviders(<HelpFab />, { initialEntries: ['/beranda'] });
    expect(screen.getByRole('link', { name: /butuh bantuan sekarang/i })).toHaveAttribute(
      'href',
      '/bantuan/sekarang',
    );
    unmount();

    for (const hiddenRoute of ['/', '/masuk', '/daftar', '/setuju', '/mulai/ukur', '/bantuan/sekarang']) {
      const view = renderWithProviders(<HelpFab />, { initialEntries: [hiddenRoute] });
      expect(
        screen.queryByRole('link', { name: /butuh bantuan sekarang/i }),
      ).not.toBeInTheDocument();
      view.unmount();
    }
  });

  it('SafetyGate merender layar Tingkat 1 (gentle) dan dapat ditutup', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SafetyGate />);
    safetyStore.open({
      triggered: true,
      tier: 1,
      reasons: ['STRESS_HIGH_DAILY'],
      screen: 'gentle',
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /lanjutkan dengan tenang/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /lanjutkan dengan tenang/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('SafetyGate merender layar Tingkat 2 (crisis) dengan tombol kembali ke aplikasi', async () => {
    const user = userEvent.setup();
    renderWithProviders(<SafetyGate />);
    safetyStore.open({
      triggered: true,
      tier: 2,
      reasons: ['TEXT_MATCH'],
      screen: 'crisis',
    });

    expect(await screen.findByText(/kami/i)).toBeInTheDocument();
    expect(screen.getByText(/ajak orang yang kamu percaya/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /kembali ke aplikasi/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('WarmWelcome bebas kata terlarang dan SampleDataBanner tampil untuk akun sampel', () => {
    const { container } = renderWithProviders(
      <>
        <WarmWelcome visible />
        <SampleDataBanner isSample />
        <AiStatusNote />
      </>,
    );

    const text = container.textContent?.toLowerCase() ?? '';
    expect(text).toContain('senang melihatmu kembali');
    expect(text).toContain('data contoh');
    expect(text).not.toContain('gagal');
    expect(text).not.toContain('streak');
    expect(text).not.toContain('malas');
  });
});
