import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../../../common/ui';

export interface AuthSplitLayoutProps {
  heading: string;
  description?: string;
  steps?: string[];
  footerTitle: string;
  footerBody: string;
  mobileSwitchLabel: string;
  mobileSwitchTo: string;
  children: ReactNode;
}

export function AuthSplitLayout({
  heading,
  description,
  steps,
  footerTitle,
  footerBody,
  mobileSwitchLabel,
  mobileSwitchTo,
  children,
}: AuthSplitLayoutProps) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-canvas)] lg:grid lg:grid-cols-[0.92fr_1.08fr]">
      {/* Header gelap ringkas khusus mobile & tablet */}
      <div className="bg-[#0c2030] text-white lg:hidden">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5 text-lg font-bold text-white">
            <BrandLogo size="sm" />
            <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
          </Link>
          <Link
            to={mobileSwitchTo}
            className="inline-flex min-h-[44px] items-center rounded-full border border-white/20 px-4 py-1.5 text-sm font-semibold text-white hover:bg-white/10"
          >
            {mobileSwitchLabel}
          </Link>
        </div>
        <div className="bg-[#0c2030] leading-none" aria-hidden="true">
          <svg
            viewBox="0 0 1440 36"
            preserveAspectRatio="none"
            className="-mb-px block h-5 w-full text-[var(--bg-canvas)]"
          >
            <path
              d="M0,14 C360,36 720,0 1080,22 C1260,32 1360,22 1440,12 L1440,36 L0,36 Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>

      {/* Panel kiri gelap dengan tepi gelombang vertikal khusus desktop */}
      <aside
        aria-label="Informasi MindBalance"
        className="relative hidden flex-col justify-between bg-[#0c2030] px-10 py-10 text-white lg:flex xl:px-14 xl:py-12"
      >
        <div>
          <Link to="/" className="inline-flex w-fit items-center gap-2.5 text-lg font-bold text-white">
            <BrandLogo size="sm" />
            <span style={{ fontFamily: 'var(--font-display)' }}>MindBalance</span>
          </Link>
        </div>

        <div className="my-auto flex max-w-md flex-col gap-6 py-8">
          <h2 className="text-[32px] font-bold leading-[1.18] tracking-tight text-white xl:text-[38px]">
            {heading}
          </h2>

          {description ? (
            <p className="text-base leading-relaxed text-[#cbd9e4]">{description}</p>
          ) : null}

          {steps && steps.length > 0 ? (
            <ol className="flex flex-col gap-4">
              {steps.map((step, index) => (
                <li key={step} className="flex items-start gap-3.5 text-[15px] leading-relaxed text-[#dce7f0]">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#4fd1c5] text-xs font-bold text-[#0b1f2e]">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          ) : null}
        </div>

        <div className="max-w-md pt-4">
          <p className="text-sm font-bold text-white">{footerTitle}</p>
          <p className="mt-1 text-xs leading-relaxed text-[#b8cad8] sm:text-[13px]">{footerBody}</p>
        </div>

        <svg
          viewBox="0 0 80 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-0 -right-12 bottom-0 h-full w-16 text-[#0c2030]"
        >
          <path
            d="M0,0 L34,0 C58,210 14,420 52,650 C70,760 40,840 30,900 L0,900 Z"
            fill="currentColor"
          />
        </svg>
      </aside>

      {/* Kolom kanan: kartu formulir terpusat */}
      <div className="flex flex-1 items-center justify-center bg-[var(--bg-canvas)] px-4 pt-5 pb-24 sm:px-8 sm:pt-8 lg:py-12 lg:pr-10 lg:pl-16">
        <div className="w-full max-w-[440px] rounded-[24px] border border-[var(--border-subtle)]/70 bg-white p-6 shadow-[0_12px_36px_rgba(11,31,46,0.08)] sm:p-9">
          {children}
        </div>
      </div>
    </div>
  );
}
