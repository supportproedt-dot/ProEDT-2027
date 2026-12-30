import { useEffect, useState } from 'react';
import {
  ArrowRight,
  GraduationCap,
  MapPin,
  School,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { fetchPublicEstablishments } from '../services/firestoreService';
import type { Establishment } from '../types/proedt';

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function AuthModal() {
  const {
    authModalOpen,
    authModalMode,
    closeAuthModal,
    signInGoogle,
    navigate,
    pushToast,
  } = useApp();
  const [tab, setTab] = useState<'superadmin' | 'scolaire'>(authModalMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [schools, setSchools] = useState<Establishment[]>([]);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    setTab(authModalMode);
  }, [authModalMode, authModalOpen]);

  useEffect(() => {
    if (!authModalOpen) return;
    fetchPublicEstablishments()
      .then((rows) => setSchools(rows))
      .catch(() => setSchools([]));
  }, [authModalOpen]);

  if (!authModalOpen) return null;

  const filtered = schools.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.name.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q) ||
      (s.postalCode || '').toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q)
    );
  });

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      pushToast('Géolocalisation non prise en charge sur ce navigateur.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const nearby = schools.filter((s) => {
          if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return false;
          return distanceKm(pos.coords.latitude, pos.coords.longitude, s.lat, s.lng) <= 30;
        });
        if (nearby.length > 0) {
          setSearchQuery(nearby[0].city);
          pushToast(`${nearby.length} établissement(s) trouvé(s) à moins de 30 km.`, 'success');
        } else {
          pushToast('Aucun établissement inscrit dans un rayon de 30 km.', 'info');
        }
      },
      () => {
        setLocating(false);
        pushToast('Accès à la position refusé ou indisponible.', 'warning');
      }
    );
  };

  const handleGoogleSignIn = async () => {
    const signedUser = await signInGoogle();
    if (signedUser) {
      navigate('/console');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Connexion à ProEDT"
      onClick={closeAuthModal}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
              Se connecter à ProEDT 2027
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Choisissez votre espace d’accès
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0F161E]">
            <button
              type="button"
              onClick={() => setTab('superadmin')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'superadmin'
                  ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Super Admin</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('scolaire')}
              className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'scolaire'
                  ? 'bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Scolaire</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          {tab === 'superadmin' ? (
            <div className="space-y-5">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Accédez à la <strong>Console Super Admin</strong> pour créer, associer, sauvegarder et administrer vos bases établissements et vos liens web dédiés.
              </p>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-[var(--accent)] text-white text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Continuer avec Google</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Authentification sécurisée via Google (Firebase Auth). Vos données sont enregistrées dans votre base dédiée.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Élèves, parents, professeurs, vie scolaire et personnels : recherchez votre établissement pour ouvrir son portail.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Nom, ville, code postal ou identifiant…"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleGeolocate}
                  disabled={locating}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{locating ? 'Localisation…' : 'À 30 km'}</span>
                </button>
              </div>
              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {filtered.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {searchQuery.trim()
                      ? `Aucun établissement trouvé pour « ${searchQuery} ».`
                      : 'Aucun établissement publié pour le moment.'}
                  </div>
                ) : (
                  filtered.map((school) => (
                    <button
                      key={school.id}
                      type="button"
                      onClick={() => {
                        closeAuthModal();
                        navigate(`/${school.slug}`);
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <School className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {school.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {school.type} · {school.city}{school.postalCode ? ` (${school.postalCode})` : ''}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
