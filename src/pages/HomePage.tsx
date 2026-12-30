import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Database,
  Globe,
  GraduationCap,
  Layers,
  School,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';
import { fetchPublicEstablishments } from '../services/firestoreService';
import type { Establishment } from '../types/proedt';

export function HomePage() {
  const { navigate, openAuthModal, user, siteConfig } = useApp();
  const h = siteConfig.pages.home;
  const host = siteConfig.publicHost;
  const [search, setSearch] = useState('');
  const [schools, setSchools] = useState<Establishment[]>([]);

  useEffect(() => {
    fetchPublicEstablishments()
      .then((rows) => setSchools(rows))
      .catch(() => setSchools([]));
  }, []);

  const filtered = schools.filter((s) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      s.type.toLowerCase().includes(q)
    );
  });

  return (
    <PublicLayout isHome>
      {/* Dual login guide banner */}
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pt-8 pb-2">
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-[17px] sm:text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
                {h.guideTitle}
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-0.5">
                {h.guideSubtitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F161E] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-white bg-[var(--accent)]">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100 font-display">
                    {h.guideCard1Title}
                  </h3>
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {h.guideCard1Body}
                  </p>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => (user ? navigate('/console') : openAuthModal('superadmin'))}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold hover:underline cursor-pointer text-[var(--accent-text)]"
                >
                  <span>{user ? 'Ouvrir ma console' : 'Se connecter en Super Admin'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F161E] p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100 font-display">
                    {h.guideCard2Title}
                  </h3>
                  <p className="text-[12.5px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {h.guideCard2Body}
                  </p>
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => openAuthModal('scolaire')}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold hover:underline cursor-pointer text-[var(--accent-text)]"
                >
                  <span>Trouver mon établissement</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Hero */}
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7">
            <p className="text-[13px] font-semibold tracking-wide mb-4 text-[var(--accent-text)]">
              {h.heroEyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display text-balance">
              {h.heroTitle}
            </h1>
            <p className="mt-5 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {h.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => (user ? navigate('/console') : openAuthModal('superadmin'))}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg text-white text-[14.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer bg-[var(--accent)]"
              >
                <span>{user ? 'Ouvrir la Console Super Admin' : h.heroCtaPrimary}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('superadmin')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-white dark:bg-[#131B24] border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 text-slate-800 dark:text-slate-100 text-[14.5px] font-medium transition-colors cursor-pointer"
              >
                <span>{h.heroCtaSecondary}</span>
              </button>
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-[13px] text-slate-500 dark:text-slate-400">
              {h.heroChecks.map((chk, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <Check className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                  {chk}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100">
                  <Layers className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>{h.archTitle}</span>
                </div>
                <span className="text-[12px] text-slate-400 font-mono">{siteConfig.siteName}</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <div className="py-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                      1. Accueil ProEDT
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Présentation institutionnelle, inscription et annuaire public.
                    </p>
                    <p className="text-[12px] font-mono mt-1 truncate text-slate-400">
                      {host}/
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    <Database className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                      2. Console Super Admin
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Créez, associez, renommez et gérez vos bases et liens web uniquement.
                    </p>
                    <p className="text-[12px] font-mono mt-1 truncate text-[var(--accent-text)]">
                      {host}/console
                    </p>
                  </div>
                </div>
                <div className="py-4 flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    <School className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                      3. Portail Établissement
                    </div>
                    <p className="text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                      Site dédié aux élèves, parents, professeurs, vie scolaire et direction.
                    </p>
                    <p className="text-[12px] font-mono mt-1 truncate text-slate-400">
                      {host}/votre-etablissement
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modules */}
      <section className="bg-white dark:bg-[#0F161E] border-y border-slate-200/80 dark:border-slate-800 py-16 lg:py-20">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-[13px] font-semibold mb-2 text-[var(--accent-text)]">
                {h.modulesEyebrow}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
                {h.modulesTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/fonctionnalites')}
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold shrink-0 hover:underline cursor-pointer text-[var(--accent-text)]"
            >
              <span>Voir toutes les fonctionnalités</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <CalendarDays className="w-5 h-5 mb-3 text-[var(--accent-text)]" />
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                Emplois du temps &amp; salles
              </h3>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                Planification hebdomadaire interactive, gestion des salles, équipements et réservations sans conflit.
              </p>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <GraduationCap className="w-5 h-5 mb-3 text-[var(--accent-text)]" />
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                Évaluations &amp; bulletins
              </h3>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                Saisie des notes par période, moyennes pondérées automatiques, appréciations et bulletins structurés.
              </p>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <UserCheck className="w-5 h-5 mb-3 text-[var(--accent-text)]" />
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                Vie scolaire &amp; appels
              </h3>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                Feuilles d’appel numériques, retards, absences, justificatifs des familles et suivi des incidents.
              </p>
            </div>
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <BookOpen className="w-5 h-5 mb-3 text-[var(--accent-text)]" />
              <h3 className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                Cahier de texte &amp; lien familles
              </h3>
              <p className="text-[13.5px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1.5">
                Devoirs à faire, ressources pédagogiques, messagerie interne, actualités et menu de la cantine.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Organisation */}
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-[13px] font-semibold mb-2 text-[var(--accent-text)]">
              {h.orgEyebrow}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
              {h.orgTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/organisation')}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold shrink-0 hover:underline cursor-pointer text-[var(--accent-text)]"
          >
            <span>Ouvrir la page Organisation</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex flex-col">
            <span className="text-[13px] font-mono font-semibold mb-2 text-[var(--accent-text)]">01</span>
            <h3 className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">
              Compte Super Administrateur
            </h3>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
              Connectez-vous sur ProEDT avec votre compte Google pour créer votre espace de gestion institutionnel.
            </p>
            <p className="text-[12.5px] font-mono text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 truncate">
              Accès sécurisé · Séparé des comptes scolaires
            </p>
          </div>
          <div className="flex flex-col">
            <span className="text-[13px] font-mono font-semibold mb-2 text-[var(--accent-text)]">02</span>
            <h3 className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">
              Console des bases établissements
            </h3>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
              Créez une ou plusieurs bases vierges ou d’exemple, associez une base existante, personnalisez l’ID et l’adresse web dédiée.
            </p>
            <p className="text-[12.5px] font-mono text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 truncate">
              Gère uniquement vos bases et vos liens
            </p>
          </div>
          <div className="flex flex-col">
            <span className="text-[13px] font-mono font-semibold mb-2 text-[var(--accent-text)]">03</span>
            <h3 className="text-[17px] font-semibold text-slate-900 dark:text-slate-100">
              Site établissement indépendant
            </h3>
            <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
              Partagez l’URL active de votre établissement aux élèves, parents, professeurs et personnels, chacun sur son propre espace.
            </p>
            <p className="text-[12.5px] font-mono text-slate-500 dark:text-slate-400 mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 truncate">
              Ex. {host}/college-jean-moulin
            </p>
          </div>
        </div>
      </section>

      {/* Public directory preview */}
      <section className="bg-white dark:bg-[#0F161E] border-t border-slate-200/80 dark:border-slate-800 py-16 lg:py-20">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[13px] font-semibold mb-2 text-[var(--accent-text)]">
                {h.dirEyebrow}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
                {h.dirTitle}
              </h2>
              <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1.5">
                {h.dirSubtitle}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nom, ville ou identifiant…"
                  className="w-full pl-9 pr-3 py-2.5 text-[14px] rounded-lg border border-slate-300 dark:border-slate-700 bg-[#FAFAF8] dark:bg-[#131B24] text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-[#131B24] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                />
              </div>
              <button
                type="button"
                onClick={() => navigate('/annuaire')}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13.5px] font-semibold shrink-0 cursor-pointer text-[var(--accent-text)]"
              >
                <span>Page Annuaire</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {search.trim()
                  ? `Aucun établissement trouvé pour « ${search} ».`
                  : 'Aucun établissement publié dans l’annuaire pour le moment.'}
              </div>
            ) : (
              filtered.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => navigate(`/${s.slug}`)}
                  className="w-full py-4 px-2 sm:px-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-[#FAFAF8] dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-[15.5px] font-semibold text-slate-900 dark:text-slate-100">
                        {s.name}
                      </span>
                      <span className="text-[13px] text-slate-500 dark:text-slate-400">
                        {s.type} · {s.city} · {s.academicYear}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 text-[12.5px] font-mono text-slate-500 dark:text-slate-400">
                      <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{host}/{s.slug}</span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold shrink-0 text-[var(--accent-text)]">
                    <span>Ouvrir le portail</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
