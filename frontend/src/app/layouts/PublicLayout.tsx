import { Link, Outlet, useLocation } from 'react-router-dom';
import { BrandLogo } from '../../common/ui';

export function PublicLayout() {
  const location = useLocation();
  const isHelpNow = location.pathname === '/bantuan/sekarang';

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-subtle)] bg-white">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold text-[var(--text-1)]">
            <BrandLogo size="sm" />
            <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
          </Link>

          <nav aria-label="Navigasi publik" className="flex items-center gap-3">
            {isHelpNow ? (
              <Link
                to="/"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-subtle)] bg-white px-5 py-2 text-sm font-semibold text-[var(--text-1)] hover:bg-[var(--surface-soft)]"
              >
                Kembali ke awal
              </Link>
            ) : (
              <Link
                to="/bantuan/sekarang"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--help-fab-bg)] px-4 py-2 text-sm font-semibold text-[var(--help-fab-text)] shadow-xs hover:bg-[var(--help-fab-hover)]"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  aria-hidden="true"
                >
                  <path d="M10 15.8S4 11.8 4 7.5A3.3 3.3 0 0 1 10 5.4a3.3 3.3 0 0 1 6 2.1c0 4.3-6 8.3-6 8.3Z" />
                </svg>
                <span>Butuh bantuan sekarang</span>
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main
        className={[
          'mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pt-6 pb-28 sm:px-8 sm:pt-8 md:pb-24',
          isHelpNow ? '' : 'sm:justify-center',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Outlet />
      </main>
    </div>
  );
}
