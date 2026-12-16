import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../../common/ui';
import { useHelpGuideQuery } from '../api';

export function HelpNowPage() {
  const { data, isLoading, isError, refetch } = useHelpGuideQuery();
  const [activeIndex, setActiveIndex] = useState(0);
  const [checkedStepsByKey, setCheckedStepsByKey] = useState<Record<string, number[]>>({});

  const calmingSteps = data?.calmingSteps ?? [];
  const currentGroup = calmingSteps[activeIndex] ?? calmingSteps[0] ?? null;
  const isLast = activeIndex >= calmingSteps.length - 1;
  const currentChecked = currentGroup ? checkedStepsByKey[currentGroup.key] ?? [] : [];

  function toggleStep(groupKey: string, stepIdx: number): void {
    setCheckedStepsByKey((prev) => {
      const existing = prev[groupKey] ?? [];
      const next = existing.includes(stepIdx)
        ? existing.filter((idx) => idx !== stepIdx)
        : [...existing, stepIdx];
      return { ...prev, [groupKey]: next };
    });
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Banner empatik atas selaras FigCraft */}
      <Card
        tone="white"
        className="rounded-[24px] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-forest)]">
            Akses Publik · Tanpa Login
          </span>
          <span className="text-xs font-medium text-[var(--text-2)]">
            Tidak mengirim catatanmu ke siapa pun
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-normal tracking-tight text-[var(--text-1)] sm:text-4xl">
          Kami <span className="font-extrabold">peduli</span> denganmu.{' '}
          <span className="font-bold">
            {data?.empatheticHeadline ?? 'Ambil napas pelan sejenak.'}
          </span>
        </h1>
        <p className="mt-2.5 max-w-3xl text-base leading-relaxed text-[var(--text-2)]">
          {data?.reassuranceNote ??
            'Kamu tetap memegang kendali penuh. Aplikasi ini tidak memblokir akunmu, tidak membuat diagnosis, dan tidak mengirim catatanmu ke pihak mana pun.'}
        </p>
      </Card>

      {/* Grid 2 kolom v2: Panduan menenangkan diri (kiri) + Dukungan & Kontak (kanan) */}
      <div className="grid items-start gap-6 lg:grid-cols-[1.55fr_1fr]">
        <div className="flex flex-col gap-4">
          {isLoading ? (
            <Card tone="white" className="p-8 text-center">
              <p className="text-base text-[var(--text-2)]">Memuat panduan menenangkan diri...</p>
            </Card>
          ) : isError || !data || !currentGroup ? (
            <Card
              tone="white"
              className="flex flex-col items-center gap-4 p-8 text-center"
            >
              <p className="text-base text-[var(--text-1)]">
                Panduan lengkap belum berhasil dimuat dari server. Kamu tetap bisa menarik napas
                dalam 4 hitungan, tahan 4 hitungan, lalu hembuskan perlahan 6 hitungan.
              </p>
              <Button onClick={() => void refetch()}>Muat ulang panduan</Button>
            </Card>
          ) : (
            <Card
              tone="white"
              className="flex flex-col gap-6 p-6 sm:p-8"
            >
              {/* Pemilih tab langkah menenangkan diri */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pilih latihan tenang">
                  {calmingSteps.map((group, idx) => {
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={group.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveIndex(idx)}
                        className={[
                          'min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer',
                          active
                            ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-xs'
                            : 'bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--accent-tint)]',
                        ].join(' ')}
                      >
                        Langkah {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-forest)]">
                  ± {Math.max(1, Math.round(currentGroup.durationSec / 60))} menit
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-[var(--text-1)] sm:text-2xl">
                  {currentGroup.title}
                </h2>
                <p className="mt-1 text-sm text-[var(--text-2)]">
                  Ikuti perlahan sesuai ritmemu. Sentuh langkah di bawah jika ingin menandainya.
                </p>
              </div>

              <ol className="flex flex-col gap-3">
                {currentGroup.steps.map((step, stepIdx) => {
                  const isChecked = currentChecked.includes(stepIdx);
                  return (
                    <li key={step}>
                      <button
                        type="button"
                        aria-pressed={isChecked}
                        onClick={() => toggleStep(currentGroup.key, stepIdx)}
                        className={[
                          'flex w-full min-h-[52px] items-start gap-3.5 rounded-2xl border p-4 text-left text-base transition-colors cursor-pointer',
                          isChecked
                            ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--text-1)]'
                            : 'border-[var(--border-subtle)] bg-[var(--surface-soft)] text-[var(--text-slate)] hover:bg-[var(--surface-tint)]',
                        ].join(' ')}
                      >
                        <span
                          aria-hidden="true"
                          className={[
                            'mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                            isChecked
                              ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                              : 'bg-white text-[var(--text-slate)] shadow-xs',
                          ].join(' ')}
                        >
                          {isChecked ? '✓' : stepIdx + 1}
                        </span>
                        <span className={isChecked ? 'line-through opacity-80' : undefined}>
                          {step}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <Button
                  variant="secondary"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                >
                  Langkah sebelumnya
                </Button>
                {isLast ? (
                  <Button variant="soft" onClick={() => setActiveIndex(0)}>
                    Ulangi dari langkah 1
                  </Button>
                ) : (
                  <Button onClick={() => setActiveIndex((prev) => prev + 1)}>
                    Lanjut langkah berikutnya
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Kolom kanan: Dukungan & kontak */}
        <aside className="flex flex-col gap-4">
          <div className="rounded-[20px] bg-[var(--accent-tint)] p-5">
            <p className="text-base font-bold text-[var(--text-1)]">Ajak orang yang kamu percaya</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-slate)]">
              {data?.trustedPersonPrompt ??
                'Teman, keluarga, atau dosen wali. Cukup bilang "aku butuh ditemani".'}
            </p>
          </div>

          <div className="rounded-[20px] border border-[var(--border-subtle)] bg-white p-5 shadow-xs">
            <p className="text-base font-bold text-[var(--text-1)]">Hubungi layanan bantuan</p>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-2)]">
              Konselor kampus, layanan psikologi terdekat, atau hotline dukungan darurat yang
              terverifikasi.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                to="/bantuan/direktori"
                className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--accent-deep)] px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[var(--accent-deep-hover)]"
              >
                Buka direktori bantuan
              </Link>
              <Link
                to="/beranda"
                className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--accent-deep)] bg-white px-5 py-2 text-sm font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)]"
              >
                Kembali ke aplikasi
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
