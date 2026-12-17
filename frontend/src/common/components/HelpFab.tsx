import { Link, useLocation } from 'react-router-dom';

function isHiddenHelpFabRoute(pathname: string): boolean {
  return (
    pathname === '/' ||
    pathname === '/daftar' ||
    pathname === '/masuk' ||
    pathname === '/setuju' ||
    pathname.startsWith('/mulai/') ||
    pathname.startsWith('/bantuan/')
  );
}

/**
 * Tombol bantuan satu ketukan yang dirender di root (di luar Outlet)
 * dalam landmark <aside> dan hanya tampil saat pengguna berada di dalam aplikasi utama (sudah login).
 */
export function HelpFab() {
  const location = useLocation();

  if (isHiddenHelpFabRoute(location.pathname)) {
    return null;
  }

  return (
    <aside aria-label="Bantuan cepat">
      <Link
        to="/bantuan/sekarang"
        aria-label="Butuh bantuan sekarang"
        className="fixed right-4 bottom-24 z-40 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--help-fab-bg)] px-4 py-2 text-sm font-semibold text-[var(--help-fab-text)] shadow-md transition-colors hover:bg-[var(--help-fab-hover)] md:right-8 md:bottom-7 md:min-h-[46px] md:px-5 md:py-2.5"
      >
        <svg
          className="h-5 w-5 shrink-0"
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
    </aside>
  );
}
