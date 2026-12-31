import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Pencil,
  RefreshCw,
  Search,
  ShieldCheck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import type { Establishment, RosterItem, UserSpaceRole } from '../../types/proedt';
import { USER_ROLE_LABELS } from '../../types/proedt';
import {
  buildAutoAccountFields,
  defaultSpaceForKind,
  generateSecurePassword,
  generateUniqueLogin,
  isHumanRosterKind,
} from '../../lib/accountUtils';
import { ImportExportBar } from './ImportExportBar';
import { exportCsv, exportPdfTable } from '../../lib/importExport';

const ALL_SPACES: UserSpaceRole[] = ['admin', 'prof', 'vs', 'personnel', 'eleve', 'parent'];

function kindLabel(kind: RosterItem['kind']): string {
  if (kind === 'student') return 'Élève';
  if (kind === 'teacher') return 'Professeur';
  if (kind === 'staff') return 'Personnel';
  return kind;
}

export function AccountsPanel({
  est,
  roster,
  activeRole,
  currentTeacherName,
  canManageAccounts,
  onSaveRoster,
}: {
  est: Establishment;
  roster: RosterItem[];
  activeRole: UserSpaceRole;
  currentTeacherName?: string;
  canManageAccounts: boolean;
  onSaveRoster?: (
    item: Omit<RosterItem, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
}) {
  const isAdmin = canManageAccounts && activeRole === 'admin';
  const isProf = activeRole === 'prof';
  const isStudentOrParent = activeRole === 'eleve' || activeRole === 'parent';

  const humans = useMemo(
    () => roster.filter((r) => isHumanRosterKind(r.kind)),
    [roster]
  );

  // Admin filters & visibility
  const [search, setSearch] = useState('');
  const [spaceFilter, setSpaceFilter] = useState<'all' | UserSpaceRole>('all');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Admin edit modal
  const [editing, setEditing] = useState<RosterItem | null>(null);
  const [editLogin, setEditLogin] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editSpace, setEditSpace] = useState<UserSpaceRole>('eleve');
  const [editActive, setEditActive] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  // Prof one-time reset banner
  const [resetBanner, setResetBanner] = useState<{
    name: string;
    login: string;
    password: string;
  } | null>(null);

  // Student / Parent / VS / Personnel self-service state
  const matchingSelfCandidates = useMemo(() => {
    if (isStudentOrParent) return humans.filter((h) => h.kind === 'student');
    if (activeRole === 'vs') {
      const vs = humans.filter((h) => h.kind === 'staff' && (h.accountSpace === 'vs' || defaultSpaceForKind(h.kind, h.detail) === 'vs'));
      return vs.length > 0 ? vs : humans.filter((h) => h.kind === 'staff');
    }
    if (activeRole === 'personnel') {
      return humans.filter((h) => h.kind === 'staff');
    }
    return [];
  }, [activeRole, humans, isStudentOrParent]);

  const [selectedSelfId, setSelectedSelfId] = useState<string>('');
  const [showSelfPwd, setShowSelfPwd] = useState(false);
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [selfMsg, setSelfMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors in restricted iframes
    }
  };

  const toUpdatePayload = (item: RosterItem, patch: Partial<RosterItem>) => {
    const merged = { ...item, ...patch };
    return {
      id: item.id,
      kind: merged.kind,
      name: merged.name,
      code: merged.code,
      className: merged.className,
      detail: merged.detail,
      email: merged.email,
      capacity: merged.capacity,
      average: merged.average,
      birthDate: merged.birthDate,
      defaultRoom: merged.defaultRoom,
      studentBookable: merged.studentBookable,
      subjectColor: merged.subjectColor,
      accountLogin: merged.accountLogin,
      accountPassword: merged.accountPassword,
      accountSpace: merged.accountSpace || defaultSpaceForKind(merged.kind, merged.detail),
      accountActive: merged.accountActive ?? true,
      accountPasswordUpdatedAt: merged.accountPasswordUpdatedAt,
    };
  };

  const todayIso = () => new Date().toISOString().slice(0, 10);

  const handleGenerateMissing = async () => {
    if (!onSaveRoster || bulkBusy) return;
    const missing = humans.filter((h) => !h.accountLogin || !h.accountPassword);
    if (missing.length === 0) return;
    setBulkBusy(true);
    try {
      const running: RosterItem[] = [...roster];
      for (const item of missing) {
        const auto = buildAutoAccountFields(item.name, item.kind, item.detail, running, item.id);
        const patch: Partial<RosterItem> = {
          accountLogin: item.accountLogin || auto.accountLogin,
          accountPassword: item.accountPassword || auto.accountPassword,
          accountSpace: item.accountSpace || auto.accountSpace,
          accountActive: item.accountActive ?? true,
          accountPasswordUpdatedAt: todayIso(),
        };
        await onSaveRoster(toUpdatePayload(item, patch), true);
        const idx = running.findIndex((r) => r.id === item.id);
        if (idx >= 0) running[idx] = { ...running[idx], ...patch };
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleResetPassword = async (item: RosterItem, showOnceBanner = false) => {
    if (!onSaveRoster) return;
    setBusyId(item.id);
    try {
      const existingLogins = roster
        .filter((r) => r.id !== item.id)
        .map((r) => r.accountLogin || '')
        .filter(Boolean);
      const login = item.accountLogin || generateUniqueLogin(item.name, existingLogins);
      const pwd = generateSecurePassword(12);
      await onSaveRoster(
        toUpdatePayload(item, {
          accountLogin: login,
          accountPassword: pwd,
          accountSpace: item.accountSpace || defaultSpaceForKind(item.kind, item.detail),
          accountActive: item.accountActive ?? true,
          accountPasswordUpdatedAt: todayIso(),
        }),
        true
      );
      if (showOnceBanner) {
        setResetBanner({ name: item.name, login, password: pwd });
      } else {
        setRevealedIds((prev) => ({ ...prev, [item.id]: true }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (item: RosterItem) => {
    if (!onSaveRoster) return;
    setBusyId(item.id);
    try {
      await onSaveRoster(
        toUpdatePayload(item, {
          accountActive: item.accountActive === false ? true : false,
        }),
        true
      );
    } finally {
      setBusyId(null);
    }
  };

  const openEditModal = (item: RosterItem) => {
    const existingLogins = roster
      .filter((r) => r.id !== item.id)
      .map((r) => r.accountLogin || '')
      .filter(Boolean);
    setEditing(item);
    setEditLogin(item.accountLogin || generateUniqueLogin(item.name, existingLogins));
    setEditPassword(item.accountPassword || generateSecurePassword(12));
    setEditSpace(item.accountSpace || defaultSpaceForKind(item.kind, item.detail));
    setEditActive(item.accountActive !== false);
    setEditError(null);
  };

  const saveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !onSaveRoster) return;
    const cleanLogin = editLogin.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (cleanLogin.length < 2) {
      setEditError('Identifiant invalide (minimum 2 caractères).');
      return;
    }
    const duplicate = roster.some(
      (r) => r.id !== editing.id && (r.accountLogin || '').toLowerCase() === cleanLogin
    );
    if (duplicate) {
      setEditError(`L’identifiant « ${cleanLogin} » est déjà utilisé.`);
      return;
    }
    if (editPassword.trim().length < 6) {
      setEditError('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setBusyId(editing.id);
    try {
      await onSaveRoster(
        toUpdatePayload(editing, {
          accountLogin: cleanLogin,
          accountPassword: editPassword.trim(),
          accountSpace: editSpace,
          accountActive: editActive,
          accountPasswordUpdatedAt: todayIso(),
        }),
        true
      );
      setEditing(null);
    } finally {
      setBusyId(null);
    }
  };

  const handleSelfPasswordChange = async (e: React.FormEvent, item: RosterItem) => {
    e.preventDefault();
    if (!onSaveRoster) return;
    setSelfMsg(null);
    if (newPwd.length < 6) {
      setSelfMsg({ text: 'Le mot de passe doit contenir au moins 6 caractères.', isError: true });
      return;
    }
    if (newPwd !== confirmPwd) {
      setSelfMsg({ text: 'Les deux mots de passe ne correspondent pas.', isError: true });
      return;
    }
    setBusyId(item.id);
    try {
      await onSaveRoster(
        toUpdatePayload(item, {
          accountLogin:
            item.accountLogin ||
            generateUniqueLogin(
              item.name,
              roster.filter((r) => r.id !== item.id).map((r) => r.accountLogin || '')
            ),
          accountPassword: newPwd,
          accountSpace: item.accountSpace || defaultSpaceForKind(item.kind, item.detail),
          accountActive: item.accountActive ?? true,
          accountPasswordUpdatedAt: todayIso(),
        }),
        true
      );
      setNewPwd('');
      setConfirmPwd('');
      setSelfMsg({ text: 'Mot de passe mis à jour et synchronisé avec l’administration.' });
    } finally {
      setBusyId(null);
    }
  };

  // --- ADMIN VIEW: full control ---
  if (isAdmin) {
    const missingCount = humans.filter((h) => !h.accountLogin || !h.accountPassword).length;
    const activeCount = humans.filter((h) => h.accountLogin && h.accountActive !== false).length;

    const q = search.trim().toLowerCase();
    const filtered = humans.filter((h) => {
      const space = h.accountSpace || defaultSpaceForKind(h.kind, h.detail);
      if (spaceFilter !== 'all' && space !== spaceFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        (h.accountLogin || '').toLowerCase().includes(q) ||
        (h.className || '').toLowerCase().includes(q) ||
        (h.detail || '').toLowerCase().includes(q)
      );
    });

    const exportRows = filtered.map((h) => [
      h.name,
      kindLabel(h.kind),
      h.className || h.detail || '',
      USER_ROLE_LABELS[h.accountSpace || defaultSpaceForKind(h.kind, h.detail)],
      h.accountLogin || '',
      h.accountPassword || '',
      h.accountActive === false ? 'Désactivé' : 'Actif',
      h.accountPasswordUpdatedAt || '',
    ]);
    const exportHeaders = [
      'Nom',
      'Profil',
      'Classe / Fonction',
      'Espace ProEDT',
      'Identifiant',
      'Mot de passe',
      'Statut',
      'Mis à jour',
    ];

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[var(--accent-text)]" />
              Comptes d’accès ProEDT ({humans.length})
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Création automatique à chaque ajout humain (identifiant <span className="font-mono">p.nom</span> + mot de passe aléatoire sécurisé).
              {' '}{activeCount} actif{activeCount > 1 ? 's' : ''}
              {missingCount > 0 ? ` · ${missingCount} sans compte` : ''}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {missingCount > 0 && onSaveRoster && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={handleGenerateMissing}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${bulkBusy ? 'animate-spin' : ''}`} />
                {bulkBusy ? 'Génération…' : `Générer comptes manquants (${missingCount})`}
              </button>
            )}
            <ImportExportBar
              compact
              onExportCsv={() =>
                exportCsv(`comptes-proedt-${est.slug}`, exportHeaders, exportRows)
              }
              onExportPdf={() =>
                exportPdfTable({
                  title: 'Identifiants et comptes ProEDT',
                  estName: est.name,
                  headers: exportHeaders,
                  rows: exportRows,
                  orientation: 'landscape',
                })
              }
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher nom, identifiant, classe…"
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            />
          </div>
          <select
            value={spaceFilter}
            onChange={(e) => setSpaceFilter(e.target.value as 'all' | UserSpaceRole)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          >
            <option value="all">Tous les espaces</option>
            {ALL_SPACES.map((sp) => (
              <option key={sp} value={sp}>
                {USER_ROLE_LABELS[sp]}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0F161E] border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                <th className="py-2 px-3">Personne</th>
                <th className="py-2 px-3">Espace</th>
                <th className="py-2 px-3">Identifiant</th>
                <th className="py-2 px-3">Mot de passe</th>
                <th className="py-2 px-3">Statut</th>
                <th className="py-2 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Aucun compte humain trouvé.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const space = item.accountSpace || defaultSpaceForKind(item.kind, item.detail);
                  const shown = Boolean(revealedIds[item.id]);
                  const hasPwd = Boolean(item.accountPassword);
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">{item.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {kindLabel(item.kind)}
                          {item.className ? ` · ${item.className}` : item.detail ? ` · ${item.detail}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {USER_ROLE_LABELS[space]}
                      </td>
                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        {item.accountLogin ? (
                          <span className="inline-flex items-center gap-1">
                            <span>{item.accountLogin}</span>
                            <button
                              type="button"
                              onClick={() => copyValue(`login-${item.id}`, item.accountLogin || '')}
                              title="Copier l’identifiant"
                              className="p-0.5 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                            >
                              {copiedKey === `login-${item.id}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </span>
                        ) : (
                          <span className="text-amber-600">Non créé</span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono whitespace-nowrap">
                        {hasPwd ? (
                          <span className="inline-flex items-center gap-1">
                            <span>{shown ? item.accountPassword : '••••••••••••'}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                              }
                              title={shown ? 'Masquer' : 'Afficher le mot de passe'}
                              className="p-0.5 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                            >
                              {shown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => copyValue(`pwd-${item.id}`, item.accountPassword || '')}
                              title="Copier le mot de passe"
                              className="p-0.5 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                            >
                              {copiedKey === `pwd-${item.id}` ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <Copy className="w-3 h-3" />
                              )}
                            </button>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        {item.accountLogin ? (
                          <button
                            type="button"
                            disabled={busyId === item.id || !onSaveRoster}
                            onClick={() => handleToggleActive(item)}
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer ${
                              item.accountActive === false
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {item.accountActive === false ? (
                              <>
                                <UserX className="w-3.5 h-3.5" /> Désactivé
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" /> Actif
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(item)}
                          disabled={!onSaveRoster}
                          title="Modifier identifiant, espace ou mot de passe"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[var(--accent-text)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id || !onSaveRoster}
                          onClick={() => handleResetPassword(item, false)}
                          title="Réinitialiser avec un mot de passe aléatoire sécurisé"
                          className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${busyId === item.id ? 'animate-spin' : ''}`} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {editing && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
            onClick={() => setEditing(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-base font-bold">Compte de {editing.name}</h3>
                  <p className="text-[11px] text-slate-500">{kindLabel(editing.kind)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium mb-1">Identifiant ProEDT</label>
                  <input
                    value={editLogin}
                    onChange={(e) => setEditLogin(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Espace attribué</label>
                  <select
                    value={editSpace}
                    onChange={(e) => setEditSpace(e.target.value as UserSpaceRole)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                  >
                    {ALL_SPACES.map((sp) => (
                      <option key={sp} value={sp}>
                        {USER_ROLE_LABELS[sp]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Mot de passe</label>
                  <div className="flex items-center gap-2">
                    <input
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setEditPassword(generateSecurePassword(12))}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium cursor-pointer"
                    >
                      Générer
                    </button>
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editActive}
                    onChange={(e) => setEditActive(e.target.checked)}
                  />
                  <span>Compte actif (accès autorisé)</span>
                </label>
                {editError && <p className="text-red-600 font-medium">{editError}</p>}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={saveEditModal}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- PROF VIEW: can view logins (never passwords of others) and reset student or own password ---
  if (isProf) {
    const ownTeacher =
      humans.find(
        (h) =>
          h.kind === 'teacher' &&
          currentTeacherName &&
          h.name.toLowerCase() === currentTeacherName.toLowerCase()
      ) || humans.find((h) => h.kind === 'teacher');

    const students = humans.filter((h) => h.kind === 'student');
    const q = search.trim().toLowerCase();
    const visibleList = [...(ownTeacher ? [ownTeacher] : []), ...students].filter(
      (h) =>
        !q ||
        h.name.toLowerCase().includes(q) ||
        (h.accountLogin || '').toLowerCase().includes(q) ||
        (h.className || '').toLowerCase().includes(q)
    );

    return (
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
        <div>
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--accent-text)]" />
            Comptes d’accès &amp; réinitialisation
          </h2>
          <p className="text-slate-500 mt-0.5">
            En tant que professeur, vous pouvez réinitialiser le mot de passe d’un élève ou le vôtre.
            Les mots de passe existants restent masqués et ne sont visibles que par l’administration.
          </p>
        </div>

        {resetBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold text-emerald-800 dark:text-emerald-300">
                Nouveau mot de passe généré pour {resetBanner.name}
              </div>
              <div className="font-mono mt-0.5 text-emerald-900 dark:text-emerald-200">
                Identifiant : <strong>{resetBanner.login}</strong> · Mot de passe :{' '}
                <strong>{resetBanner.password}</strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyValue('reset-pwd', resetBanner.password)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
              >
                {copiedKey === 'reset-pwd' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'reset-pwd' ? 'Copié' : 'Copier'}
              </button>
              <button
                type="button"
                onClick={() => setResetBanner(null)}
                className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer un élève ou une classe…"
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
          />
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0F161E] border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                <th className="py-2 px-3">Personne</th>
                <th className="py-2 px-3">Identifiant</th>
                <th className="py-2 px-3">Mot de passe</th>
                <th className="py-2 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {visibleList.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-500">
                    Aucun compte disponible.
                  </td>
                </tr>
              ) : (
                visibleList.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 px-3">
                      <span className="font-semibold">{item.name}</span>
                      <span className="text-slate-500 ml-1.5">
                        ({item.id === ownTeacher?.id ? 'Mon compte' : item.className || 'Élève'})
                      </span>
                    </td>
                    <td className="py-2 px-3 font-mono">{item.accountLogin || 'Non créé'}</td>
                    <td className="py-2 px-3 text-slate-400 font-mono">Protégé</td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={busyId === item.id || !onSaveRoster}
                        onClick={() => handleResetPassword(item, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${busyId === item.id ? 'animate-spin' : ''}`} />
                        Réinitialiser
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // --- STUDENT / PARENT / VS / PERSONNEL VIEW: own account only (read + change password) ---
  const selfItem =
    matchingSelfCandidates.find((c) => c.id === selectedSelfId) || matchingSelfCandidates[0] || null;

  return (
    <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--accent-text)]" />
            Mon compte d’accès ProEDT
          </h2>
          <p className="text-slate-500 mt-0.5">
            Consultez votre identifiant et modifiez uniquement votre mot de passe.
            Tout changement est immédiatement synchronisé avec l’administration.
          </p>
        </div>
        {matchingSelfCandidates.length > 1 && (
          <select
            value={selfItem?.id || ''}
            onChange={(e) => {
              setSelectedSelfId(e.target.value);
              setShowSelfPwd(false);
              setSelfMsg(null);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            aria-label="Choisir le profil"
          >
            {matchingSelfCandidates.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {!selfItem ? (
        <p className="text-slate-500">
          Aucun compte personnel n’est encore rattaché à cet espace dans l’annuaire.
        </p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F161E] border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-[11px] text-slate-500">Identifiant ProEDT</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono font-bold text-sm">
                  {selfItem.accountLogin || 'Non attribué'}
                </span>
                {selfItem.accountLogin && (
                  <button
                    type="button"
                    onClick={() => copyValue('self-login', selfItem.accountLogin || '')}
                    className="p-1 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                    title="Copier"
                  >
                    {copiedKey === 'self-login' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Mot de passe actuel</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-mono font-bold text-sm">
                  {selfItem.accountPassword
                    ? showSelfPwd
                      ? selfItem.accountPassword
                      : '••••••••••••'
                    : 'Non défini'}
                </span>
                {selfItem.accountPassword && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowSelfPwd((v) => !v)}
                      className="p-1 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                      title={showSelfPwd ? 'Masquer' : 'Afficher'}
                    >
                      {showSelfPwd ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyValue('self-pwd', selfItem.accountPassword || '')}
                      className="p-1 text-slate-400 hover:text-[var(--accent-text)] cursor-pointer"
                      title="Copier"
                    >
                      {copiedKey === 'self-pwd' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <form
            onSubmit={(e) => handleSelfPasswordChange(e, selfItem)}
            className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <div className="font-semibold text-sm">Changer mon mot de passe</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">Nouveau mot de passe</label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="Min. 6 caractères"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Confirmer le mot de passe</label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="Répétez le mot de passe"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                />
              </div>
            </div>
            {selfMsg && (
              <p className={selfMsg.isError ? 'text-red-600 font-medium' : 'text-emerald-700 dark:text-emerald-400 font-medium'}>
                {selfMsg.text}
              </p>
            )}
            <button
              type="submit"
              disabled={busyId === selfItem.id || !onSaveRoster}
              className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              Mettre à jour mon mot de passe
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
