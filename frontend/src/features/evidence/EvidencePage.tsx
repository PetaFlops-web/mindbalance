import { Link } from 'react-router-dom';
import { Card } from '../../common/ui';
import { EVIDENCE_CONTENT } from '../../content/evidence.id';

export function EvidencePage() {
  return (
    <div className="flex w-full flex-col gap-5">
      <Card tone="white">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[var(--accent-tint)] px-3.5 py-1 text-sm font-semibold text-[var(--accent-forest)]">
            Dikelola oleh {EVIDENCE_CONTENT.maintainer}
          </span>
          <Link
            to="/profil"
            className="text-sm font-semibold text-[var(--accent-deep)] hover:underline"
          >
            Kembali ke Profil
          </Link>
        </div>

        <h1 className="mt-4 text-2xl font-bold text-[var(--text-1)] sm:text-3xl">
          {EVIDENCE_CONTENT.title}
        </h1>
        <p className="mt-2 text-base text-[var(--text-2)]">{EVIDENCE_CONTENT.subtitle}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-[var(--text-1)]">
          {EVIDENCE_CONTENT.problemSection.title}
        </h2>
        <p className="mt-2 text-base leading-relaxed text-[var(--text-slate)]">
          {EVIDENCE_CONTENT.problemSection.body}
        </p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-[var(--text-1)]">
          {EVIDENCE_CONTENT.approachSection.title}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-base text-[var(--text-slate)]">
          {EVIDENCE_CONTENT.approachSection.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-[var(--text-1)]">
          {EVIDENCE_CONTENT.instrumentSection.title}
        </h2>
        <p className="mt-2 font-semibold text-[var(--text-1)]">
          {EVIDENCE_CONTENT.instrumentSection.name}
        </p>
        <p className="mt-1 text-base text-[var(--text-slate)]">
          {EVIDENCE_CONTENT.instrumentSection.description}
        </p>
        <div className="mt-3 rounded-2xl bg-white p-4 text-sm text-[var(--text-2)]">
          <p>{EVIDENCE_CONTENT.instrumentSection.citation}</p>
          <p className="mt-1">{EVIDENCE_CONTENT.instrumentSection.translationDisclaimer}</p>
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-bold text-[var(--text-1)]">
          {EVIDENCE_CONTENT.limitsSection.title}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-base text-[var(--text-slate)]">
          {EVIDENCE_CONTENT.limitsSection.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
