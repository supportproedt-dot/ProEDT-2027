import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  GraduationCap,
  UserCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';

const FEATURE_ICONS = [CalendarDays, GraduationCap, UserCheck, BookOpen];

export function FeaturesPage() {
  const { navigate, siteConfig } = useApp();
  const f = siteConfig.pages.features;
  return (
    <PublicLayout>
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20">
        <div className="max-w-2xl mb-12">
          <p className="text-[13px] font-semibold tracking-wide mb-3 text-[var(--accent-text)]">
            {f.eyebrow}
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
            {f.title}
          </h1>
          <p className="mt-4 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {f.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {f.cards.map((card, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            return (
              <article
                key={idx}
                className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-7 shadow-xs flex flex-col gap-3"
              >
                <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-[20px] font-bold text-slate-900 dark:text-slate-100 font-display mt-1">
                  {card.title}
                </h2>
                <p className="text-[14.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {card.body}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-12 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
              {f.ctaTitle}
            </h2>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1">
              {f.ctaBody}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/documentation')}
              className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13.5px] font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              Documentation
            </button>
            <button
              type="button"
              onClick={() => navigate('/organisation')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-white text-[13.5px] font-semibold hover:opacity-90 cursor-pointer bg-[var(--accent)]"
            >
              <span>Organisation</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
