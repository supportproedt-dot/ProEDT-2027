import { useEffect, useState } from 'react';
import { ArrowRight, Globe, MapPin, School, Search } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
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

export function DirectoryPage() {
  const { navigate, pushToast, siteConfig } = useApp();
  const dir = siteConfig.pages.directory;
  const [search, setSearch] = useState('');
  const [schools, setSchools] = useState<Establishment[]>([]);
  const [locating, setLocating] = useState(false);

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
      (s.postalCode || '').toLowerCase().includes(q) ||
      s.slug.toLowerCase().includes(q) ||
      s.type.toLowerCase().includes(q)
    );
  });

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      pushToast('Géolocalisation indisponible sur ce navigateur.', 'warning');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const nearby = schools.filter(
          (s) =>
            typeof s.lat === 'number' &&
            typeof s.lng === 'number' &&
            distanceKm(pos.coords.latitude, pos.coords.longitude, s.lat, s.lng) <= 30
        );
        if (nearby.length > 0) {
          setSearch(nearby[0].city);
          pushToast(`${nearby.length} établissement(s) à moins de 30 km.`, 'success');
        } else {
          pushToast('Aucun établissement inscrit à moins de 30 km.', 'info');
        }
      },
      () => {
        setLocating(false);
        pushToast('Accès à la position refusé.', 'warning');
      }
    );
  };

  return (
    <PublicLayout>
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-[13px] font-semibold tracking-wide mb-3 text-[var(--accent-text)]">
              {dir.eyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
              {dir.title}
            </h1>
            <p className="mt-4 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {dir.subtitle}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nom, ville ou identifiant…"
                className="w-full pl-10 pr-4 py-2.5 text-[14px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
              />
            </div>
            <button
              type="button"
              onClick={handleGeolocate}
              disabled={locating}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <MapPin className="w-4 h-4" />
              <span>{locating ? 'Localisation…' : 'Autour de moi'}</span>
            </button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            {search.trim()
              ? `Aucun établissement ne correspond à « ${search} ».`
              : dir.emptyText}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => navigate(`/${s.slug}`)}
                className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 rounded-2xl p-5 text-left transition-all shadow-xs hover:shadow-sm cursor-pointer group flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    <School className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[17px] font-bold text-slate-900 dark:text-slate-100 font-display">
                      {s.name}
                    </h2>
                    <p className="text-[13px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {s.type} · {s.city}
                      {s.postalCode ? ` (${s.postalCode})` : ''} · {s.academicYear}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{siteConfig.publicHost}/{s.slug}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 text-[13px] font-semibold shrink-0 text-[var(--accent-text)]">
                    <span>Ouvrir</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
