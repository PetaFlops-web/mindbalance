import type { ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { SampleDataBanner } from '../../common/components/SampleDataBanner';
import { BrandLogo } from '../../common/ui';
import { useMeQuery } from '../../features/auth/api';

interface NavMenuItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const MAIN_MENUS: NavMenuItem[] = [
  {
    to: '/beranda',
    label: 'Beranda',
    icon: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M3 9.2 10 3.5l7 5.7V16.5a1 1 0 0 1-1 1h-4v-4.8H8v4.8H4a1 1 0 0 1-1-1V9.2Z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    to: '/perkembangan',
    label: 'Perkembangan',
    icon: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M3.5 14.5 8 10l3.2 3.2L16.5 7.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M13 7.5h3.5V11" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    to: '/bantuan',
    label: 'Bantuan',
    icon: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M10 15.8S4 11.8 4 7.5A3.3 3.3 0 0 1 10 5.4a3.3 3.3 0 0 1 6 2.1c0 4.3-6 8.3-6 8.3Z" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    to: '/profil',
    label: 'Profil',
    icon: (
      <svg className="h-5 w-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <circle cx="10" cy="6.5" r="3" />
        <path d="M4.2 16.5a5.8 5.8 0 0 1 11.6 0" strokeLinecap="round" />
      </svg>
    ),
  },
];

export function AppShell() {
  const { data: me } = useMeQuery();
  const avatarInitial = (me?.email?.[0] ?? 'M').toUpperCase();
  const displayName = me?.email ? me.email.split('@')[0] ?? 'Mahasiswa' : 'Mahasiswa';

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)] md:flex-row">
      {/* Mobile Slim Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-subtle)] bg-white px-4 md:hidden">
        <Link to="/beranda" className="inline-flex items-center gap-2.5 text-lg font-bold text-[var(--text-1)]">
          <BrandLogo size="sm" />
          <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
        </Link>
      </header>

      {/* Desktop Persistent Left Sidebar (256px) */}
      <aside
        aria-label="Sidebar navigasi"
        className="hidden md:flex md:w-64 md:shrink-0 md:border-r md:border-[var(--border-subtle)] md:bg-white md:shadow-[var(--shadow-sidebar)]"
      >
        <div className="sticky top-0 flex h-screen w-full flex-col justify-between px-5 py-6">
          <div>
            <Link
              to="/beranda"
              className="inline-flex items-center gap-2.5 px-2 text-xl font-bold text-[var(--text-1)]"
            >
              <BrandLogo />
              <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
            </Link>

            <nav aria-label="Menu utama" className="mt-8 flex flex-col gap-1.5">
              {MAIN_MENUS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      'flex min-h-[46px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-[15px] transition-colors',
                      isActive
                        ? 'bg-[var(--surface-tint)] font-semibold text-[var(--accent-deep)]'
                        : 'font-medium text-[var(--text-2)] hover:bg-[var(--surface-soft)] hover:text-[var(--text-1)]',
                    ].join(' ')
                  }
                >
                  {item.icon}
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
          </div>

          <Link
            to="/profil"
            className="flex items-center gap-3 rounded-xl bg-[var(--surface-soft)] p-3 transition-colors hover:bg-[var(--surface-tint)]"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--accent-mint)] text-base font-bold text-[var(--accent-text)]"
            >
              {avatarInitial}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold capitalize text-[var(--text-1)]">
                {displayName}
              </span>
              <span className="block text-xs text-[var(--text-2)]">Ruang tenangmu</span>
            </span>
          </Link>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 px-4 pt-6 pb-36 sm:px-8 sm:pt-8 md:px-10 md:pb-24">
        <div className="mx-auto flex w-full max-w-[944px] flex-col gap-6">
          <SampleDataBanner />
          <Outlet />
        </div>
      </main>

      {/* Mobile Floating Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-around rounded-3xl border border-[var(--border-subtle)] bg-white px-2 py-1.5 shadow-[var(--shadow-card)] md:hidden"
      >
        {MAIN_MENUS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              [
                'flex min-h-[48px] flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-xs transition-colors',
                isActive
                  ? 'bg-[var(--accent-tint)] font-semibold text-[var(--accent-forest)]'
                  : 'font-medium text-[var(--text-2)]',
              ].join(' ')
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
