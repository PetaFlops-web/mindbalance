import { Link, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '../../common/ui';

export function PublicLayout() {
  const location = useLocation();
  const isHelpNow = location.pathname === '/bantuan/sekarang';
  const isLanding = location.pathname === '/';
  const isAuthSplit = location.pathname === '/daftar' || location.pathname === '/masuk';
  const isConsent = location.pathname === '/setuju';
  const isOnboardingFlow = location.pathname.startsWith('/mulai/');
  const hideTopBar = isAuthSplit || isConsent || isOnboardingFlow;

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)]">
      {hideTopBar ? null : (
        <header
          className={
            isLanding
              ? 'bg-[var(--bg-canvas)]'
              : 'border-b border-[var(--border-subtle)] bg-white'
          }
        >
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 lg:px-10">
            <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold text-[var(--text-1)]">
              <BrandLogo size="sm" />
              <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
            </Link>

            {isHelpNow ? (
              <nav aria-label="Navigasi publik" className="flex items-center">
                <Link
                  to="/"
                  className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-subtle)] bg-white px-4 py-2 text-sm font-semibold text-[var(--text-1)] hover:bg-[var(--surface-soft)] sm:px-5"
                >
                  Kembali ke awal
                </Link>
              </nav>
            ) : (
              <nav
                aria-label="Navigasi masuk"
                className={
                  isLanding
                    ? 'flex items-center gap-1.5 sm:gap-2.5'
                    : 'hidden items-center gap-2.5 sm:flex'
                }
              >
                <Link
                  to="/masuk"
                  className="inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-sm font-semibold text-[var(--text-slate)] hover:bg-white/80 sm:px-4"
                >
                  Masuk
                </Link>
                <Link
                  to="/daftar"
                  className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-text)] shadow-xs hover:bg-[var(--accent-hover)] sm:px-5"
                >
                  Buat akun
                </Link>
              </nav>
            )}
          </div>
        </header>
      )}

      <main
        className={
          isLanding || hideTopBar
            ? 'flex w-full flex-1 flex-col'
            : [
                'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-5 sm:px-8 sm:pt-8 lg:px-10',
                isHelpNow ? 'pb-12' : 'justify-center pb-24 md:pb-12',
              ].join(' ')
        }
      >
        <Outlet />
      </main>
    </div>
  );
}
