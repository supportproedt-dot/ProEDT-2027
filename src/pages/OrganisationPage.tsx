import { ArrowRight, Database, Layers, School, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';

const SPACE_ICONS = [ShieldCheck, Database, School];

export function OrganisationPage() {
  const { navigate, siteConfig } = useApp();
  const org = siteConfig.pages.organisation;
  const host = siteConfig.publicHost;

  return (
    <PublicLayout>
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-semibold tracking-wide mb-3 text-[var(--accent-text)]">
            {org.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
            {org.title}
          </h1>
          <p className="mt-4 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {org.subtitle}
          </p>
        </div>

        <div className="mb-14">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-slate-900 dark:text-slate-100 mb-5">
            <Layers className="w-4 h-4 text-[var(--accent-text)]" />
            <span>{org.spacesTitle}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {org.spaces.map((space, idx) => {
              const Icon = SPACE_ICONS[idx % SPACE_ICONS.length];
              const featured = idx === 1;
              return (
                <article
                  key={idx}
                  className={`rounded-2xl border p-6 shadow-xs flex flex-col gap-3 bg-white dark:bg-[#131B24] ${
                    featured
                      ? 'border-slate-300 dark:border-slate-700 ring-1 ring-slate-200 dark:ring-slate-700'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      featured
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
                    {space.title}
                  </h2>
                  <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed flex-1">
                    {space.body}
                  </p>
                  <p className="text-[12.5px] font-mono pt-3 border-t border-slate-100 dark:border-slate-800 truncate text-[var(--accent-text)]">
                    {host}
                    {space.foot || '/'}
                  </p>
                </article>
              );
            })}
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 font-display mb-6">
            {org.stepsTitle}
          </h2>
          <div className="space-y-4">
            {org.steps.map((step, idx) => (
              <article
                key={idx}
                className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row gap-5 shadow-xs"
              >
                <div className="text-[22px] font-mono font-bold shrink-0 w-12 text-[var(--accent-text)]">
                  {step.meta || `0${idx + 1}`}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
                    {step.title}
                  </h3>
                  <p className="text-[14.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                    {step.body}
                  </p>
                  {step.foot && (
                    <p className="text-[12.5px] font-mono text-slate-500 dark:text-slate-400 mt-3">
                      {step.foot}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/console')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-white text-[14px] font-semibold hover:opacity-90 cursor-pointer bg-[var(--accent)]"
          >
            <span>Accéder à la console Super Admin</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/annuaire')}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[14px] font-medium cursor-pointer"
          >
            <span>Parcourir l’annuaire</span>
          </button>
        </div>
      </section>
    </PublicLayout>
  );
}
