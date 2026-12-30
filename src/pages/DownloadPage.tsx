import { ArrowRight, Laptop, Monitor, Smartphone } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';

const PLATFORM_ICONS = [Monitor, Laptop, Smartphone, Smartphone];
const PLATFORM_LABELS = ['Windows', 'macOS', 'Android', 'iOS'];

export function DownloadPage() {
  const { navigate, siteConfig } = useApp();
  const dl = siteConfig.pages.download;

  return (
    <PublicLayout>
      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-semibold tracking-wide mb-3 text-[var(--accent-text)]">
            {dl.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
            {dl.title}
          </h1>
          <p className="mt-4 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {dl.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {dl.platforms.map((p, idx) => {
            const Icon = PLATFORM_ICONS[idx % PLATFORM_ICONS.length];
            const label = PLATFORM_LABELS[idx % PLATFORM_LABELS.length];
            return (
              <article
                key={idx}
                className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="w-6 h-6" />
                    </div>
                    <div className="text-right">
                      <div className="text-[12px] font-semibold text-slate-500 dark:text-slate-400">
                        {p.meta || label}
                      </div>
                      <div className="text-[13px] font-mono text-slate-700 dark:text-slate-200 mt-0.5">
                        Bientôt
                      </div>
                    </div>
                  </div>
                  <h2 className="text-[20px] font-bold text-slate-900 dark:text-slate-100 mt-5 font-display">
                    {p.title}
                  </h2>
                  {p.sub && (
                    <p className="text-[12.5px] font-mono text-slate-500 dark:text-slate-400 mt-1">
                      {p.sub}
                    </p>
                  )}
                  <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mt-3">
                    {p.body}
                  </p>
                </div>
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F161E] text-[13px] font-medium text-slate-500 dark:text-slate-400">
                    {p.foot || 'Bientôt disponible'}
                  </span>
                  <span className="text-[12px] text-slate-400">{label}</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-10 p-5 rounded-2xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p>{dl.footerNotice}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold shrink-0 hover:underline cursor-pointer text-[var(--accent-text)]"
          >
            <span>Utiliser la version web</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </PublicLayout>
  );
}
