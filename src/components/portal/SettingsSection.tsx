import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Download,
  FolderOpen,
  KeyRound,
  ListChecks,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type {
  BreakLineDef,
  CustomListKey,
  Establishment,
  EstablishmentSettings,
  RosterItem,
  SchoolDay,
  TimeSlotDef,
  UserSpaceRole,
} from '../../types/proedt';
import { USER_ROLE_LABELS } from '../../types/proedt';
import {
  ALL_SCHOOL_DAYS,
  CUSTOM_LIST_META,
  DEFAULT_BREAK_LINES,
  DEFAULT_CUSTOM_LISTS,
  SCHOOL_DAYS,
  formatSchoolWeekCode,
  getDefaultSchoolYearStart,
  getSchoolWeekNumber,
  getSchoolWeekParity,
  getTodayIso,
  mergeEstablishmentSettings,
} from '../../lib/portalUtils';
import { ListEditorInline } from './ManagedSelect';
import { ImportExportBar } from './ImportExportBar';
import { AccountsPanel } from './AccountsPanel';
import { exportCsv, exportPdfTable } from '../../lib/importExport';

const ACCENT_PRESETS = ['#152858', '#0F4C5C', '#1D4E3E', '#5B2A4A', '#334155'];
const ALL_LIST_KEYS: CustomListKey[] = [
  'classes',
  'subjects',
  'rooms',
  'teachers',
  'periods',
  'publishTargets',
  'recipientGroups',
  'reservationReasons',
  'observations',
];

export function SettingsSection({
  est,
  settings,
  roster = [],
  rooms,
  activeRole,
  currentTeacherName,
  canEditAdmin,
  darkMode,
  onToggleDarkMode,
  onSaveEstablishmentPatch,
  onSaveSettings,
  onSaveRoster,
  onExportJson,
}: {
  est: Establishment;
  settings: EstablishmentSettings;
  roster?: RosterItem[];
  rooms: RosterItem[];
  activeRole: UserSpaceRole;
  currentTeacherName?: string;
  canEditAdmin: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onSaveEstablishmentPatch: (
    patch: Partial<
      Pick<Establishment, 'name' | 'city' | 'postalCode' | 'academicYear' | 'accentColor' | 'isPublic'>
    >
  ) => Promise<void>;
  onSaveSettings: (next: EstablishmentSettings) => Promise<void>;
  onSaveRoster?: (
    item: Omit<RosterItem, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
  onExportJson: () => void;
}) {
  const isAdmin = canEditAdmin && activeRole === 'admin';
  const [section, setSection] = useState<'identite' | 'horaires' | 'listes' | 'comptes' | 'droits' | 'modules'>('identite');
  const [activeListKey, setActiveListKey] = useState<CustomListKey>('classes');

  // Admin: Establishment meta
  const [name, setName] = useState(est.name);
  const [city, setCity] = useState(est.city);
  const [postalCode, setPostalCode] = useState(est.postalCode || '');
  const [academicYear, setAcademicYear] = useState(est.academicYear);
  const [accentColor, setAccentColor] = useState(est.accentColor || '#152858');
  const [isPublic, setIsPublic] = useState(est.isPublic);

  // Admin: Isolated per-establishment settings draft
  const [draft, setDraft] = useState<EstablishmentSettings>(settings);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logoStatus, setLogoStatus] = useState<string | null>(null);

  const handleLogoFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoStatus(null);
    if (!/^image\/(png|jpeg|jpg|webp)$/i.test(file.type)) {
      setLogoStatus('Format non supporté (utilisez PNG, JPG ou WebP).');
      return;
    }
    const objUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image illisible'));
        el.src = objUrl;
      });
      const maxDim = 160;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const w = Math.max(1, Math.round((img.width || 1) * scale));
      const h = Math.max(1, Math.round((img.height || 1) * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');
      ctx.drawImage(img, 0, 0, w, h);
      let dataUrl = canvas.toDataURL('image/png');
      if (dataUrl.length > 18000) dataUrl = canvas.toDataURL('image/jpeg', 0.8);
      if (dataUrl.length > 18000) dataUrl = canvas.toDataURL('image/jpeg', 0.55);
      if (dataUrl.length > 20000) {
        setLogoStatus('Image trop complexe : choisissez un logo plus simple ou plus léger.');
        return;
      }
      setDraft((prev) => ({
        ...prev,
        branding: { ...prev.branding, logoUrl: dataUrl },
      }));
      setLogoStatus(`Logo « ${file.name} » chargé — pensez à enregistrer.`);
    } catch {
      setLogoStatus('Impossible de lire ce fichier image.');
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  };

  // Non-admin basic user preferences (localStorage)
  const prefsKey = `proedt_prefs_${est.slug}_${activeRole}`;
  const [largeText, setLargeText] = useState(false);
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [showInitialsLocal, setShowInitialsLocal] = useState(settings.showTeacherInitials);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    setName(est.name);
    setCity(est.city);
    setPostalCode(est.postalCode || '');
    setAcademicYear(est.academicYear);
    setAccentColor(est.accentColor || '#152858');
    setIsPublic(est.isPublic);
  }, [est]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(prefsKey);
      if (raw) {
        const p = JSON.parse(raw) as {
          largeText?: boolean;
          notifEnabled?: boolean;
          showInitials?: boolean;
        };
        if (typeof p.largeText === 'boolean') setLargeText(p.largeText);
        if (typeof p.notifEnabled === 'boolean') setNotifEnabled(p.notifEnabled);
        if (typeof p.showInitials === 'boolean') setShowInitialsLocal(p.showInitials);
      }
    } catch {
      // ignore
    }
  }, [prefsKey]);

  const saveLocalPrefs = (patch: Partial<{ largeText: boolean; notifEnabled: boolean; showInitials: boolean }>) => {
    const next = {
      largeText: patch.largeText ?? largeText,
      notifEnabled: patch.notifEnabled ?? notifEnabled,
      showInitials: patch.showInitials ?? showInitialsLocal,
    };
    setLargeText(next.largeText);
    setNotifEnabled(next.notifEnabled);
    setShowInitialsLocal(next.showInitials);
    try {
      localStorage.setItem(prefsKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleSaveAllAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveEstablishmentPatch({
      name,
      city,
      postalCode,
      academicYear,
      accentColor,
      isPublic,
    });
    await onSaveSettings(draft);
  };

  const updateTimeSlot = (idx: number, patch: Partial<TimeSlotDef>) => {
    setDraft((prev) => ({
      ...prev,
      timeSlots: prev.timeSlots.map((ts, i) => (i === idx ? { ...ts, ...patch } : ts)),
    }));
  };

  const addTimeSlot = () => {
    setDraft((prev) => ({
      ...prev,
      timeSlots: [
        ...prev.timeSlots,
        {
          id: `ts-${Date.now()}`,
          start: '17:40',
          end: '18:35',
          label: `S${prev.timeSlots.length + 1}`,
        },
      ],
    }));
  };

  const toggleStudentRoom = (roomId: string) => {
    setDraft((prev) => {
      const exists = prev.studentBookableRoomIds.includes(roomId);
      return {
        ...prev,
        studentBookableRoomIds: exists
          ? prev.studentBookableRoomIds.filter((id) => id !== roomId)
          : [...prev.studentBookableRoomIds, roomId],
      };
    });
  };

  const activeBreakLines: BreakLineDef[] = Array.isArray(draft.breakLines)
    ? draft.breakLines
    : DEFAULT_BREAK_LINES;

  const updateBreakLine = (idx: number, patch: Partial<BreakLineDef>) => {
    setDraft((prev) => {
      const current = Array.isArray(prev.breakLines) ? prev.breakLines : DEFAULT_BREAK_LINES;
      return {
        ...prev,
        breakLines: current.map((bl, i) => (i === idx ? { ...bl, ...patch } : bl)),
      };
    });
  };

  const addBreakLine = () => {
    setDraft((prev) => {
      const current = Array.isArray(prev.breakLines) ? prev.breakLines : DEFAULT_BREAK_LINES;
      return {
        ...prev,
        breakLines: [
          ...current,
          {
            id: `bl-${Date.now()}`,
            kind: 'recess',
            time: '10:30',
            label: 'Récréation',
            enabled: true,
          },
        ],
      };
    });
  };

  const removeBreakLine = (idx: number) => {
    setDraft((prev) => {
      const current = Array.isArray(prev.breakLines) ? prev.breakLines : DEFAULT_BREAK_LINES;
      return {
        ...prev,
        breakLines: current.filter((_, i) => i !== idx),
      };
    });
  };

  const resetBreakLines = () => {
    setDraft((prev) => ({
      ...prev,
      breakLines: DEFAULT_BREAK_LINES.map((b) => ({ ...b })),
    }));
  };

  // Non-admin view: strictly basic preferences authorized for this space + scoped account panel
  if (!isAdmin) {
    return (
      <div className="space-y-5 max-w-3xl">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Préférences — Espace {USER_ROLE_LABELS[activeRole]}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Réglages de base autorisés pour votre espace (les réglages complets de l’établissement
            sont réservés à l’administration).
          </p>
        </div>

        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-sm">Thème sombre</div>
              <div className="text-slate-500">Adapte la luminosité de votre espace</div>
            </div>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer"
            >
              {darkMode ? 'Activé' : 'Désactivé'}
            </button>
          </div>

          <label className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="font-semibold text-sm">Initiales des professeurs sur l’EDT</div>
              <div className="text-slate-500">Affichage compact (ex. J.-L. Martin)</div>
            </div>
            <input
              type="checkbox"
              checked={showInitialsLocal}
              onChange={(e) => saveLocalPrefs({ showInitials: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="font-semibold text-sm">Taille de texte agrandie</div>
              <div className="text-slate-500">Améliore la lisibilité des tableaux</div>
            </div>
            <input
              type="checkbox"
              checked={largeText}
              onChange={(e) => saveLocalPrefs({ largeText: e.target.checked })}
            />
          </label>

          <label className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="font-semibold text-sm">Notifications de cours &amp; messages</div>
              <div className="text-slate-500">Signaler les annulations et nouvelles infos</div>
            </div>
            <input
              type="checkbox"
              checked={notifEnabled}
              onChange={(e) => saveLocalPrefs({ notifEnabled: e.target.checked })}
            />
          </label>
        </div>

        <AccountsPanel
          est={est}
          roster={roster}
          activeRole={activeRole}
          currentTeacherName={currentTeacherName}
          canManageAccounts={false}
          onSaveRoster={onSaveRoster}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Paramètres de {est.name}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Réglages propres à cet établissement uniquement (aucune modification collective sur les
            autres bases)
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 gap-1 no-print">
          {[
            { id: 'identite', label: 'Identité & Site', icon: Palette },
            { id: 'horaires', label: 'Horaires EDT & Appel', icon: Clock },
            { id: 'listes', label: 'Listes déroulantes', icon: ListChecks },
            { id: 'comptes', label: 'Comptes d’accès', icon: KeyRound },
            { id: 'droits', label: 'Droits & Salles élèves', icon: Shield },
            { id: 'modules', label: 'Modules', icon: SlidersHorizontal },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id as typeof section)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  section === t.id
                    ? 'bg-[var(--accent)] text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {section === 'comptes' ? (
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <AccountsPanel
            est={est}
            roster={roster}
            activeRole={activeRole}
            currentTeacherName={currentTeacherName}
            canManageAccounts={isAdmin}
            onSaveRoster={onSaveRoster}
          />
        </div>
      ) : (
      <form
        onSubmit={handleSaveAllAdmin}
        className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        {section === 'identite' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Nom de l’établissement</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Ville</label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Code postal</label>
                <input
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Année scolaire</label>
                <input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-2">
                Couleur principale de l’établissement
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                {ACCENT_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAccentColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`w-7 h-7 rounded-lg cursor-pointer ${
                      accentColor === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                    }`}
                  />
                ))}
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-9 h-7 rounded border border-slate-300 cursor-pointer"
                />
                <span className="font-mono text-xs text-slate-500">{accentColor}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-xs font-medium mb-1">Sous-titre / slogan du site</label>
                <input
                  value={draft.branding.subtitle || ''}
                  onChange={(e) =>
                    setDraft({ ...draft, branding: { ...draft.branding, subtitle: e.target.value } })
                  }
                  placeholder="Ex. Collège public — Accueil & Vie scolaire"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Logo personnalisé</label>
                <div className="flex items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoFilePick}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--accent)]/60 bg-white dark:bg-[#0F161E] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Parcourir…
                  </button>
                  <input
                    value={draft.branding.logoUrl?.startsWith('data:') ? '(Logo fichier importé)' : draft.branding.logoUrl || ''}
                    onChange={(e) =>
                      setDraft({ ...draft, branding: { ...draft.branding, logoUrl: e.target.value } })
                    }
                    placeholder="Ou lien https://..."
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                  />
                  {draft.branding.logoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ ...draft, branding: { ...draft.branding, logoUrl: '' } })
                      }
                      title="Supprimer le logo"
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                {logoStatus && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{logoStatus}</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">E-mail de contact</label>
                <input
                  value={draft.branding.contactEmail || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      branding: { ...draft.branding, contactEmail: e.target.value },
                    })
                  }
                  placeholder="ce.xxxxxx@ac-..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Site web officiel</label>
                <input
                  value={draft.branding.websiteUrl || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      branding: { ...draft.branding, websiteUrl: e.target.value },
                    })
                  }
                  placeholder="https://..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Message d’accueil du portail</label>
                <textarea
                  rows={2}
                  value={draft.branding.welcomeMessage || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      branding: { ...draft.branding, welcomeMessage: e.target.value },
                    })
                  }
                  placeholder="Message affiché sur la page d’accueil de cet établissement…"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
              />
              <span>Afficher cet établissement dans l’annuaire public ProEDT</span>
            </label>
          </div>
        )}

        {section === 'horaires' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">
                  Date de rentrée scolaire (Semaine 1 = A)
                </label>
                <input
                  type="date"
                  value={draft.schoolYearStartDate || getDefaultSchoolYearStart(academicYear)}
                  onChange={(e) => {
                    const start = e.target.value;
                    if (!start) return;
                    const parityToday = getSchoolWeekParity(getTodayIso(), start, academicYear);
                    setDraft({
                      ...draft,
                      schoolYearStartDate: start,
                      currentWeek: parityToday,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono"
                />
                {(() => {
                  const start = draft.schoolYearStartDate || getDefaultSchoolYearStart(academicYear);
                  const today = getTodayIso();
                  const wn = getSchoolWeekNumber(today, start, academicYear);
                  const p = getSchoolWeekParity(today, start, academicYear);
                  return (
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Semaine en cours :{' '}
                      <strong className="font-mono text-slate-700 dark:text-slate-200">
                        {formatSchoolWeekCode(wn)} ({p})
                      </strong>
                    </p>
                  );
                })()}
              </div>
              <div>
                <label className="block font-medium mb-1">Semaine active (calculée)</label>
                <select
                  value={draft.currentWeek}
                  onChange={(e) =>
                    setDraft({ ...draft, currentWeek: e.target.value as 'A' | 'B' })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                >
                  <option value="A">Semaine A</option>
                  <option value="B">Semaine B</option>
                </select>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  S1 (rentrée) = A, S2 = B, S3 = A…
                </p>
              </div>
              <div>
                <label className="block font-medium mb-1">Début mercredi libre</label>
                <input
                  type="time"
                  value={draft.wednesdayCutoffTime}
                  onChange={(e) => setDraft({ ...draft, wednesdayCutoffTime: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono"
                />
              </div>
            </div>

            <div className="space-y-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                Jours ouvrés affichés sur l’emploi du temps
              </div>
              <div className="flex flex-wrap gap-2">
                {ALL_SCHOOL_DAYS.map((day) => {
                  const currentDays: SchoolDay[] =
                    Array.isArray(draft.openDays) && draft.openDays.length > 0
                      ? draft.openDays
                      : SCHOOL_DAYS;
                  const checked = currentDays.includes(day);
                  return (
                    <label
                      key={day}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer transition-colors ${
                        checked
                          ? 'bg-[var(--accent-soft)] border-[var(--accent)]/60 text-[var(--accent-text)] font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-500'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked && currentDays.length <= 1) return;
                          const nextSet = new Set<SchoolDay>(currentDays);
                          if (checked) nextSet.delete(day);
                          else nextSet.add(day);
                          setDraft({
                            ...draft,
                            openDays: ALL_SCHOOL_DAYS.filter((d) => nextSet.has(d)),
                          });
                        }}
                      />
                      <span>{day}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Au moins un jour doit rester actif. Les jours décochés ne s’affichent plus dans la grille ni à l’impression.
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.wednesdayAfternoonFree}
                  onChange={(e) =>
                    setDraft({ ...draft, wednesdayAfternoonFree: e.target.checked })
                  }
                />
                <span>Griser le mercredi après-midi sur l’EDT</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.allowCallAfterOnly}
                  onChange={(e) => setDraft({ ...draft, allowCallAfterOnly: e.target.checked })}
                />
                <span>
                  Interdire l’appel avant le début du cours (et l’autoriser indéfiniment après)
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showTeacherInitials}
                  onChange={(e) => setDraft({ ...draft, showTeacherInitials: e.target.checked })}
                />
                <span>
                  Afficher les initiales des prénoms des professeurs sur l’EDT (composés inclus)
                </span>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Grille des créneaux horaires</span>
                <button
                  type="button"
                  onClick={addTimeSlot}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Ajouter un créneau
                </button>
              </div>
              <div className="space-y-2">
                {draft.timeSlots.map((ts, idx) => (
                  <div key={ts.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={ts.label || ''}
                      onChange={(e) => updateTimeSlot(idx, { label: e.target.value })}
                      placeholder="M1"
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    />
                    <input
                      type="time"
                      value={ts.start}
                      onChange={(e) => updateTimeSlot(idx, { start: e.target.value })}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    />
                    <input
                      type="time"
                      value={ts.end}
                      onChange={(e) => updateTimeSlot(idx, { end: e.target.value })}
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={draft.timeSlots.length <= 1}
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          timeSlots: p.timeSlots.filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold block">
                    Lignes repères EDT (Récréations &amp; Pause repas)
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Ligne jaune fine (2px) pour les récréations · ligne rouge fine (2px) pour la pause repas
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={resetBreakLines}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    title="Restaurer 10h00, 12h00, 13h45 et 15h30"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Par défaut
                  </button>
                  <button
                    type="button"
                    onClick={addBreakLine}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter une ligne
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                {activeBreakLines.map((bl, idx) => (
                  <div key={bl.id} className="grid grid-cols-12 gap-2 items-center text-xs">
                    <div className="col-span-1 flex items-center justify-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={bl.enabled}
                        onChange={(e) => updateBreakLine(idx, { enabled: e.target.checked })}
                        title={bl.enabled ? 'Masquer cette ligne' : 'Afficher cette ligne'}
                      />
                    </div>
                    <div className="col-span-3 flex items-center gap-2">
                      <span
                        className="w-5 shrink-0 rounded-full"
                        style={{
                          height: '2px',
                          backgroundColor: bl.kind === 'lunch' ? '#ef4444' : '#facc15',
                        }}
                      />
                      <select
                        value={bl.kind}
                        onChange={(e) =>
                          updateBreakLine(idx, { kind: e.target.value as 'recess' | 'lunch' })
                        }
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                      >
                        <option value="recess">Récréation (jaune)</option>
                        <option value="lunch">Pause repas (rouge)</option>
                      </select>
                    </div>
                    <input
                      type="time"
                      value={bl.time}
                      onChange={(e) => updateBreakLine(idx, { time: e.target.value })}
                      className="col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    />
                    <input
                      value={bl.label || ''}
                      onChange={(e) => updateBreakLine(idx, { label: e.target.value })}
                      placeholder="Libellé (ex. Récréation M2 / M3)"
                      className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeBreakLine(idx)}
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Supprimer cette ligne"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                {activeBreakLines.length === 0 && (
                  <p className="text-[11px] text-slate-500 italic">
                    Aucune ligne repère configurée. Cliquez sur « Par défaut » pour restaurer les lignes.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {section === 'droits' && (
          <div className="space-y-5 text-xs">
            <div className="space-y-2">
              <div className="font-bold text-sm">Droits des personnels (hors admin)</div>
              {(
                [
                  { k: 'editEdt', label: 'Modifier / ajouter des cours sur l’EDT' },
                  { k: 'manageGrades', label: 'Saisir et modifier les notes' },
                  { k: 'manageAttendance', label: 'Gérer l’appel, absences et retards' },
                  { k: 'manageReservations', label: 'Réserver toutes les salles' },
                  { k: 'publishComms', label: 'Publier des communications / cantine / sondages' },
                  { k: 'manageRoster', label: 'Ajouter / modifier classes, élèves, salles' },
                ] as const
              ).map((item) => (
                <label key={item.k} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.staffPermissions[item.k]}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        staffPermissions: { ...draft.staffPermissions, [item.k]: e.target.checked },
                      })
                    }
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="font-bold text-sm">Droits des professeurs (base Pronote)</div>
              <p className="text-slate-500">
                Les professeurs ont toujours accès à leurs évaluations/notes, à leur feuille
                d’appel et au cahier de texte.
              </p>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.profPermissions.editOwnEdt}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      profPermissions: { ...draft.profPermissions, editOwnEdt: e.target.checked },
                    })
                  }
                />
                <span>Autoriser la modification de leurs propres cours</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.profPermissions.manageReservations}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      profPermissions: {
                        ...draft.profPermissions,
                        manageReservations: e.target.checked,
                      },
                    })
                  }
                />
                <span>Autoriser la réservation de toutes les salles</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.profPermissions.publishComms}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      profPermissions: {
                        ...draft.profPermissions,
                        publishComms: e.target.checked,
                      },
                    })
                  }
                />
                <span>Autoriser la publication de messages et informations</span>
              </label>
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="font-bold text-sm">Salles réservables par les élèves</div>
              {rooms.length === 0 ? (
                <p className="text-slate-500">
                  Aucune salle créée pour le moment (Ressources → Salles).
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {rooms.map((r) => {
                    const checked =
                      Boolean(r.studentBookable) || draft.studentBookableRoomIds.includes(r.id);
                    return (
                      <label
                        key={r.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                          checked
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 font-semibold'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStudentRoom(r.id)}
                        />
                        {r.name}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {section === 'modules' && (
          <div className="space-y-2.5 text-xs">
            <div className="font-bold text-sm mb-2">Modules activés dans cet établissement</div>
            {(
              [
                { k: 'notes', label: 'Notes, évaluations & bulletins' },
                { k: 'vieScolaire', label: 'Vie scolaire & feuille d’appel' },
                { k: 'cahierDeTexte', label: 'Cahier de texte & devoirs' },
                { k: 'communication', label: 'Communication & messagerie' },
                { k: 'cantine', label: 'Menu cantine hebdomadaire' },
                { k: 'sondages', label: 'Sondages interactifs' },
                { k: 'reservations', label: 'Réservation de salles' },
              ] as const
            ).map((m) => (
              <label key={m.k} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.modulesEnabled[m.k]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      modulesEnabled: { ...draft.modulesEnabled, [m.k]: e.target.checked },
                    })
                  }
                />
                <span>{m.label}</span>
              </label>
            ))}
          </div>
        )}

        {section === 'listes' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {ALL_LIST_KEYS.map((lk) => (
                <button
                  key={lk}
                  type="button"
                  onClick={() => setActiveListKey(lk)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    activeListKey === lk
                      ? 'bg-[var(--accent)] text-white border-[var(--accent)]'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {CUSTOM_LIST_META[lk].label}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <ListEditorInline
                listKey={activeListKey}
                items={
                  draft.customLists?.[activeListKey] ?? DEFAULT_CUSTOM_LISTS[activeListKey]
                }
                rosterItems={
                  CUSTOM_LIST_META[activeListKey].mergesRoster
                    ? roster
                        .filter((r) => r.kind === CUSTOM_LIST_META[activeListKey].mergesRoster)
                        .map((r) => r.name)
                    : []
                }
                onChange={(nextItems) =>
                  setDraft({
                    ...draft,
                    customLists: {
                      ...DEFAULT_CUSTOM_LISTS,
                      ...(draft.customLists || {}),
                      [activeListKey]: nextItems,
                    },
                  })
                }
              />
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Exporter la base (JSON)
            </button>
            <ImportExportBar
              canImport
              importAccept=".json"
              onExportCsv={() => {
                const rows: string[][] = [];
                ALL_LIST_KEYS.forEach((lk) => {
                  const vals = draft.customLists?.[lk] ?? DEFAULT_CUSTOM_LISTS[lk];
                  vals.forEach((v) => rows.push([CUSTOM_LIST_META[lk].label, v]));
                });
                exportCsv(`toutes-listes-${est.slug}`, ['Liste', 'Valeur'], rows);
              }}
              onExportPdf={() => {
                const rows: string[][] = [];
                ALL_LIST_KEYS.forEach((lk) => {
                  const vals = draft.customLists?.[lk] ?? DEFAULT_CUSTOM_LISTS[lk];
                  vals.forEach((v) => rows.push([CUSTOM_LIST_META[lk].label, v]));
                });
                exportPdfTable({
                  title: 'Toutes les listes déroulantes',
                  estName: est.name,
                  headers: ['Liste', 'Valeur'],
                  rows,
                });
              }}
              onImportFile={async (text) => {
                const parsed = JSON.parse(text) as { settings?: Partial<EstablishmentSettings> } & Partial<EstablishmentSettings>;
                const candidate = parsed.settings || parsed;
                const merged = mergeEstablishmentSettings(candidate);
                setDraft(merged);
                await onSaveSettings(merged);
                return 'Paramètres et listes importés.';
              }}
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            Enregistrer les paramètres
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
