import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CloudDownload,
  Database,
  FileText,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Save,
  Search,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BrandImage } from '../components/PublicLayout';
import { PrintMenu } from '../components/PrintMenu';
import { StickyNotesWidget } from '../components/portal/StickyNotesWidget';
import { ResourcesSection } from '../components/portal/ResourcesSection';
import { ListManagerProvider } from '../components/portal/ManagedSelect';
import {
  CommsSection,
  GradesSection,
  HomeworkSection,
  SchoolLifeSection,
  SettingsSection,
} from '../components/portal/GradesAndLifeSection';
import {
  buildDefaultNotes,
} from '../data/seedData';
import { buildAutoAccountFields, isHumanRosterKind } from '../lib/accountUtils';
import {
  fetchEstablishmentBundle,
  fetchEstablishmentById,
  fetchEstablishmentSettings,
  generateSafeDocId,
  removeSubDoc,
  saveAttendance,
  saveCommItem,
  saveEstablishmentSettings,
  saveEvaluation,
  saveHomework,
  saveRosterItem,
  saveScheduleSlot,
  saveStickyNote,
  updateEstablishment,
} from '../services/firestoreService';
import {
  DEFAULT_CUSTOM_LISTS,
  DEFAULT_ESTABLISHMENT_SETTINGS,
  mergeEstablishmentSettings,
} from '../lib/portalUtils';
import {
  USER_ROLE_LABELS,
  type AttendanceRecord,
  type CommItem,
  type CommMeta,
  type Establishment,
  type EstablishmentSettings,
  type Evaluation,
  type HomeworkEntry,
  type RosterItem,
  type ScheduleSlot,
  type StickyNote,
  type UserSpaceRole,
} from '../types/proedt';

type PortalNavId =
  | 'accueil'
  | 'ressources'
  | 'notes'
  | 'vie_scolaire'
  | 'cahier_de_texte'
  | 'communication'
  | 'parametres';

const PORTAL_NAV: Array<{ id: PortalNavId; label: string; icon: typeof Home }> = [
  { id: 'accueil', label: 'Accueil', icon: Home },
  { id: 'ressources', label: 'Ressources', icon: CalendarDays },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'vie_scolaire', label: 'Vie scolaire', icon: ClipboardCheck },
  { id: 'cahier_de_texte', label: 'Cahier de texte', icon: BookOpen },
  { id: 'communication', label: 'Communication', icon: MessageSquare },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
];

function getFrenchDayLabel(): string {
  const raw = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function getNotesStorageKey(slug: string): string {
  return `proedt_notes_${slug}`;
}

export function EstablishmentPortalPage({ slug }: { slug: string }) {
  const {
    user,
    authReady,
    isSuperAdmin,
    darkMode,
    toggleDarkMode,
    navigate,
    openAuthModal,
    logout,
    pushToast,
    setAccentColor,
  } = useApp();

  const [est, setEst] = useState<Establishment | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveSynced, setLiveSynced] = useState(false);

  const [activeNav, setActiveNav] = useState<PortalNavId>('accueil');
  const [activeRole, setActiveRole] = useState<UserSpaceRole>('admin');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const [roster, setRoster] = useState<RosterItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleSlot[]>([]);
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [homework, setHomework] = useState<HomeworkEntry[]>([]);
  const [comms, setComms] = useState<CommItem[]>([]);
  const [notes, setNotes] = useState<StickyNote[]>([]);
  const [settings, setSettings] = useState<EstablishmentSettings>(DEFAULT_ESTABLISHMENT_SETTINGS);

  const isOwnerOrAdmin = Boolean(
    est && user && user.emailVerified && (isSuperAdmin || est.ownerId === user.uid)
  );
  const perms = useMemo(() => {
    const writeBase = isOwnerOrAdmin && liveSynced;
    const isAdmin = activeRole === 'admin';
    const isProf = activeRole === 'prof';
    const isVS = activeRole === 'vs';
    const isStaff = activeRole === 'personnel';
    const isEleve = activeRole === 'eleve';
    return {
      canEditAdmin: writeBase && isAdmin,
      canEditEdt:
        writeBase &&
        (isAdmin ||
          (isStaff && settings.staffPermissions.editEdt) ||
          (isProf && settings.profPermissions.editOwnEdt)),
      canEditOwnEdtOnly: !isAdmin && isProf && settings.profPermissions.editOwnEdt,
      canManageRoster:
        writeBase && (isAdmin || (isStaff && settings.staffPermissions.manageRoster)),
      canManageGrades:
        writeBase &&
        (isAdmin || isProf || (isStaff && settings.staffPermissions.manageGrades)),
      canManageAttendance:
        writeBase &&
        (isAdmin || isProf || isVS || (isStaff && settings.staffPermissions.manageAttendance)),
      canManageHomework: writeBase && (isAdmin || isProf),
      canManageReservations:
        writeBase &&
        (isAdmin ||
          isVS ||
          (isProf && settings.profPermissions.manageReservations) ||
          (isStaff && settings.staffPermissions.manageReservations) ||
          (isEleve && settings.modulesEnabled.reservations)),
      canPublishComms:
        writeBase &&
        (isAdmin ||
          isVS ||
          (isProf && settings.profPermissions.publishComms) ||
          (isStaff && settings.staffPermissions.publishComms)),
    };
  }, [isOwnerOrAdmin, liveSynced, activeRole, settings]);

  // Close notification popover on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Load establishment + bundle
  useEffect(() => {
    if (!authReady) {
      setLoading(true);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      setLiveSynced(false);

      const found = await fetchEstablishmentById(slug);
      if (!active) return;

      if (!found) {
        setEst(null);
        setRoster([]);
        setSchedule([]);
        setEvaluations([]);
        setAttendance([]);
        setHomework([]);
        setComms([]);
        setNotes([]);
        document.title = 'ProEDT 2027 — Établissement introuvable';
        setLoading(false);
        return;
      }

      setEst(found);
      if (found.accentColor) setAccentColor(found.accentColor);
      document.title = `ProEDT — ${found.name}${found.city ? ` (${found.city})` : ''}`;

      const canReadLive = Boolean(
        user && user.emailVerified && (isSuperAdmin || found.ownerId === user.uid)
      );

      if (canReadLive) {
        try {
          const [bundle, remoteSettings] = await Promise.all([
            fetchEstablishmentBundle(found.id),
            fetchEstablishmentSettings(found.id),
          ]);
          if (!active) return;
          rosterRef.current = bundle.roster;
          setRoster(bundle.roster);
          setSchedule(bundle.schedule);
          setEvaluations(bundle.evaluations);
          setAttendance(bundle.attendance);
          setHomework(bundle.homework);
          setComms(bundle.comms);
          setNotes(
            bundle.notes.length > 0
              ? bundle.notes.sort((a, b) => a.order - b.order)
              : buildDefaultNotes(found.id, user!.uid)
          );
          if (remoteSettings) {
            setSettings(remoteSettings);
            try {
              localStorage.setItem(
                `proedt_settings_${found.slug}`,
                JSON.stringify(remoteSettings)
              );
            } catch {
              // ignore
            }
          } else {
            try {
              const rawS = localStorage.getItem(`proedt_settings_${found.slug}`);
              setSettings(
                rawS
                  ? mergeEstablishmentSettings(JSON.parse(rawS) as Partial<EstablishmentSettings>)
                  : DEFAULT_ESTABLISHMENT_SETTINGS
              );
            } catch {
              setSettings(DEFAULT_ESTABLISHMENT_SETTINGS);
            }
          }
          setLiveSynced(true);
          setLoading(false);
          return;
        } catch {
          // Fall through to empty read-only view
        }
      }

      setRoster([]);
      setSchedule([]);
      setComms([]);
      setEvaluations([]);
      setAttendance([]);
      setHomework([]);

      try {
        const rawS = localStorage.getItem(`proedt_settings_${found.slug}`);
        setSettings(
          rawS
            ? mergeEstablishmentSettings(JSON.parse(rawS) as Partial<EstablishmentSettings>)
            : DEFAULT_ESTABLISHMENT_SETTINGS
        );
      } catch {
        setSettings(DEFAULT_ESTABLISHMENT_SETTINGS);
      }

      // Restore local sticky notes when previewing
      try {
        const raw = localStorage.getItem(getNotesStorageKey(found.slug));
        if (raw) {
          const parsed = JSON.parse(raw) as StickyNote[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setNotes(parsed);
            setLoading(false);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
      setNotes(buildDefaultNotes(found.id, user?.uid || found.ownerId));
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, [slug, user, authReady, isSuperAdmin, setAccentColor]);

  // Keyboard shortcuts: Ctrl+K search, Ctrl+S save toast
  const handleManualSave = useCallback(async () => {
    setSaving(true);
    try {
      if (est && isOwnerOrAdmin && liveSynced) {
        await updateEstablishment(est.id, { accentColor: est.accentColor || '#152858' });
        pushToast('Base synchronisée avec Firestore.', 'success');
      } else {
        try {
          if (est) {
            localStorage.setItem(getNotesStorageKey(est.slug), JSON.stringify(notes));
          }
        } catch {
          // ignore
        }
        pushToast(
          user
            ? 'Modifications enregistrées localement.'
            : 'Aperçu lecture seule — connectez-vous pour synchroniser sur Firestore.',
          'info'
        );
      }
    } catch {
      pushToast('Erreur lors de la sauvegarde.', 'error');
    } finally {
      setSaving(false);
    }
  }, [est, isOwnerOrAdmin, liveSynced, notes, pushToast, user]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleManualSave]);

  // Export JSON backup
  const handleExportJson = () => {
    if (!est) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      establishment: est,
      roster,
      schedule,
      evaluations,
      attendance,
      homework,
      comms,
      notes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proedt-${est.slug}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast(`Sauvegarde JSON exportée (${est.name}).`, 'success');
  };

  // Sticky notes handlers
  const persistNotesLocal = (next: StickyNote[]) => {
    if (!est) return;
    try {
      localStorage.setItem(getNotesStorageKey(est.slug), JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleChangeNote = async (updated: StickyNote) => {
    setNotes((prev) => {
      const next = prev.map((n) => (n.id === updated.id ? updated : n));
      persistNotesLocal(next);
      return next;
    });
    if (est && isOwnerOrAdmin && liveSynced) {
      try {
        await saveStickyNote(est.id, updated, false);
      } catch {
        // Fallback create if doc does not exist yet
        await saveStickyNote(est.id, updated, true).catch(() => {});
      }
    }
  };

  const handleAddNote = async () => {
    if (!est) return;
    const newNote: StickyNote = {
      id: generateSafeDocId('note'),
      estId: est.id,
      title: '',
      content: '',
      color: 'blue',
      order: notes.length + 1,
      ownerId: user?.uid || est.ownerId,
    };
    setNotes((prev) => {
      const next = [...prev, newNote];
      persistNotesLocal(next);
      return next;
    });
    if (isOwnerOrAdmin && liveSynced) {
      await saveStickyNote(est.id, newNote, true).catch(() => {});
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!est) return;
    setNotes((prev) => {
      const next = prev.filter((n) => n.id !== noteId);
      persistNotesLocal(next);
      return next;
    });
    if (isOwnerOrAdmin && liveSynced) {
      await removeSubDoc(est.id, 'notes', noteId).catch(() => {});
    }
  };

  // Portal CRUD handlers
  const rosterRef = useRef<RosterItem[]>(roster);
  useEffect(() => {
    rosterRef.current = roster;
  }, [roster]);
  const settingsRef = useRef<EstablishmentSettings>(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const syncCustomListValue = async (
    key: 'classes' | 'subjects' | 'rooms' | 'teachers',
    rawVal: string | undefined
  ) => {
    if (!est || !user) return;
    const clean = (rawVal || '').trim();
    if (!clean) return;
    const curSettings = settingsRef.current;
    const curList = Array.isArray(curSettings.customLists?.[key])
      ? curSettings.customLists![key]!
      : DEFAULT_CUSTOM_LISTS[key];
    if (curList.some((x) => x.trim().toLowerCase() === clean.toLowerCase())) return;
    const nextSettings: EstablishmentSettings = {
      ...curSettings,
      customLists: {
        ...DEFAULT_CUSTOM_LISTS,
        ...(curSettings.customLists || {}),
        [key]: [...curList, clean],
      },
    };
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    try {
      await saveEstablishmentSettings(est.id, nextSettings, user.uid);
      localStorage.setItem(`proedt_settings_${est.slug}`, JSON.stringify(nextSettings));
    } catch {
      // non-blocking
    }
  };

  const initialClassSyncEstRef = useRef<string | null>(null);

  const findExistingClassItem = (rawClassName: string | undefined): RosterItem | undefined => {
    const clean = (rawClassName || '').trim().toLowerCase();
    if (!clean) return undefined;
    return rosterRef.current.find(
      (r) =>
        (r.kind === 'class' || r.kind === 'group') &&
        (r.name.trim().toLowerCase() === clean ||
          (Boolean(r.code) && r.code!.trim().toLowerCase() === clean))
    );
  };

  const ensureClassRosterItem = async (rawClassName: string | undefined): Promise<RosterItem | null> => {
    if (!est || !user) return null;
    const clean = (rawClassName || '').trim();
    if (!clean) return null;
    const existing = findExistingClassItem(clean);
    if (existing) {
      await syncCustomListValue('classes', existing.name);
      return existing;
    }
    const tempId = `tmp-class-${Date.now()}-${Math.random()}`;
    const classPayload: Omit<RosterItem, 'id' | 'estId' | 'ownerId'> = {
      kind: 'class',
      name: clean,
      code: clean.replace(/\s+/g, '').slice(0, 12).toUpperCase(),
      detail: 'Créée automatiquement depuis les élèves',
      capacity: 30,
    };
    const tempItem: RosterItem = {
      ...classPayload,
      id: tempId,
      estId: est.id,
      ownerId: user.uid,
    };
    // Reserve immediately so bulk student imports never create duplicate class records
    rosterRef.current = [...rosterRef.current, tempItem];
    try {
      const savedClass = await saveRosterItem(
        est.id,
        {
          ...classPayload,
          estId: est.id,
          ownerId: user.uid,
        },
        false
      );
      setRoster((prev) => {
        const already = prev.some((r) => r.id === savedClass.id);
        const next = already ? prev : [...prev, savedClass];
        rosterRef.current = [
          ...next,
          ...rosterRef.current.filter(
            (r) => r.id !== tempId && r.id.startsWith('tmp-') && !next.some((n) => n.id === r.id)
          ),
        ];
        return next;
      });
      await syncCustomListValue('classes', savedClass.name);
      return savedClass;
    } catch {
      rosterRef.current = rosterRef.current.filter((r) => r.id !== tempId);
      return null;
    }
  };

  // Retroactively synchronize classes referenced by already-existing students into the Classes tab
  useEffect(() => {
    if (!est || !user || !liveSynced || !perms.canManageRoster) return;
    if (initialClassSyncEstRef.current === est.id) return;
    initialClassSyncEstRef.current = est.id;
    const seen = new Set<string>();
    const missingClassNames: string[] = [];
    for (const item of rosterRef.current) {
      if (item.kind !== 'student' && item.kind !== 'group') continue;
      const clean = (item.className || '').trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (!findExistingClassItem(clean)) {
        missingClassNames.push(clean);
      }
    }
    if (missingClassNames.length === 0) return;
    let cancelled = false;
    void (async () => {
      let createdCount = 0;
      for (const clsName of missingClassNames) {
        if (cancelled) break;
        const created = await ensureClassRosterItem(clsName);
        if (created && !created.id.startsWith('tmp-')) {
          createdCount += 1;
        }
      }
      if (!cancelled && createdCount > 0) {
        pushToast(
          `${createdCount} classe${createdCount > 1 ? 's' : ''} synchronisée${createdCount > 1 ? 's' : ''} depuis les élèves.`,
          'info'
        );
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [est?.id, user?.uid, liveSynced, perms.canManageRoster]);

  const handleSaveRoster = async (
    item: Omit<RosterItem, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => {
    if (!est || !user) return;
    try {
      let enriched = item;
      let autoLoginCreated: string | null = null;
      if ((item.kind === 'student' || item.kind === 'group') && item.className) {
        const cleanClass = item.className.trim();
        const existingCls = findExistingClassItem(cleanClass);
        enriched = {
          ...enriched,
          className: existingCls ? existingCls.name : cleanClass,
        };
      }
      if (!isUpdate && isHumanRosterKind(item.kind) && !item.accountLogin) {
        const auto = buildAutoAccountFields(
          enriched.name,
          enriched.kind,
          enriched.detail,
          rosterRef.current,
          undefined,
          enriched.firstName,
          enriched.lastName
        );
        enriched = { ...enriched, ...auto };
        autoLoginCreated = auto.accountLogin;
        // Reserve immediately so bulk imports in a tight loop never collide on login
        rosterRef.current = [
          ...rosterRef.current,
          { ...enriched, id: `tmp-${Date.now()}-${Math.random()}`, estId: est.id, ownerId: user.uid },
        ];
      }
      const saved = await saveRosterItem(
        est.id,
        {
          ...enriched,
          estId: est.id,
          ownerId: user.uid,
        },
        isUpdate
      );
      setRoster((prev) => {
        const next = isUpdate
          ? prev.map((r) => (r.id === saved.id ? { ...r, ...saved } : r))
          : [...prev, saved];
        rosterRef.current = next;
        return next;
      });
      // Synchronize directory entries with Classes tab and dropdown lists (Paramètres -> Listes déroulantes)
      if (saved.kind === 'class' || saved.kind === 'group') {
        await syncCustomListValue('classes', saved.name);
        if (saved.kind === 'group' && saved.className) {
          await ensureClassRosterItem(saved.className);
        }
      } else if (saved.kind === 'subject') {
        await syncCustomListValue('subjects', saved.name);
      } else if (saved.kind === 'room') {
        await syncCustomListValue('rooms', saved.name);
      } else if (saved.kind === 'teacher') {
        await syncCustomListValue('teachers', saved.name);
        if (saved.subject) await syncCustomListValue('subjects', saved.subject);
        if (saved.defaultRoom) await syncCustomListValue('rooms', saved.defaultRoom);
      } else if (saved.kind === 'student' && saved.className) {
        await ensureClassRosterItem(saved.className);
      }
      pushToast(
        isUpdate
          ? `${saved.name} mis à jour.`
          : autoLoginCreated
            ? `${saved.name} ajouté · Compte ProEDT créé : ${autoLoginCreated}`
            : `${saved.name} ajouté.`,
        'success'
      );
    } catch {
      pushToast('Impossible d’enregistrer cet élément.', 'error');
    }
  };

  const handleDeleteRoster = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'roster', id);
      setRoster((prev) => {
        const next = prev.filter((r) => r.id !== id);
        rosterRef.current = next;
        return next;
      });
      pushToast('Élément supprimé.', 'info');
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleSaveSlot = async (
    slot: Omit<ScheduleSlot, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => {
    if (!est || !user) return;
    try {
      const saved = await saveScheduleSlot(
        est.id,
        { ...slot, estId: est.id, ownerId: user.uid },
        isUpdate
      );
      setSchedule((prev) =>
        isUpdate ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved]
      );
      const statusText =
        saved.status === 'cancelled'
          ? 'Cours marqué comme annulé.'
          : saved.status === 'replaced'
            ? 'Remplacement enregistré.'
            : saved.status === 'room_changed'
              ? 'Changement de salle enregistré.'
              : isUpdate
                ? 'Cours mis à jour.'
                : 'Nouveau cours ajouté.';
      const timeLabel = `${saved.day} ${saved.startTime}`;
      const act = await saveCommItem(est.id, {
        estId: est.id,
        kind: 'activity',
        title: 'Modification · EDT',
        body: `${user.displayName || 'Administration'} — ${statusText} (${timeLabel})`,
        authorName: user.displayName || 'Administration',
        dateLabel: timeLabel,
        ownerId: user.uid,
      });
      setComms((prev) => [act, ...prev]);
      pushToast('Emploi du temps mis à jour.', 'success');
    } catch {
      pushToast('Impossible d’enregistrer le créneau.', 'error');
    }
  };

  const handleDeleteSlot = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'schedule', id);
      setSchedule((prev) => prev.filter((s) => s.id !== id));
      pushToast('Cours supprimé.', 'info');
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleAddReservation = async (
    title: string,
    body: string,
    dateLabel: string,
    meta: CommMeta
  ) => {
    if (!est || !user) return;
    try {
      const saved = await saveCommItem(est.id, {
        estId: est.id,
        kind: 'reservation',
        title,
        body,
        authorName: user.displayName || USER_ROLE_LABELS[activeRole],
        target: meta.className || 'Salle',
        dateLabel,
        metaJson: JSON.stringify(meta),
        ownerId: user.uid,
      });
      setComms((prev) => [saved, ...prev]);
      pushToast('Réservation ajoutée.', 'success');
    } catch {
      pushToast('Impossible d’enregistrer la réservation.', 'error');
    }
  };

  const handleSaveEvaluation = async (
    ev: Omit<Evaluation, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => {
    if (!est || !user) return;
    try {
      const saved = await saveEvaluation(
        est.id,
        {
          ...ev,
          estId: est.id,
          ownerId: user.uid,
        },
        isUpdate
      );
      setEvaluations((prev) =>
        isUpdate ? prev.map((e) => (e.id === saved.id ? saved : e)) : [saved, ...prev]
      );
      pushToast(isUpdate ? 'Notes mises à jour.' : 'Évaluation enregistrée.', 'success');
    } catch {
      pushToast('Impossible d’enregistrer l’évaluation.', 'error');
    }
  };

  const handleDeleteEvaluation = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'evaluations', id);
      setEvaluations((prev) => prev.filter((e) => e.id !== id));
      pushToast('Évaluation supprimée.', 'info');
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleBatchSaveAttendance = async (
    records: Array<Omit<AttendanceRecord, 'id' | 'estId' | 'ownerId'>>
  ) => {
    if (!est || !user) return;
    try {
      const created: AttendanceRecord[] = [];
      for (const rec of records) {
        const saved = await saveAttendance(est.id, {
          ...rec,
          estId: est.id,
          ownerId: user.uid,
        });
        created.push(saved);
      }
      setAttendance((prev) => [...created, ...prev]);
      pushToast(`${created.length} signalement(s) enregistré(s).`, 'success');
    } catch {
      pushToast('Impossible d’enregistrer la feuille d’appel.', 'error');
    }
  };

  const handleToggleJustified = async (rec: AttendanceRecord) => {
    if (!est || !user) return;
    try {
      const updated = await saveAttendance(
        est.id,
        { ...rec, justified: !rec.justified },
        true
      );
      setAttendance((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    } catch {
      pushToast('Mise à jour impossible.', 'error');
    }
  };

  const handleDeleteAttendance = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'attendance', id);
      setAttendance((prev) => prev.filter((a) => a.id !== id));
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleAddHomework = async (hw: Omit<HomeworkEntry, 'id' | 'estId' | 'ownerId'>) => {
    if (!est || !user) return;
    try {
      const saved = await saveHomework(est.id, {
        ...hw,
        estId: est.id,
        ownerId: user.uid,
      });
      setHomework((prev) => [saved, ...prev]);
      pushToast('Devoir publié.', 'success');
    } catch {
      pushToast('Impossible de publier ce devoir.', 'error');
    }
  };

  const handleToggleDone = async (hw: HomeworkEntry) => {
    if (!est || !user) return;
    try {
      const updated = await saveHomework(est.id, { ...hw, done: !hw.done }, true);
      setHomework((prev) => prev.map((h) => (h.id === updated.id ? updated : h)));
    } catch {
      pushToast('Mise à jour impossible.', 'error');
    }
  };

  const handleDeleteHomework = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'homework', id);
      setHomework((prev) => prev.filter((h) => h.id !== id));
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleSaveComm = async (
    item: Omit<CommItem, 'id' | 'estId' | 'ownerId' | 'authorName'> & {
      id?: string;
      authorName?: string;
    },
    isUpdate: boolean
  ) => {
    if (!est || !user) return;
    try {
      const saved = await saveCommItem(
        est.id,
        {
          ...item,
          estId: est.id,
          authorName: item.authorName || user.displayName || USER_ROLE_LABELS[activeRole],
          ownerId: user.uid,
        },
        isUpdate
      );
      setComms((prev) =>
        isUpdate ? prev.map((c) => (c.id === saved.id ? saved : c)) : [saved, ...prev]
      );
      pushToast(isUpdate ? 'Publication mise à jour.' : 'Publication enregistrée.', 'success');
    } catch {
      pushToast('Impossible d’enregistrer cette publication.', 'error');
    }
  };

  const handleDeleteComm = async (id: string) => {
    if (!est) return;
    try {
      await removeSubDoc(est.id, 'comms', id);
      setComms((prev) => prev.filter((c) => c.id !== id));
    } catch {
      pushToast('Suppression impossible.', 'error');
    }
  };

  const handleSaveEstablishmentPatch = async (
    patch: Partial<
      Pick<Establishment, 'name' | 'city' | 'postalCode' | 'academicYear' | 'accentColor' | 'isPublic'>
    >
  ) => {
    if (!est) return;
    try {
      await updateEstablishment(est.id, patch);
      setEst((prev) => (prev ? { ...prev, ...patch } : prev));
      if (patch.accentColor) setAccentColor(patch.accentColor);
    } catch {
      pushToast('Impossible de sauvegarder les informations de l’établissement.', 'error');
    }
  };

  const handleSaveEstSettings = async (next: EstablishmentSettings) => {
    if (!est || !user) return;
    try {
      await saveEstablishmentSettings(est.id, next, user.uid);
      setSettings(next);
      try {
        localStorage.setItem(`proedt_settings_${est.slug}`, JSON.stringify(next));
      } catch {
        // ignore
      }
      pushToast(`Paramètres enregistrés pour ${est.name}.`, 'success');
    } catch {
      pushToast('Impossible d’enregistrer les paramètres.', 'error');
    }
  };

  // Computed metrics preserving rich seed aggregates
  const classes = useMemo(() => roster.filter((r) => r.kind === 'class'), [roster]);
  const students = useMemo(() => roster.filter((r) => r.kind === 'student'), [roster]);
  const groups = useMemo(() => roster.filter((r) => r.kind === 'group'), [roster]);
  const teachers = useMemo(() => roster.filter((r) => r.kind === 'teacher'), [roster]);
  const staff = useMemo(() => roster.filter((r) => r.kind === 'staff'), [roster]);
  const subjects = useMemo(() => roster.filter((r) => r.kind === 'subject'), [roster]);
  const rooms = useMemo(() => roster.filter((r) => r.kind === 'room'), [roster]);
  const materials = useMemo(() => roster.filter((r) => r.kind === 'material'), [roster]);
  const reservations = useMemo(() => comms.filter((c) => c.kind === 'reservation'), [comms]);
  const activityFeed = useMemo(
    () => comms.filter((c) => c.kind === 'activity' || c.kind === 'news').slice(0, 8),
    [comms]
  );
  const cancelledSlots = useMemo(
    () => schedule.filter((s) => s.status !== 'normal'),
    [schedule]
  );

  const metrics = useMemo(() => {
    const s = est?.stats;
    return {
      eleves: Math.max(students.length, s?.eleves ?? 0),
      responsables: s?.responsables ?? 0,
      professeurs: Math.max(teachers.length, s?.professeurs ?? 0),
      personnels: Math.max(staff.length, s?.personnels ?? 0),
      classes: Math.max(classes.length, s?.classes ?? 0),
      groupes: Math.max(groups.length, s?.groupes ?? 0),
      matieres: Math.max(subjects.length, s?.matieres ?? 0),
      salles: Math.max(rooms.length, s?.salles ?? 0),
      reservations: Math.max(reservations.length, s?.reservations ?? 0),
      materiels: Math.max(materials.length, s?.materiels ?? 0),
      bulletins: Math.max(evaluations.length, s?.bulletins ?? 0),
      documents: s?.documents ?? 0,
    };
  }, [
    est,
    students.length,
    teachers.length,
    staff.length,
    classes.length,
    groups.length,
    subjects.length,
    rooms.length,
    reservations.length,
    materials.length,
    evaluations.length,
  ]);

  // Chart data: effectifs par classe
  const chartData = useMemo(() => {
    return classes.map((clsObj) => {
      const classEvals = evaluations.filter((e) => e.className === clsObj.name);
      const avg =
        classEvals.length > 0
          ? Number(
              (
                classEvals.reduce((sum, e) => sum + (e.average ?? 0), 0) / classEvals.length
              ).toFixed(1)
            )
          : 0;
      return {
        name: clsObj.name,
        effectif: clsObj.capacity || 0,
        moyenne: avg,
      };
    });
  }, [classes, evaluations]);

  // Quick search results
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const navHits = PORTAL_NAV.filter((n) => !q || n.label.toLowerCase().includes(q)).map((n) => ({
      id: `nav-${n.id}`,
      type: 'Rubrique',
      label: n.label,
      sub: 'Navigation',
      action: () => {
        setActiveNav(n.id);
        setSearchOpen(false);
      },
    }));
    if (!q) return navHits;
    const rosterHits = roster
      .filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.className || '').toLowerCase().includes(q) ||
          (r.detail || '').toLowerCase().includes(q)
      )
      .slice(0, 10)
      .map((r) => ({
        id: r.id,
        type:
          r.kind === 'student'
            ? 'Élève'
            : r.kind === 'teacher'
              ? 'Professeur'
              : r.kind === 'class'
                ? 'Classe'
                : r.kind === 'room'
                  ? 'Salle'
                  : 'Ressource',
        label: r.name,
        sub: r.className || r.detail || '',
        action: () => {
          setActiveNav('ressources');
          setSearchOpen(false);
        },
      }));
    return [...navHits, ...rosterHits].slice(0, 12);
  }, [searchQuery, roster]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1117] flex items-center justify-center">
        <div className="text-sm text-slate-500 dark:text-slate-400">
          Chargement du portail établissement…
        </div>
      </div>
    );
  }

  if (!est) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1117] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
          <GraduationCap className="w-8 h-8 text-slate-400 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
            Établissement introuvable
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            La base <span className="font-mono">/{slug}</span> n’existe pas, est privée ou a été supprimée.
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {!user && (
              <button
                type="button"
                onClick={() => openAuthModal('scolaire')}
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                Se connecter
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/annuaire')}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              Annuaire
            </button>
            <button
              type="button"
              onClick={() => navigate('/console')}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              Console Super Admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeNavLabel = PORTAL_NAV.find((n) => n.id === activeNav)?.label || 'Accueil';
  const roleLabel = USER_ROLE_LABELS[activeRole];
  const displayName = user?.displayName || est.ownerName || 'Administration';
  const currentTeacherName =
    activeRole === 'prof' ? user?.displayName || teachers[0]?.name || '' : '';
  const visibleNav = PORTAL_NAV.filter((item) => {
    if (item.id === 'notes') return settings.modulesEnabled.notes;
    if (item.id === 'vie_scolaire') return settings.modulesEnabled.vieScolaire;
    if (item.id === 'cahier_de_texte') return settings.modulesEnabled.cahierDeTexte;
    if (item.id === 'communication') return settings.modulesEnabled.communication;
    return true;
  });
  const unjustifiedCount = attendance.filter((a) => !a.justified).length;

  const summaryItems = [
    { label: 'Élèves', value: metrics.eleves },
    { label: 'Responsables', value: metrics.responsables },
    { label: 'Professeurs', value: metrics.professeurs },
    { label: 'Personnels', value: metrics.personnels },
    { label: 'Classes', value: metrics.classes },
    { label: 'Groupes', value: metrics.groupes },
    { label: 'Matières', value: metrics.matieres },
    { label: 'Salles', value: metrics.salles },
    { label: 'Réservations', value: metrics.reservations },
    { label: 'Matériels', value: metrics.materiels },
    { label: 'Bulletins', value: metrics.bulletins },
    { label: 'Documents', value: metrics.documents },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1117] text-slate-900 dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 bg-white dark:bg-[#0F161E] border-r border-slate-200 dark:border-slate-800 flex flex-col transition-transform duration-200 lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen no-print ${
          mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveNav('accueil')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <BrandImage />
            <div className="min-w-0 leading-tight">
              <div className="text-[14px] font-bold font-display truncate text-slate-900 dark:text-slate-100">
                {est.name}
              </div>
              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                /{est.slug}
              </div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fermer le menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
          <div>
            <label
              htmlFor="role-preview-select"
              className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Espace actif (aperçu admin)
            </label>
            <select
              id="role-preview-select"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value as UserSpaceRole)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-xs font-medium text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            >
              {(Object.keys(USER_ROLE_LABELS) as UserSpaceRole[]).map((role) => (
                <option key={role} value={role}>
                  {USER_ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>

          <div className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate px-0.5">
            {user ? (
              <>
                Connecté :{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {displayName}
                </span>
              </>
            ) : (
              <span>Mode aperçu public</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigate('/console')}
            className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Changer / créer une base</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={logout}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Déconnexion</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal('superadmin')}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Connexion</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 dark:bg-[#0F161E]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-1.5 text-sm min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate hidden sm:inline">
                {est.name}
              </span>
              <span className="text-slate-400 hidden sm:inline">/</span>
              <span className="font-medium text-slate-600 dark:text-slate-300 truncate">
                {activeNavLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleManualSave}
              disabled={saving}
              title="Enregistrer (Ctrl+S)"
              aria-label="Enregistrer"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              title="Exporter une sauvegarde JSON"
              aria-label="Exporter une sauvegarde JSON"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <CloudDownload className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              title="Recherche rapide (Ctrl+K)"
              className="hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131B24] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs text-slate-500 dark:text-slate-400 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Rechercher…</span>
              <kbd className="font-mono text-[10px] px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Rechercher"
              className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Notifications popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                title="Notifications récentes"
                className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {cancelledSlots.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-1.5 w-80 max-w-[90vw] rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-700 shadow-xl p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="text-xs font-bold">Notifications récentes</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      {cancelledSlots.length + comms.filter((c) => c.kind === 'news').length}
                    </span>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {cancelledSlots.slice(0, 4).map((slot) => (
                      <div key={slot.id} className="text-xs p-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900/60">
                        <div className="font-semibold text-red-900 dark:text-red-200">
                          {slot.subject} ({slot.className}) · Annulé
                        </div>
                        <div className="text-red-700/90 dark:text-red-300/90 text-[11px]">
                          {slot.day} {slot.startTime} {slot.note ? `· ${slot.note}` : ''}
                        </div>
                      </div>
                    ))}
                    {comms
                      .filter((c) => c.kind === 'news')
                      .slice(0, 2)
                      .map((n) => (
                        <div key={n.id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                          <div className="font-semibold text-slate-800 dark:text-slate-100">
                            {n.title}
                          </div>
                          <div className="text-slate-500 dark:text-slate-400 text-[11px] line-clamp-2 mt-0.5">
                            {n.body}
                          </div>
                        </div>
                      ))}
                    {cancelledSlots.length === 0 &&
                      comms.filter((c) => c.kind === 'news').length === 0 && (
                        <div className="text-xs text-slate-500 py-4 text-center">
                          Aucune notification récente.
                        </div>
                      )}
                  </div>
                </div>
              )}
            </div>

            <div className="hidden xl:block">
              <PrintMenu />
            </div>

            <button
              type="button"
              onClick={() => navigate('/console')}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Ma console</span>
            </button>

            <span className="hidden lg:inline text-[11.5px] font-medium text-slate-500 dark:text-slate-400 px-1">
              {roleLabel}
            </span>

            <button
              type="button"
              onClick={toggleDarkMode}
              title={darkMode ? 'Mode clair' : 'Mode sombre'}
              aria-label="Basculer le thème"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Body Content */}
        <ListManagerProvider
          settings={settings}
          roster={roster}
          canEditLists={perms.canEditAdmin && activeRole === 'admin'}
          onSaveSettings={handleSaveEstSettings}
        >
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6 print:space-y-0">
          {/* Print-only Header (hidden on EDT tab which uses its own dedicated header & footer) */}
          {activeNav !== 'ressources' && (
            <div className="print-only mb-4 pb-3 border-b border-slate-300 flex items-end justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900">{est.name}</h1>
                <p className="text-xs text-slate-600">
                  {est.type} · {est.city} · Année scolaire {est.academicYear}
                </p>
              </div>
              <div className="text-xs text-slate-500">
                Imprimé le {new Date().toLocaleDateString('fr-FR')}
              </div>
            </div>
          )}

          {/* Read-only preview notice when signed out */}
          {!user && (
            <div className="no-print rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B24] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <AlertCircle className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <span>
                  Vous consultez l’aperçu de <strong>{est.name}</strong>. Connectez-vous pour
                  modifier et synchroniser la base Firestore.
                </span>
              </div>
              <button
                type="button"
                onClick={() => openAuthModal('superadmin')}
                className="px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white font-semibold hover:opacity-90 cursor-pointer"
              >
                Se connecter
              </button>
            </div>
          )}

          {activeNav === 'accueil' && (
            <div className="space-y-6">
              {/* Greeting Row */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Espace {roleLabel} · {getFrenchDayLabel()}
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mt-1">
                    Bonjour, {displayName}
                  </h1>
                  {settings.branding.welcomeMessage && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-2xl">
                      {settings.branding.welcomeMessage}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 no-print">
                  <PrintMenu />
                  <button
                    type="button"
                    onClick={() => setActiveNav('ressources')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>Voir l’emploi du temps</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveNav('vie_scolaire')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:opacity-90 text-white text-xs font-semibold cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Faire l’appel</span>
                  </button>
                </div>
              </div>

              {/* Sticky Notes Widget */}
              <StickyNotesWidget
                notes={notes}
                onChangeNote={handleChangeNote}
                onAddNote={handleAddNote}
                onDeleteNote={handleDeleteNote}
              />

              {/* 4 KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Élèves actifs</span>
                    <GraduationCap className="w-4 h-4 text-[var(--accent-text)]" />
                  </div>
                  <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {metrics.eleves}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Répartis dans {metrics.classes} classes · {metrics.groupes} groupe
                    {metrics.groupes > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Équipes &amp; Ressources</span>
                    <Users className="w-4 h-4 text-[var(--accent-text)]" />
                  </div>
                  <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {metrics.professeurs}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Professeurs · {metrics.salles} salles · {metrics.matieres} matières
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Absences &amp; retards du jour</span>
                    <ClipboardCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {attendance.length}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {unjustifiedCount} non justifié{unjustifiedCount > 1 ? 's' : ''}
                  </p>
                </div>

                <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>Base pédagogique</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {evaluations.length}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Évaluations · {homework.length} devoirs au cahier
                  </p>
                </div>
              </div>

              {/* 12-Col Analytics + Activity Feed */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <section className="lg:col-span-7 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                        Effectifs &amp; moyennes par classe
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Répartition des classes de l’année scolaire {est.academicYear}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveNav('notes')}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer no-print"
                    >
                      Détails
                    </button>
                  </div>

                  <div className="h-[260px] w-full">
                    {chartData.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                        Ajoutez des classes dans Ressources pour afficher les effectifs.
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={chartData}
                          margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke={darkMode ? '#1E293B' : '#E2E8F0'}
                          />
                          <XAxis
                            dataKey="name"
                            tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip
                            cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                            contentStyle={{
                              borderRadius: '10px',
                              border: darkMode ? '1px solid #334155' : '1px solid #E2E8F0',
                              backgroundColor: darkMode ? '#0F161E' : '#FFFFFF',
                              fontSize: '12px',
                            }}
                          />
                          <Bar
                            dataKey="effectif"
                            name="Élèves"
                            fill="#94A3B8"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      Activité récente &amp; modifications EDT
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveNav('ressources')}
                      className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer no-print"
                    >
                      EDT
                    </button>
                  </div>

                  {activityFeed.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-500 py-10">
                      Aucune modification récente enregistrée.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto max-h-[260px] pr-1">
                      {activityFeed.map((act) => {
                        const isCancel =
                          act.title.toLowerCase().includes('annul') ||
                          act.body.toLowerCase().includes('annul');
                        return (
                          <li key={act.id} className="py-2.5 flex items-start gap-2.5">
                            <span
                              className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                                isCancel ? 'bg-red-500' : 'bg-amber-500'
                              }`}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {act.title}
                              </div>
                              <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                                {act.body}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </div>

              {/* 12-Metric Complete Database Summary */}
              <section className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                      Synthèse complète de la base de données
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Volumétrie agrégée pour {est.name} ({est.city})
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {est.stats.comptes || metrics.eleves + metrics.professeurs + metrics.personnels}{' '}
                    comptes
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {summaryItems.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg bg-slate-50 dark:bg-[#0F161E] border border-slate-200/70 dark:border-slate-800 px-3.5 py-3"
                    >
                      <div className="text-[11.5px] font-medium text-slate-500 dark:text-slate-400">
                        {item.label}
                      </div>
                      <div className="font-display text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                        {item.value}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeNav === 'ressources' && (
            <ResourcesSection
              est={est}
              roster={roster}
              schedule={schedule}
              reservations={reservations}
              settings={settings}
              activeRole={activeRole}
              currentTeacherName={currentTeacherName}
              canEditEdt={perms.canEditEdt}
              canEditOwnEdtOnly={perms.canEditOwnEdtOnly}
              canManageRoster={perms.canManageRoster}
              canManageReservations={perms.canManageReservations}
              onSaveRoster={handleSaveRoster}
              onDeleteRoster={handleDeleteRoster}
              onSaveSlot={handleSaveSlot}
              onDeleteSlot={handleDeleteSlot}
              onAddReservation={handleAddReservation}
              onDeleteReservation={handleDeleteComm}
            />
          )}

          {activeNav === 'notes' && (
            <GradesSection
              evaluations={evaluations}
              students={students}
              classes={classes}
              subjects={subjects}
              canEdit={perms.canManageGrades}
              onSaveEvaluation={handleSaveEvaluation}
              onDeleteEvaluation={handleDeleteEvaluation}
            />
          )}

          {activeNav === 'vie_scolaire' && (
            <SchoolLifeSection
              attendance={attendance}
              students={students}
              teachers={teachers}
              schedule={schedule}
              settings={settings}
              activeRole={activeRole}
              currentTeacherName={currentTeacherName}
              canEdit={perms.canManageAttendance}
              onBatchSaveAttendance={handleBatchSaveAttendance}
              onToggleJustified={handleToggleJustified}
              onDeleteAttendance={handleDeleteAttendance}
            />
          )}

          {activeNav === 'cahier_de_texte' && (
            <HomeworkSection
              homework={homework}
              classes={classes}
              canEdit={perms.canManageHomework}
              onAddHomework={handleAddHomework}
              onToggleDone={handleToggleDone}
              onDeleteHomework={handleDeleteHomework}
            />
          )}

          {activeNav === 'communication' && (
            <CommsSection
              comms={comms}
              roster={roster}
              settings={settings}
              canEdit={perms.canPublishComms}
              currentUserId={user?.uid || activeRole}
              onSaveComm={handleSaveComm}
              onDeleteComm={handleDeleteComm}
            />
          )}

          {activeNav === 'parametres' && (
            <SettingsSection
              est={est}
              settings={settings}
              roster={roster}
              rooms={rooms}
              activeRole={activeRole}
              currentTeacherName={currentTeacherName}
              canEditAdmin={perms.canEditAdmin}
              darkMode={darkMode}
              onToggleDarkMode={toggleDarkMode}
              onSaveEstablishmentPatch={handleSaveEstablishmentPatch}
              onSaveSettings={handleSaveEstSettings}
              onSaveRoster={handleSaveRoster}
              onExportJson={handleExportJson}
            />
          )}
        </main>
        </ListManagerProvider>
      </div>

      {/* Ctrl+K Quick Search Modal */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] bg-slate-950/50 backdrop-blur-xs p-4 no-print"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Rechercher un élève, professeur, classe, salle ou rubrique…"
                className="flex-1 bg-transparent text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {searchResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Aucun résultat pour « {searchQuery} ».
                </div>
              ) : (
                searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={res.action}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate text-slate-900 dark:text-slate-100">
                        {res.label}
                      </div>
                      {res.sub && (
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {res.sub}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400 shrink-0">
                      {res.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
