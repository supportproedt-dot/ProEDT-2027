export type NavTabId =
  | 'accueil'
  | 'fonctionnalites'
  | 'organisation'
  | 'annuaire'
  | 'documentation'
  | 'telechargement'
  | 'support';

export interface SiteNavTab {
  id: NavTabId;
  path: string;
  label: string;
  enabled: boolean;
}

export interface SiteCardText {
  title: string;
  body: string;
  sub?: string;
  foot?: string;
  meta?: string;
}

export interface SitePagesConfig {
  nav: SiteNavTab[];
  home: {
    guideTitle: string;
    guideSubtitle: string;
    guideCard1Title: string;
    guideCard1Body: string;
    guideCard2Title: string;
    guideCard2Body: string;
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    heroCtaPrimary: string;
    heroCtaSecondary: string;
    heroChecks: [string, string, string];
    archTitle: string;
    modulesEyebrow: string;
    modulesTitle: string;
    orgEyebrow: string;
    orgTitle: string;
    dirEyebrow: string;
    dirTitle: string;
    dirSubtitle: string;
  };
  features: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cards: [SiteCardText, SiteCardText, SiteCardText, SiteCardText];
    ctaTitle: string;
    ctaBody: string;
  };
  organisation: {
    eyebrow: string;
    title: string;
    subtitle: string;
    spacesTitle: string;
    spaces: [SiteCardText, SiteCardText, SiteCardText];
    stepsTitle: string;
    steps: [SiteCardText, SiteCardText, SiteCardText];
  };
  directory: {
    eyebrow: string;
    title: string;
    subtitle: string;
    emptyText: string;
  };
  documentation: {
    eyebrow: string;
    title: string;
    subtitle: string;
  };
  download: {
    eyebrow: string;
    title: string;
    subtitle: string;
    platforms: [SiteCardText, SiteCardText, SiteCardText, SiteCardText];
    footerNotice: string;
  };
  support: {
    eyebrow: string;
    title: string;
    subtitle: string;
    email: string;
  };
}

export interface SiteConfig {
  accentColor: string;
  logoUrl: string;
  siteName: string;
  siteSubtitle: string;
  siteVersion: string;
  creatorName: string;
  publicHost: string;
  supportEmail: string;
  footerTagline: string;
  showFloatingSupport: boolean;
  pages: SitePagesConfig;
}

export const DEFAULT_ACCENT_COLOR = '#152858';
export const DEFAULT_LOGO_URL = '/src/assets/images/proedt_logo_1798459158830.jpg';

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  accentColor: DEFAULT_ACCENT_COLOR,
  logoUrl: DEFAULT_LOGO_URL,
  siteName: 'ProEDT 2027',
  siteSubtitle: 'Logiciel de Gestion scolaire',
  siteVersion: 'v5.7.0',
  creatorName: 'Timéo Bibollet',
  publicHost:
    typeof window !== 'undefined' && window.location.host
      ? window.location.host
      : 'ais-pre-n5xydr4h3aocyf5k3gcugt-803557337740.europe-west1.run.app',
  supportEmail: 'support.proedt@ikmail.com',
  footerTagline: 'Gestion scolaire & emplois du temps',
  showFloatingSupport: true,
  pages: {
    nav: [
      { id: 'accueil', path: '/', label: 'Accueil', enabled: true },
      { id: 'fonctionnalites', path: '/fonctionnalites', label: 'Fonctionnalités', enabled: true },
      { id: 'organisation', path: '/organisation', label: 'Organisation', enabled: true },
      { id: 'annuaire', path: '/annuaire', label: 'Annuaire', enabled: true },
      { id: 'documentation', path: '/documentation', label: 'Documentation', enabled: true },
      { id: 'telechargement', path: '/telechargement', label: 'Téléchargement', enabled: true },
      { id: 'support', path: '/support', label: 'Support Client', enabled: true },
    ],
    home: {
      guideTitle: 'Comment se connecter à ProEDT ?',
      guideSubtitle:
        'Deux accès distincts pour éviter toute confusion entre la gestion des bases et la vie scolaire.',
      guideCard1Title: '1. Connexion Super Admin',
      guideCard1Body:
        'Pour les administrateurs et responsables de bases. Cliquez sur Se connecter, choisissez Super Admin, puis connectez-vous via Google pour ouvrir la console.',
      guideCard2Title: '2. Connexion Scolaire',
      guideCard2Body:
        'Pour les élèves, parents, professeurs, vie scolaire et personnels. Cliquez sur Se connecter, choisissez Scolaire, recherchez votre établissement (nom, ville, code postal ou géolocalisation à 30 km), puis ouvrez son portail.',
      heroEyebrow: 'Environnement scolaire pour collèges & lycées',
      heroTitle: 'Pilotez vos bases scolaires et ouvrez un portail dédié par établissement.',
      heroSubtitle:
        'ProEDT sépare clairement l’administration des bases, la gestion des sites établissements et la connexion quotidienne des élèves, parents et professeurs.',
      heroCtaPrimary: 'Créer un compte Super Admin',
      heroCtaSecondary: 'Se connecter',
      heroChecks: [
        'Connexion Google sécurisée',
        'Liens personnalisés actifs immédiatement',
        'Espaces séparés par profil',
      ],
      archTitle: 'Architecture en 3 espaces distincts',
      modulesEyebrow: 'Fonctionnalités intégrées',
      modulesTitle: 'Tout le quotidien scolaire réuni dans chaque portail établissement',
      orgEyebrow: 'Fonctionnement',
      orgTitle: 'Une séparation nette entre l’administration des bases et la vie du site',
      dirEyebrow: 'Annuaire public',
      dirTitle: 'Accéder à un établissement existant',
      dirSubtitle:
        'Recherchez un collège ou lycée inscrit dans l’annuaire public pour ouvrir directement son portail.',
    },
    features: {
      eyebrow: 'Fonctionnalités intégrées',
      title: 'Fonctionnalités',
      subtitle: 'Tout le quotidien scolaire réuni dans chaque portail établissement',
      cards: [
        {
          title: 'Emplois du temps & salles',
          body: 'Planification hebdomadaire interactive, gestion des salles, équipements et réservations sans conflit.',
        },
        {
          title: 'Évaluations & bulletins',
          body: 'Saisie des notes par période, moyennes pondérées automatiques, appréciations et bulletins structurés.',
        },
        {
          title: 'Vie scolaire & appels',
          body: 'Feuilles d’appel numériques, retards, absences, justificatifs des familles et suivi des incidents.',
        },
        {
          title: 'Cahier de texte & lien familles',
          body: 'Devoirs à faire, ressources pédagogiques, messagerie interne, actualités et menu de la cantine.',
        },
      ],
      ctaTitle: 'Besoin d’un guide ou d’un modèle ?',
      ctaBody: 'Consultez le centre documentaire ou découvrez l’organisation des espaces ProEDT.',
    },
    organisation: {
      eyebrow: 'Fonctionnement',
      title: 'Organisation',
      subtitle: 'Une séparation nette entre l’administration des bases et la vie du site',
      spacesTitle: 'Architecture en 3 espaces distincts',
      spaces: [
        {
          title: '1. Accueil ProEDT',
          body: 'Présentation institutionnelle, inscription et annuaire public.',
          foot: '/',
        },
        {
          title: '2. Console Super Admin',
          body: 'Créez, associez, renommez et gérez vos bases et liens web uniquement.',
          foot: '/console',
        },
        {
          title: '3. Portail Établissement',
          body: 'Site dédié aux élèves, parents, professeurs, vie scolaire et direction.',
          foot: '/votre-etablissement',
        },
      ],
      stepsTitle: 'Les étapes de mise en place',
      steps: [
        {
          meta: '01',
          title: 'Compte Super Administrateur',
          body: 'Connectez-vous sur ProEDT avec votre compte Google pour créer votre espace de gestion institutionnel.',
          foot: 'Accès sécurisé · Séparé des comptes scolaires',
        },
        {
          meta: '02',
          title: 'Console des bases établissements',
          body: 'Créez une ou plusieurs bases vierges ou d’exemple, associez une base existante, personnalisez l’ID et l’adresse web dédiée.',
          foot: 'Gère uniquement vos bases et vos liens',
        },
        {
          meta: '03',
          title: 'Site établissement indépendant',
          body: 'Partagez l’URL active de votre établissement aux élèves, parents, professeurs et personnels, chacun sur son propre espace.',
          foot: 'Ex. ais-pre-n5xydr4h3aocyf5k3gcugt-803557337740.europe-west1.run.app/college-jean-moulin',
        },
      ],
    },
    directory: {
      eyebrow: 'Annuaire public',
      title: 'Annuaire',
      subtitle:
        'Recherchez un collège ou lycée inscrit dans l’annuaire public pour ouvrir directement son portail.',
      emptyText: 'Aucun établissement publié dans l’annuaire pour le moment.',
    },
    documentation: {
      eyebrow: 'Centre documentaire',
      title: 'Documentation',
      subtitle:
        'Consultez et téléchargez les guides officiels, fiches pratiques, documents PDF et modèles Word mis à disposition par ProEDT.',
    },
    download: {
      eyebrow: 'Applications & Installateurs',
      title: 'Téléchargement',
      subtitle:
        'Retrouvez prochainement les applications officielles ProEDT pour Windows, macOS, Android et iOS.',
      platforms: [
        {
          meta: 'PC',
          title: 'ProEDT pour Windows',
          sub: 'Windows 10 / 11',
          body: 'Application de bureau native pour Windows avec accès rapide à vos espaces ProEDT et notifications.',
          foot: 'Bientôt disponible',
        },
        {
          meta: 'Mac',
          title: 'ProEDT pour macOS',
          sub: 'Apple Silicon & Intel',
          body: 'Application macOS légère conçue pour les équipes pédagogiques, administratives et les familles.',
          foot: 'Bientôt disponible',
        },
        {
          meta: 'Mobile',
          title: 'ProEDT pour Android',
          sub: 'APK / Google Play',
          body: 'Emploi du temps, notes, cahier de texte et messagerie directement sur smartphone et tablette Android.',
          foot: 'Bientôt disponible',
        },
        {
          meta: 'Mobile',
          title: 'ProEDT pour iOS',
          sub: 'iPhone & iPad',
          body: 'Suivez la vie scolaire, les devoirs et les absences en mobilité sur iPhone et iPad.',
          foot: 'Bientôt disponible',
        },
      ],
      footerNotice:
        'En attendant les versions installables, ProEDT reste entièrement accessible depuis n’importe quel navigateur web moderne sur ordinateur, tablette et mobile.',
    },
    support: {
      eyebrow: 'Aide & Assistance ProEDT',
      title: 'Support & Messagerie',
      subtitle:
        'Écrivez-nous sans limite de longueur. Chaque demande crée un ticket unique permettant de suivre la discussion depuis cette page ou par e-mail.',
      email: 'support.proedt@ikmail.com',
    },
  },
};

export function mergeSiteConfig(partial: Partial<SiteConfig> | null | undefined): SiteConfig {
  if (!partial) return DEFAULT_SITE_CONFIG;
  const pPages = partial.pages;
  const dPages = DEFAULT_SITE_CONFIG.pages;
  return {
    accentColor:
      typeof partial.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(partial.accentColor)
        ? partial.accentColor
        : DEFAULT_SITE_CONFIG.accentColor,
    logoUrl: typeof partial.logoUrl === 'string' ? partial.logoUrl : DEFAULT_SITE_CONFIG.logoUrl,
    siteName: partial.siteName?.trim() || DEFAULT_SITE_CONFIG.siteName,
    siteSubtitle: partial.siteSubtitle?.trim() || DEFAULT_SITE_CONFIG.siteSubtitle,
    siteVersion: partial.siteVersion?.trim() || DEFAULT_SITE_CONFIG.siteVersion,
    creatorName: partial.creatorName?.trim() || DEFAULT_SITE_CONFIG.creatorName,
    publicHost: partial.publicHost?.trim() || DEFAULT_SITE_CONFIG.publicHost,
    supportEmail: partial.supportEmail?.trim() || DEFAULT_SITE_CONFIG.supportEmail,
    footerTagline: partial.footerTagline?.trim() || DEFAULT_SITE_CONFIG.footerTagline,
    showFloatingSupport:
      typeof partial.showFloatingSupport === 'boolean'
        ? partial.showFloatingSupport
        : DEFAULT_SITE_CONFIG.showFloatingSupport,
    pages: {
      nav:
        Array.isArray(pPages?.nav) && pPages.nav.length === dPages.nav.length
          ? dPages.nav.map((def, idx) => ({
              ...def,
              label: pPages.nav[idx]?.label?.trim() || def.label,
              enabled:
                typeof pPages.nav[idx]?.enabled === 'boolean'
                  ? pPages.nav[idx].enabled
                  : def.enabled,
            }))
          : dPages.nav,
      home: {
        ...dPages.home,
        ...(pPages?.home || {}),
        heroChecks:
          Array.isArray(pPages?.home?.heroChecks) && pPages.home.heroChecks.length === 3
            ? [
                pPages.home.heroChecks[0] || dPages.home.heroChecks[0],
                pPages.home.heroChecks[1] || dPages.home.heroChecks[1],
                pPages.home.heroChecks[2] || dPages.home.heroChecks[2],
              ]
            : dPages.home.heroChecks,
      },
      features: {
        ...dPages.features,
        ...(pPages?.features || {}),
        cards:
          Array.isArray(pPages?.features?.cards) && pPages.features.cards.length === 4
            ? [
                { ...dPages.features.cards[0], ...pPages.features.cards[0] },
                { ...dPages.features.cards[1], ...pPages.features.cards[1] },
                { ...dPages.features.cards[2], ...pPages.features.cards[2] },
                { ...dPages.features.cards[3], ...pPages.features.cards[3] },
              ]
            : dPages.features.cards,
      },
      organisation: {
        ...dPages.organisation,
        ...(pPages?.organisation || {}),
        spaces:
          Array.isArray(pPages?.organisation?.spaces) && pPages.organisation.spaces.length === 3
            ? [
                { ...dPages.organisation.spaces[0], ...pPages.organisation.spaces[0] },
                { ...dPages.organisation.spaces[1], ...pPages.organisation.spaces[1] },
                { ...dPages.organisation.spaces[2], ...pPages.organisation.spaces[2] },
              ]
            : dPages.organisation.spaces,
        steps:
          Array.isArray(pPages?.organisation?.steps) && pPages.organisation.steps.length === 3
            ? [
                { ...dPages.organisation.steps[0], ...pPages.organisation.steps[0] },
                { ...dPages.organisation.steps[1], ...pPages.organisation.steps[1] },
                { ...dPages.organisation.steps[2], ...pPages.organisation.steps[2] },
              ]
            : dPages.organisation.steps,
      },
      directory: { ...dPages.directory, ...(pPages?.directory || {}) },
      documentation: { ...dPages.documentation, ...(pPages?.documentation || {}) },
      download: {
        ...dPages.download,
        ...(pPages?.download || {}),
        platforms:
          Array.isArray(pPages?.download?.platforms) && pPages.download.platforms.length === 4
            ? [
                { ...dPages.download.platforms[0], ...pPages.download.platforms[0] },
                { ...dPages.download.platforms[1], ...pPages.download.platforms[1] },
                { ...dPages.download.platforms[2], ...pPages.download.platforms[2] },
                { ...dPages.download.platforms[3], ...pPages.download.platforms[3] },
              ]
            : dPages.download.platforms,
      },
      support: { ...dPages.support, ...(pPages?.support || {}) },
    },
  };
}
