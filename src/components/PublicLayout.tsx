import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  LifeBuoy,
  Menu,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function BrandImage({
  size = 'md',
  alt,
  srcOverride,
}: {
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
  srcOverride?: string;
}) {
  const { siteConfig } = useApp();
  const [failed, setFailed] = useState(false);
  const src = srcOverride ?? siteConfig.logoUrl;
  const cls =
    size === 'sm'
      ? 'w-6 h-6 rounded'
      : size === 'lg'
        ? 'w-12 h-12 rounded-xl'
        : 'w-9 h-9 rounded-lg';

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${cls} bg-[var(--accent)] text-white flex items-center justify-center shrink-0`}
      >
        <GraduationCap
          className={size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5'}
        />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt || siteConfig.siteName}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${cls} object-contain bg-white border border-slate-200/80 dark:border-slate-700 p-0.5 shrink-0`}
    />
  );
}

export function PublicLayout({
  children,
  showFloatingSupport = true,
  isHome = false,
}: {
  children: React.ReactNode;
  showFloatingSupport?: boolean;
  isHome?: boolean;
}) {
  const { route, navigate, darkMode, toggleDarkMode, user, openAuthModal, siteConfig } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNav = siteConfig.pages.nav.filter((n) => n.enabled);

  return (
    <div className="min-h-screen bg-[#FAFAF8] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="sticky top-0 z-30 bg-[#FAFAF8]/95 dark:bg-[#0F161E]/95 backdrop-blur border-b border-slate-200/80 dark:border-slate-800 no-print">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 min-h-16 py-2 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer"
          >
            <BrandImage />
            <span className="flex flex-col leading-none">
              <span className="text-[16px] font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display whitespace-nowrap">
                {siteConfig.siteName}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 whitespace-nowrap">
                {siteConfig.siteSubtitle}
              </span>
            </span>
          </button>

          <nav
            aria-label="Navigation principale"
            className="hidden lg:flex flex-1 min-w-0 items-center justify-center flex-wrap gap-x-1 gap-y-1 text-[13.5px] xl:text-[14px] text-slate-600 dark:text-slate-300"
          >
            {visibleNav.map((item) => {
              const active = route === item.path;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className={`px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'font-semibold bg-slate-200/70 dark:bg-slate-800/80 text-[var(--accent-text)]'
                      : 'hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Passer en mode clair' : 'Passer en mode sombre'}
              aria-label="Mode sombre"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => navigate('/console')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-[13.5px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer bg-[var(--accent)]"
              >
                <span>Ma console</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : isHome ? (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('superadmin')}
                  className="hidden sm:inline-flex px-3.5 py-2 rounded-lg text-[13.5px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Se connecter
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('superadmin')}
                  className="hidden sm:inline-flex px-4 py-2 rounded-lg text-white text-[13.5px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer bg-[var(--accent)]"
                >
                  S’inscrire
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('superadmin')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-[13.5px] font-semibold transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer bg-[var(--accent)]"
              >
                <span>Se connecter</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Menu"
              className="lg:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F161E] px-4 py-3 space-y-1">
            {visibleNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(item.path);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                  route === item.path
                    ? 'bg-slate-100 dark:bg-slate-800 text-[var(--accent-text)] font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) navigate('/console');
                  else openAuthModal('superadmin');
                }}
                className="flex-1 px-4 py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer"
              >
                {user ? 'Ma console' : 'Se connecter'}
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 w-full">{children}</main>

      <footer className="bg-[#FAFAF8] dark:bg-[#0F161E] border-t border-slate-200/80 dark:border-slate-800 py-8 mt-auto no-print">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-[13px] text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-2.5">
            <BrandImage size="sm" />
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {siteConfig.siteName}
            </span>
            <span>·</span>
            <span>{siteConfig.footerTagline}</span>
            <span>·</span>
            <span>Créateur : {siteConfig.creatorName}</span>
            <span>·</span>
            <span className="font-mono text-[12px] text-slate-400 dark:text-slate-500">
              {siteConfig.siteVersion}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {visibleNav
              .filter((n) => n.id !== 'accueil')
              .map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            <button
              type="button"
              onClick={() => navigate('/console')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              Console Super Admin
            </button>
          </div>
        </div>
      </footer>

      {showFloatingSupport && siteConfig.showFloatingSupport && (
        <button
          type="button"
          onClick={() => navigate('/support')}
          aria-label="Ouvrir le Support Client"
          title={`Contacter le support (${siteConfig.supportEmail})`}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-[13.5px] font-semibold shadow-lg hover:shadow-xl hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer no-print border border-white/15 bg-[var(--accent)]"
        >
          <LifeBuoy className="w-4 h-4 shrink-0" />
          <span>{siteConfig.pages.nav.find((n) => n.id === 'support')?.label || 'Support Client'}</span>
        </button>
      )}
    </div>
  );
}
