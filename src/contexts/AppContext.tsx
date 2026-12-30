import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  auth,
  googleProvider,
  isSiteAdminEmail,
  testConnection,
} from '../lib/firebase';
import {
  fetchSiteConfig,
  saveSiteConfig,
  syncUserProfile,
  updateUserDarkMode,
} from '../services/firestoreService';
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
  type SiteConfig,
} from '../types/siteConfig';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'warning' | 'error' | 'info';
}

interface AppContextValue {
  route: string;
  navigate: (path: string) => void;
  user: User | null;
  emailVerified: boolean;
  authReady: boolean;
  isSuperAdmin: boolean;
  darkMode: boolean;
  toggleDarkMode: () => void;
  signInGoogle: () => Promise<User | null>;
  signInEmail: (email: string, password: string) => Promise<User>;
  signUpEmail: (email: string, password: string, displayName?: string) => Promise<User>;
  resetPasswordEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<boolean>;
  logout: () => Promise<void>;
  authModalOpen: boolean;
  authModalMode: 'superadmin' | 'scolaire';
  openAuthModal: (mode?: 'superadmin' | 'scolaire') => void;
  closeAuthModal: () => void;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  accentColor: string;
  setAccentColor: (hex: string) => void;
  siteConfig: SiteConfig;
  setSiteConfigPreview: (cfg: SiteConfig) => void;
  persistSiteConfig: (cfg: SiteConfig) => Promise<void>;
  resetSiteConfigToDefault: () => Promise<void>;
}

const SITE_CONFIG_CACHE_KEY = 'proedt_site_config_v1';
const AppContext = createContext<AppContextValue | null>(null);

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '') return '/';
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned === '' ? '/' : cleaned;
}

function readCachedConfig(): SiteConfig {
  try {
    const raw = localStorage.getItem(SITE_CONFIG_CACHE_KEY);
    if (raw) {
      return mergeSiteConfig(JSON.parse(raw) as Partial<SiteConfig>);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_SITE_CONFIG;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => normalizePath(window.location.pathname));
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('proedt_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'superadmin' | 'scolaire'>('superadmin');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => readCachedConfig());
  const [accentColor, setAccentColorState] = useState<string>(() => readCachedConfig().accentColor || DEFAULT_ACCENT_COLOR);

  useEffect(() => {
    testConnection();
    fetchSiteConfig().then((remote) => {
      if (remote) {
        setSiteConfig(remote);
        setAccentColorState(remote.accentColor || DEFAULT_ACCENT_COLOR);
        try {
          localStorage.setItem(SITE_CONFIG_CACHE_KEY, JSON.stringify(remote));
        } catch {
          // ignore
        }
      }
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('proedt_dark', String(darkMode));
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--accent', accentColor);
    root.style.setProperty('--accent-hover', accentColor);
    root.style.setProperty('--accent-soft', `${accentColor}1c`);
    if (!darkMode) {
      root.style.setProperty('--accent-text', accentColor);
    }
  }, [accentColor, darkMode]);

  useEffect(() => {
    const handlePop = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setEmailVerified(Boolean(u?.emailVerified));
      setAuthReady(true);
      if (u && u.emailVerified) {
        try {
          const remoteDark = await syncUserProfile(u);
          if (remoteDark && localStorage.getItem('proedt_dark') === null) {
            setDarkMode(remoteDark);
          }
        } catch {
          // ignore profile sync failure if rules not yet deployed
        }
      }
    });
    return unsub;
  }, []);

  const navigate = useCallback((path: string) => {
    const norm = normalizePath(path);
    if (norm !== normalizePath(window.location.pathname)) {
      window.history.pushState({}, '', norm);
    }
    setRoute(norm);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => {
      const next = !prev;
      if (auth.currentUser && auth.currentUser.emailVerified) {
        updateUserDarkMode(auth.currentUser.uid, next).catch(() => {});
      }
      return next;
    });
  }, []);

  const signInGoogle = useCallback(async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      pushToast(`Connecté en tant que ${cred.user.displayName || cred.user.email}`, 'success');
      return cred.user;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Connexion annulée.';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast('Connexion Google impossible. Vérifiez l’autorisation de la fenêtre.', 'error');
      }
      return null;
    }
  }, [pushToast]);

  const signInEmail = useCallback(
    async (email: string, password: string): Promise<User> => {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setUser(cred.user);
      setEmailVerified(cred.user.emailVerified);
      setAuthModalOpen(false);
      pushToast(`Connecté en tant que ${cred.user.displayName || cred.user.email}`, 'success');
      return cred.user;
    },
    [pushToast]
  );

  const signUpEmail = useCallback(
    async (email: string, password: string, displayName?: string): Promise<User> => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const cleanName = displayName?.trim();
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName.slice(0, 120) });
      }
      await sendEmailVerification(cred.user).catch(() => {});
      setUser(cred.user);
      setEmailVerified(cred.user.emailVerified);
      setAuthModalOpen(false);
      pushToast(
        'Compte créé. Vérifiez votre boîte mail pour activer l’accès complet.',
        'info'
      );
      return cred.user;
    },
    [pushToast]
  );

  const resetPasswordEmail = useCallback(
    async (email: string): Promise<void> => {
      await sendPasswordResetEmail(auth, email.trim());
      pushToast('E-mail de réinitialisation envoyé si un compte existe.', 'success');
    },
    [pushToast]
  );

  const resendVerificationEmail = useCallback(async (): Promise<void> => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    pushToast('E-mail de vérification renvoyé.', 'success');
  }, [pushToast]);

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerified(verified);
    setUser(auth.currentUser);
    if (verified) {
      try {
        await syncUserProfile(auth.currentUser);
      } catch {
        // ignore if rules block
      }
      pushToast('Adresse e-mail vérifiée ! Accès complet activé.', 'success');
    } else {
      pushToast('Adresse e-mail pas encore vérifiée. Consultez vos e-mails (et spams).', 'warning');
    }
    return verified;
  }, [pushToast]);

  const logout = useCallback(async () => {
    await signOut(auth);
    pushToast('Déconnexion effectuée.', 'info');
    if (route === '/console') {
      navigate('/');
    }
  }, [navigate, pushToast, route]);

  const openAuthModal = useCallback((mode: 'superadmin' | 'scolaire' = 'superadmin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const setAccentColor = useCallback((hex: string) => {
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      setAccentColorState(hex);
    }
  }, []);

  const setSiteConfigPreview = useCallback((cfg: SiteConfig) => {
    const merged = mergeSiteConfig(cfg);
    setSiteConfig(merged);
    setAccentColorState(merged.accentColor);
  }, []);

  const persistSiteConfig = useCallback(async (cfg: SiteConfig) => {
    const merged = mergeSiteConfig(cfg);
    if (!auth.currentUser || !auth.currentUser.emailVerified) {
      throw new Error('Connexion administrateur requise.');
    }
    await saveSiteConfig(merged, auth.currentUser.uid);
    setSiteConfig(merged);
    setAccentColorState(merged.accentColor);
    try {
      localStorage.setItem(SITE_CONFIG_CACHE_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }, []);

  const resetSiteConfigToDefault = useCallback(async () => {
    if (auth.currentUser && auth.currentUser.emailVerified) {
      await saveSiteConfig(DEFAULT_SITE_CONFIG, auth.currentUser.uid);
    }
    setSiteConfig(DEFAULT_SITE_CONFIG);
    setAccentColorState(DEFAULT_ACCENT_COLOR);
    try {
      localStorage.removeItem(SITE_CONFIG_CACHE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const isSuperAdmin = Boolean(
    user && emailVerified && isSiteAdminEmail(user.email)
  );

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        user,
        emailVerified,
        authReady,
        isSuperAdmin,
        darkMode,
        toggleDarkMode,
        signInGoogle,
        signInEmail,
        signUpEmail,
        resetPasswordEmail,
        resendVerificationEmail,
        refreshAuthUser,
        logout,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        toasts,
        pushToast,
        dismissToast,
        accentColor,
        setAccentColor,
        siteConfig,
        setSiteConfigPreview,
        persistSiteConfig,
        resetSiteConfigToDefault,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
