import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cake,
  CalendarClock,
  CheckCircle2,
  Download,
  FileDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import type {
  CommItem,
  CommMeta,
  Establishment,
  EstablishmentSettings,
  RosterItem,
  RosterKind,
  ScheduleSlot,
  UserSpaceRole,
} from '../../types/proedt';
import {
  getActiveSchoolDays,
  getSchoolDayFromIsoDate,
  getTodayIso,
  parseCommMeta,
} from '../../lib/portalUtils';
import { TimetableSection } from './TimetableSection';
import { ManagedSelect } from './ManagedSelect';
import { ImportExportBar } from './ImportExportBar';
import { StudentPicker } from './StudentPicker';
import {
  ImportWorkspace,
  type ImportDraftRow,
  type ImportHistoryEntry,
  type ImportTargetKind,
  parseImportFileToRows,
} from './ImportWorkspace';
import {
  exportCsv,
  exportJson,
  exportPdfTable,
  readFileAsText,
  slugifyFilename,
} from '../../lib/importExport';

export function ResourcesSection({
  est,
  roster,
  schedule,
  reservations,
  settings,
  activeRole,
  currentTeacherName,
  canEditEdt,
  canEditOwnEdtOnly,
  canManageRoster,
  canManageReservations,
  onSaveRoster,
  onDeleteRoster,
  onSaveSlot,
  onDeleteSlot,
  onAddReservation,
  onDeleteReservation,
}: {
  est: Establishment;
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  reservations: CommItem[];
  settings: EstablishmentSettings;
  activeRole: UserSpaceRole;
  currentTeacherName: string;
  canEditEdt: boolean;
  canEditOwnEdtOnly: boolean;
  canManageRoster: boolean;
  canManageReservations: boolean;
  onSaveRoster: (
    item: Omit<RosterItem, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
  onDeleteRoster: (id: string) => Promise<void>;
  onSaveSlot: (
    slot: Omit<ScheduleSlot, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
  onAddReservation: (
    title: string,
    body: string,
    dateLabel: string,
    meta: CommMeta
  ) => Promise<void>;
  onDeleteReservation: (id: string) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<
    'edt' | 'classes' | 'eleves' | 'equipes' | 'salles' | 'reservations' | 'matieres' | 'importation'
  >('edt');
  const [search, setSearch] = useState('');

  // Dedicated Importation tab state
  const [importTarget, setImportTarget] = useState<ImportTargetKind>('student');
  const [importFileName, setImportFileName] = useState('');
  const [importRows, setImportRows] = useState<ImportDraftRow[]>([]);
  const [importHistory, setImportHistory] = useState<ImportHistoryEntry[]>([]);

  // Roster create/edit modal
  const [editItem, setEditItem] = useState<Partial<RosterItem> & { kind: RosterKind } | null>(null);
  const [isEditingRoster, setIsEditingRoster] = useState(false);

  // Class students consultation modal
  const [viewingClass, setViewingClass] = useState<RosterItem | null>(null);
  const [classStudentSearch, setClassStudentSearch] = useState('');
  const liveViewingClass = useMemo(
    () => (viewingClass ? roster.find((r) => r.id === viewingClass.id) || null : null),
    [viewingClass, roster]
  );

  // Room reservation form
  const rooms = useMemo(() => roster.filter((r) => r.kind === 'room'), [roster]);
  const classes = useMemo(() => roster.filter((r) => r.kind === 'class'), [roster]);
  const allStudents = useMemo(() => roster.filter((r) => r.kind === 'student'), [roster]);
  const bookableRooms = useMemo(() => {
    if (activeRole === 'eleve') {
      return rooms.filter(
        (r) => r.studentBookable || settings.studentBookableRoomIds.includes(r.id)
      );
    }
    return rooms;
  }, [rooms, activeRole, settings.studentBookableRoomIds]);

  const [resRoom, setResRoom] = useState<string>('');
  const [resDate, setResDate] = useState<string>(getTodayIso());
  const [resSlot, setResSlot] = useState<string>(
    settings.timeSlots[0]?.start
      ? `${settings.timeSlots[0].start}-${settings.timeSlots[0].end}`
      : '08:00-08:55'
  );
  const [resClass, setResClass] = useState<string>('');
  const [resReason, setResReason] = useState<string>('');

  const effectiveResRoom = resRoom || bookableRooms[0]?.name || '';
  const startOfSelectedSlot = resSlot.split('-')[0] || '08:00';
  const selectedDay = getSchoolDayFromIsoDate(resDate);

  // Conflict check against EDT & existing reservations
  const conflictWarning = useMemo(() => {
    if (!effectiveResRoom || !resDate) return null;
    if (selectedDay) {
      const slotHit = schedule.find(
        (s) =>
          s.day === selectedDay &&
          s.roomName.toLowerCase() === effectiveResRoom.toLowerCase() &&
          s.startTime === startOfSelectedSlot &&
          s.status !== 'cancelled' &&
          !(s.cancelledDates || []).includes(resDate)
      );
      if (slotHit) {
        return `Salle déjà occupée par le cours ${slotHit.subject} (${slotHit.className} — ${slotHit.teacherName}).`;
      }
    }
    const existingHit = reservations.find((r) => {
      const m = parseCommMeta(r);
      return (
        m.roomName?.toLowerCase() === effectiveResRoom.toLowerCase() &&
        m.slotDate === resDate &&
        m.slotTime === resSlot
      );
    });
    if (existingHit) {
      return `Déjà réservée : ${existingHit.title} (${existingHit.authorName}).`;
    }
    return null;
  }, [effectiveResRoom, resDate, resSlot, selectedDay, schedule, startOfSelectedSlot, reservations]);

  const STUDENT_REGIMES = ['Externe', 'Demi-pensionnaire', 'Interne', 'Autre'];

  const splitStudentName = (item: Partial<RosterItem>): { lastName: string; firstName: string } => {
    if (item.lastName || item.firstName) {
      return { lastName: item.lastName || '', firstName: item.firstName || '' };
    }
    const parts = (item.name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return { lastName: parts[0] || '', firstName: '' };
    return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
  };

  const getStudentsForClass = (cls: RosterItem): RosterItem[] => {
    if (cls.kind === 'group' && Array.isArray(cls.memberIds)) {
      if (cls.memberIds.length === 0) return [];
      const idSet = new Set(cls.memberIds);
      return allStudents
        .filter((s) => idSet.has(s.id))
        .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    const targetName = (cls.name || '').trim().toLowerCase();
    const targetCode = (cls.code || '').trim().toLowerCase();
    const parentName = cls.kind === 'group' ? (cls.className || '').trim().toLowerCase() : '';
    const direct = allStudents.filter((s) => {
      const sc = (s.className || '').trim().toLowerCase();
      if (!sc) return false;
      return sc === targetName || (Boolean(targetCode) && sc === targetCode);
    });
    const matched =
      direct.length > 0 || !parentName
        ? direct
        : allStudents.filter((s) => (s.className || '').trim().toLowerCase() === parentName);
    return matched.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  };

  const handleRemoveStudentFromGroup = async (group: RosterItem, studentId: string) => {
    const baseIds = Array.isArray(group.memberIds)
      ? group.memberIds
      : getStudentsForClass(group).map((s) => s.id);
    const nextMemberIds = baseIds.filter((id) => id !== studentId);
    await onSaveRoster(
      {
        id: group.id,
        kind: 'group',
        name: group.name,
        code: group.code || '',
        className: group.className || '',
        memberIds: nextMemberIds,
        detail: group.detail || '',
        email: group.email || '',
        capacity: group.capacity ?? 0,
        average: group.average ?? 0,
        birthDate: group.birthDate || '',
        defaultRoom: group.defaultRoom || '',
        studentBookable: Boolean(group.studentBookable),
        subjectColor: group.subjectColor || '',
        accountLogin: group.accountLogin,
        accountPassword: group.accountPassword,
        accountSpace: group.accountSpace,
        accountActive: group.accountActive,
        accountPasswordUpdatedAt: group.accountPasswordUpdatedAt,
      },
      true
    );
  };

  const handleOpenClassStudents = (cls: RosterItem) => {
    setClassStudentSearch('');
    setViewingClass(cls);
  };

  const handleOpenAddRoster = (kind: RosterKind, presetClassName?: string) => {
    setIsEditingRoster(false);
    setEditItem({
      kind,
      name: '',
      firstName: '',
      lastName: '',
      code: '',
      className: kind === 'group' ? presetClassName ?? '' : presetClassName ?? (classes[0]?.name || ''),
      memberIds: kind === 'group' ? [] : undefined,
      regime: kind === 'student' ? 'Demi-pensionnaire' : '',
      subject: '',
      detail: '',
      email: '',
      capacity: kind === 'room' ? 30 : 25,
      birthDate: '',
      defaultRoom: '',
      studentBookable: false,
      subjectColor: '#152858',
    });
  };

  const handleOpenEditRoster = (item: RosterItem) => {
    setIsEditingRoster(true);
    if (item.kind === 'student' || item.kind === 'teacher') {
      const split = splitStudentName(item);
      setEditItem({ ...item, lastName: split.lastName, firstName: split.firstName });
    } else if (item.kind === 'group') {
      const initialMembers = Array.isArray(item.memberIds)
        ? [...item.memberIds]
        : getStudentsForClass(item).map((s) => s.id);
      setEditItem({ ...item, memberIds: initialMembers });
    } else {
      setEditItem({ ...item });
    }
  };

  const submitRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    const isStudent = editItem.kind === 'student';
    const isTeacher = editItem.kind === 'teacher';
    const hasSplitName = isStudent || isTeacher;
    const lastName = hasSplitName ? (editItem.lastName || '').trim() : undefined;
    const firstName = hasSplitName ? (editItem.firstName || '').trim() : undefined;
    const combinedName = hasSplitName
      ? [lastName ? lastName.toUpperCase() : '', firstName || ''].filter(Boolean).join(' ').trim() ||
        (editItem.name || '').trim()
      : (editItem.name || '').trim();
    if (!combinedName) return;
    await onSaveRoster(
      {
        id: editItem.id,
        kind: editItem.kind,
        name: combinedName,
        ...(isStudent ? { firstName: firstName || '', lastName: lastName || '', regime: editItem.regime || '' } : {}),
        ...(isTeacher ? { firstName: firstName || '', lastName: lastName || '', subject: (editItem.subject || '').trim() } : {}),
        code: editItem.code?.trim() || '',
        className:
          editItem.kind === 'student' || editItem.kind === 'group' ? editItem.className || '' : '',
        ...(editItem.kind === 'group' ? { memberIds: editItem.memberIds || [] } : {}),
        detail: editItem.detail?.trim() || '',
        email: editItem.email?.trim() || '',
        capacity: Number(editItem.capacity) || 0,
        average: editItem.average ?? 0,
        birthDate: editItem.birthDate || '',
        defaultRoom: editItem.defaultRoom || '',
        studentBookable: Boolean(editItem.studentBookable),
        subjectColor: editItem.subjectColor || '',
        accountLogin: editItem.accountLogin,
        accountPassword: editItem.accountPassword,
        accountSpace: editItem.accountSpace,
        accountActive: editItem.accountActive,
        accountPasswordUpdatedAt: editItem.accountPasswordUpdatedAt,
      },
      isEditingRoster
    );
    setEditItem(null);
  };

  const submitReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveResRoom || !resReason.trim() || conflictWarning) return;
    const title = `Réservation ${effectiveResRoom}`;
    const body = `${resReason.trim()}${resClass ? ` — Classe : ${resClass}` : ''}`;
    const dateLabel = `${resDate} · ${resSlot}`;
    await onAddReservation(title, body, dateLabel, {
      roomName: effectiveResRoom,
      slotDate: resDate,
      slotTime: resSlot,
      className: resClass,
      bookedByRole: activeRole,
    });
    setResReason('');
  };

  const renderTable = (
    items: RosterItem[],
    emptyText: string,
    opts?: {
      showClass?: boolean;
      showStudentCount?: boolean;
      showBirthDate?: boolean;
      showTeacherRoom?: boolean;
      showRoomFlag?: boolean;
      showColor?: boolean;
      showAccountLogin?: boolean;
      showRegime?: boolean;
      showSubject?: boolean;
    }
  ) => {
    const q = search.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        !q ||
        i.name.toLowerCase().includes(q) ||
        (i.firstName || '').toLowerCase().includes(q) ||
        (i.lastName || '').toLowerCase().includes(q) ||
        (i.regime || '').toLowerCase().includes(q) ||
        (i.subject || '').toLowerCase().includes(q) ||
        (i.detail || '').toLowerCase().includes(q) ||
        (i.className || '').toLowerCase().includes(q) ||
        (i.defaultRoom || '').toLowerCase().includes(q) ||
        (i.accountLogin || '').toLowerCase().includes(q)
    );
    if (list.length === 0) {
      return (
        <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyText}
        </div>
      );
    }
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-2.5 px-4">Nom</th>
              <th className="py-2.5 px-4">Code</th>
              {opts?.showAccountLogin && <th className="py-2.5 px-4">Identifiant</th>}
              {opts?.showClass && <th className="py-2.5 px-4">Classe</th>}
              {opts?.showStudentCount && <th className="py-2.5 px-4">Élèves</th>}
              {opts?.showBirthDate && <th className="py-2.5 px-4">Naissance</th>}
              {opts?.showRegime && <th className="py-2.5 px-4">Régime</th>}
              {opts?.showSubject && <th className="py-2.5 px-4">Matière</th>}
              {opts?.showTeacherRoom && <th className="py-2.5 px-4">Salle habituelle</th>}
              {opts?.showRoomFlag && <th className="py-2.5 px-4">Réserv. élèves</th>}
              {opts?.showColor && <th className="py-2.5 px-4">Couleur</th>}
              <th className="py-2.5 px-4">{opts?.showRegime || opts?.showSubject ? 'Infos complémentaires' : 'Détails'}</th>
              <th className="py-2.5 px-4 text-right">Capacité</th>
              {canManageRoster && <th className="py-2.5 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((item) => {
              const studentBookable =
                item.studentBookable || settings.studentBookableRoomIds.includes(item.id);
              const classStudentsCount = opts?.showStudentCount
                ? getStudentsForClass(item).length
                : 0;
              return (
                <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {opts?.showStudentCount ? (
                      <button
                        type="button"
                        onClick={() => handleOpenClassStudents(item)}
                        className="text-left hover:text-[var(--accent-text)] hover:underline cursor-pointer inline-flex items-center gap-2"
                      >
                        <span>{item.name}</span>
                        {item.kind === 'group' && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)]">
                            Groupe
                          </span>
                        )}
                      </button>
                    ) : (
                      item.name
                    )}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                    {item.code || '—'}
                  </td>
                  {opts?.showAccountLogin && (
                    <td className="py-2.5 px-4 font-mono text-xs text-[var(--accent-text)]">
                      {item.accountLogin || '—'}
                    </td>
                  )}
                  {opts?.showClass && (
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                      {item.className || '—'}
                    </td>
                  )}
                  {opts?.showStudentCount && (
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => handleOpenClassStudents(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F161E] hover:border-[var(--accent)] hover:text-[var(--accent-text)] text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span className="tabular-nums">{classStudentsCount}</span>
                        <span>Consulter</span>
                      </button>
                    </td>
                  )}
                  {opts?.showBirthDate && (
                    <td className="py-2.5 px-4 text-xs font-mono text-slate-500">
                      {item.birthDate ? (
                        <span className="inline-flex items-center gap-1">
                          <Cake className="w-3 h-3 text-pink-500" />
                          {item.birthDate}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  {opts?.showRegime && (
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {item.regime || '—'}
                    </td>
                  )}
                  {opts?.showSubject && (
                    <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-200">
                      {item.subject || '—'}
                    </td>
                  )}
                  {opts?.showTeacherRoom && (
                    <td className="py-2.5 px-4 text-xs font-mono text-slate-600 dark:text-slate-300">
                      {item.defaultRoom || 'Auto'}
                    </td>
                  )}
                  {opts?.showRoomFlag && (
                    <td className="py-2.5 px-4 text-xs">
                      {studentBookable ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          Oui
                        </span>
                      ) : (
                        <span className="text-slate-400">Non</span>
                      )}
                    </td>
                  )}
                  {opts?.showColor && (
                    <td className="py-2.5 px-4">
                      {item.subjectColor ? (
                        <span
                          className="inline-block w-4 h-4 rounded border border-slate-300 dark:border-slate-600"
                          style={{ backgroundColor: item.subjectColor }}
                          title={item.subjectColor}
                        />
                      ) : (
                        '—'
                      )}
                    </td>
                  )}
                  <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                    {item.detail || '—'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {item.capacity || '—'}
                  </td>
                  {canManageRoster && (
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenEditRoster(item)}
                        aria-label={`Modifier ${item.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[var(--accent-text)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoster(item.id)}
                        aria-label={`Supprimer ${item.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5 print:space-y-0">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ressources &amp; Emploi du temps
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            EDT interactif, réservations de salles, classes, élèves, équipes pédagogiques et matières
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 no-print">
          {[
            { id: 'edt', label: 'Emploi du temps' },
            ...(settings.modulesEnabled.reservations
              ? [{ id: 'reservations', label: 'Réservations' }]
              : []),
            { id: 'classes', label: 'Classes' },
            { id: 'eleves', label: 'Élèves' },
            { id: 'equipes', label: 'Professeurs' },
            { id: 'salles', label: 'Salles' },
            { id: 'matieres', label: 'Matières' },
            ...(canManageRoster || canEditEdt
              ? [
                  {
                    id: 'importation',
                    label:
                      importRows.length > 0
                        ? `Importation (${importRows.length})`
                        : 'Importation',
                  },
                ]
              : []),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                subTab === t.id
                  ? 'bg-[var(--accent)] text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'edt' && (
        <TimetableSection
          est={est}
          roster={roster}
          schedule={schedule}
          settings={settings}
          activeRole={activeRole}
          currentTeacherName={currentTeacherName}
          canEditEdt={canEditEdt}
          canEditOwnOnly={canEditOwnEdtOnly}
          onSaveSlot={onSaveSlot}
          onDeleteSlot={onDeleteSlot}
          onOpenImportTab={(text, file) => {
            const parsed = parseImportFileToRows(
              text,
              file.name,
              'edt',
              getActiveSchoolDays(settings)
            );
            setImportTarget('edt');
            setImportFileName(file.name);
            setImportRows(parsed);
            setSubTab('importation');
          }}
        />
      )}

      {subTab === 'importation' && (
        <ImportWorkspace
          est={est}
          settings={settings}
          roster={roster}
          schedule={schedule}
          canManageRoster={canManageRoster}
          canEditEdt={canEditEdt}
          target={importTarget}
          fileName={importFileName}
          rows={importRows}
          history={importHistory}
          onChangeTarget={(next) => {
            setImportTarget(next);
            setImportRows([]);
            setImportFileName('');
          }}
          onChangeRows={setImportRows}
          onLoadFile={async (file, tgt) => {
            const text = await readFileAsText(file);
            const parsed = parseImportFileToRows(
              text,
              file.name,
              tgt,
              getActiveSchoolDays(settings)
            );
            if (parsed.length === 0) {
              throw new Error('Aucune ligne valide trouvée dans ce fichier.');
            }
            setImportTarget(tgt);
            setImportFileName(file.name);
            setImportRows(parsed);
          }}
          onCommitImport={async () => {
            let imported = 0;
            let skipped = 0;
            for (const row of importRows) {
              if (!row.selected) {
                skipped++;
                continue;
              }
              if (row.target === 'edt') {
                if (!row.subject.trim() || !row.className.trim()) {
                  skipped++;
                  continue;
                }
                await onSaveSlot(
                  {
                    day: row.day,
                    startTime: row.startTime || '08:00',
                    endTime: row.endTime || '08:55',
                    subject: row.subject.trim(),
                    className: row.className.trim(),
                    teacherName: row.teacherName.trim() || 'À définir',
                    roomName: row.roomName.trim(),
                    status: 'normal',
                    weekType: row.weekType || 'AB',
                    isExceptional: Boolean(row.isExceptional),
                    exceptionDate: row.exceptionDate || undefined,
                    cancelledDates: [],
                    color: '',
                    note: row.note.trim(),
                    replacementTeacher: '',
                    replacementRoom: '',
                  },
                  false
                );
                imported++;
              } else {
                const isStudent = row.kind === 'student';
                const isTeacher = row.kind === 'teacher';
                const hasSplitName = isStudent || isTeacher;
                const lastName = row.lastName.trim();
                const firstName = row.firstName.trim();
                const effectiveName = hasSplitName
                  ? [lastName.toUpperCase(), firstName].filter(Boolean).join(' ').trim() ||
                    row.name.trim()
                  : row.name.trim();
                if (!effectiveName) {
                  skipped++;
                  continue;
                }
                await onSaveRoster(
                  {
                    kind: row.kind,
                    name: effectiveName,
                    ...(isStudent
                      ? {
                          firstName,
                          lastName,
                          regime: row.regime.trim(),
                        }
                      : {}),
                    ...(isTeacher
                      ? {
                          firstName,
                          lastName,
                          subject: row.subject.trim(),
                        }
                      : {}),
                    code: row.code.trim(),
                    className: row.className.trim(),
                    capacity: Number(row.capacity) || 0,
                    defaultRoom: row.defaultRoom.trim(),
                    birthDate: row.birthDate.trim(),
                    detail: row.detail.trim(),
                  },
                  false
                );
                imported++;
              }
            }
            const now = new Date();
            setImportHistory((prev) => [
              {
                id: `hist-${Date.now()}`,
                fileName: importFileName || 'Saisie manuelle',
                target: importTarget,
                importedCount: imported,
                skippedCount: skipped,
                at: `${now.toLocaleDateString('fr-FR')} ${now.toLocaleTimeString('fr-FR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`,
              },
              ...prev.slice(0, 14),
            ]);
            setImportRows([]);
            setImportFileName('');
          }}
          onClearSession={() => {
            setImportRows([]);
            setImportFileName('');
          }}
          onGoToTarget={(tgt) => {
            if (tgt === 'edt') setSubTab('edt');
            else if (tgt === 'student') setSubTab('eleves');
            else if (tgt === 'class') setSubTab('classes');
            else if (tgt === 'teacher') setSubTab('equipes');
            else if (tgt === 'room') setSubTab('salles');
            else if (tgt === 'subject') setSubTab('matieres');
          }}
        />
      )}

      {subTab === 'reservations' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-[var(--accent-text)]" />
                <h2 className="font-display text-base font-bold">Réserver une salle</h2>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {activeRole === 'eleve'
                  ? `Accès élève : ${bookableRooms.length} salle(s) autorisée(s) par l’administration`
                  : `Toutes les salles disponibles (${bookableRooms.length})`}
              </span>
            </div>

            {!canManageReservations ? (
              <div className="text-xs text-slate-500 p-4 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                Votre rôle actuel ne permet pas d’effectuer une réservation de salle.
              </div>
            ) : bookableRooms.length === 0 ? (
              <div className="text-xs text-amber-800 dark:text-amber-200 p-4 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                {activeRole === 'eleve'
                  ? 'Aucune salle n’est encore autorisée à la réservation pour les élèves. L’administration peut les activer dans Paramètres → Droits.'
                  : 'Ajoutez d’abord des salles dans l’onglet Salles.'}
              </div>
            ) : (
              <form onSubmit={submitReservation} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Salle *</label>
                    <select
                      value={effectiveResRoom}
                      onChange={(e) => setResRoom(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                    >
                      {bookableRooms.map((r) => (
                        <option key={r.id} value={r.name}>
                          {r.name} {r.capacity ? `(${r.capacity} pl.)` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={resDate}
                      onChange={(e) => setResDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Créneau *</label>
                    <select
                      value={resSlot}
                      onChange={(e) => setResSlot(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                    >
                      {settings.timeSlots.map((ts) => (
                        <option key={ts.id} value={`${ts.start}-${ts.end}`}>
                          {ts.start}–{ts.end} {ts.label ? `(${ts.label})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium mb-1">Classe (optionnel)</label>
                    <select
                      value={resClass}
                      onChange={(e) => setResClass(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                    >
                      <option value="">— Aucune / Groupe libre —</option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {conflictWarning ? (
                  <div className="flex items-center gap-2 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{conflictWarning}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Salle libre sur ce créneau.</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <ManagedSelect
                    listKey="reservationReasons"
                    required
                    value={resReason}
                    onChange={(val) => setResReason(val)}
                    emptyLabel="— Sélectionner un motif —"
                    wrapperClassName="flex-1"
                    className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={Boolean(conflictWarning)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Réserver la salle
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              <span>Réservations enregistrées ({reservations.length})</span>
              <ImportExportBar
                compact
                onExportCsv={() =>
                  exportCsv(
                    `reservations-${est.slug}`,
                    ['Salle', 'Date', 'Créneau', 'Classe', 'Motif', 'Auteur'],
                    reservations.map((r) => {
                      const m = parseCommMeta(r);
                      return [
                        m.roomName || r.target || '',
                        m.slotDate || r.dateLabel || '',
                        m.slotTime || '',
                        m.className || '',
                        r.body || r.title || '',
                        r.authorName || '',
                      ];
                    })
                  )
                }
                onExportPdf={() =>
                  exportPdfTable({
                    title: 'Réservations de salles',
                    estName: est.name,
                    headers: ['Salle', 'Date', 'Créneau', 'Classe', 'Motif', 'Auteur'],
                    orientation: 'landscape',
                    rows: reservations.map((r) => {
                      const m = parseCommMeta(r);
                      return [
                        m.roomName || r.target || '',
                        m.slotDate || r.dateLabel || '',
                        m.slotTime || '',
                        m.className || '',
                        r.body || r.title || '',
                        r.authorName || '',
                      ];
                    }),
                  })
                }
              />
            </div>
            {reservations.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aucune réservation pour le moment.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Salle</th>
                      <th className="py-2.5 px-4">Date &amp; Créneau</th>
                      <th className="py-2.5 px-4">Motif</th>
                      <th className="py-2.5 px-4">Par</th>
                      {canManageReservations && <th className="py-2.5 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {reservations.map((res) => (
                      <tr key={res.id}>
                        <td className="py-2.5 px-4 font-semibold">{res.title}</td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                          {res.dateLabel}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                          {res.body}
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-500">{res.authorName}</td>
                        {canManageReservations && (
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onDeleteReservation(res.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                              aria-label="Annuler la réservation"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab !== 'edt' && subTab !== 'reservations' && subTab !== 'importation' && (
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrer…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ImportExportBar
                compact
                canImport={canManageRoster}
                importAccept=".csv,.json"
                onExportCsv={() => {
                  const activeItems = roster.filter((r) => {
                    if (subTab === 'classes') return r.kind === 'class' || r.kind === 'group';
                    if (subTab === 'eleves') return r.kind === 'student';
                    if (subTab === 'equipes') return r.kind === 'teacher' || r.kind === 'staff';
                    if (subTab === 'salles') return r.kind === 'room';
                    if (subTab === 'matieres') return r.kind === 'subject' || r.kind === 'material';
                    return false;
                  });
                  if (subTab === 'eleves') {
                    exportCsv(
                      `eleves-${est.slug}`,
                      ['Nom', 'Prénom', 'Classe', 'Date de naissance', 'Régime', 'Infos complémentaires', 'Identifiant', 'Code'],
                      activeItems.map((it) => {
                        const split = splitStudentName(it);
                        return [
                          split.lastName,
                          split.firstName,
                          it.className || '',
                          it.birthDate || '',
                          it.regime || '',
                          it.detail || '',
                          it.accountLogin || '',
                          it.code || '',
                        ];
                      })
                    );
                    return;
                  }
                  if (subTab === 'equipes') {
                    exportCsv(
                      `professeurs-${est.slug}`,
                      ['Nom', 'Prénom', 'Date de naissance', 'Matière', 'Salle', 'Infos complémentaires', 'Identifiant', 'Type', 'Code'],
                      activeItems.map((it) => {
                        const split = splitStudentName(it);
                        return [
                          split.lastName,
                          split.firstName,
                          it.birthDate || '',
                          it.subject || '',
                          it.defaultRoom || '',
                          it.detail || '',
                          it.accountLogin || '',
                          it.kind,
                          it.code || '',
                        ];
                      })
                    );
                    return;
                  }
                  exportCsv(
                    `${slugifyFilename(subTab)}-${est.slug}`,
                    ['Nom', 'Type', 'Code', 'Classe', 'Capacité', 'Salle par défaut', 'Date naissance', 'Détail'],
                    activeItems.map((it) => [
                      it.name,
                      it.kind,
                      it.code || '',
                      it.className || '',
                      it.capacity ?? '',
                      it.defaultRoom || '',
                      it.birthDate || '',
                      it.detail || '',
                    ])
                  );
                }}
                onExportPdf={() => {
                  const activeItems = roster.filter((r) => {
                    if (subTab === 'classes') return r.kind === 'class' || r.kind === 'group';
                    if (subTab === 'eleves') return r.kind === 'student';
                    if (subTab === 'equipes') return r.kind === 'teacher' || r.kind === 'staff';
                    if (subTab === 'salles') return r.kind === 'room';
                    if (subTab === 'matieres') return r.kind === 'subject' || r.kind === 'material';
                    return false;
                  });
                  if (subTab === 'eleves') {
                    exportPdfTable({
                      title: 'Liste — Élèves',
                      estName: est.name,
                      headers: ['Nom', 'Prénom', 'Classe', 'Naissance', 'Régime', 'Infos complémentaires', 'Identifiant'],
                      rows: activeItems.map((it) => {
                        const split = splitStudentName(it);
                        return [
                          split.lastName,
                          split.firstName,
                          it.className || '',
                          it.birthDate || '',
                          it.regime || '',
                          it.detail || '',
                          it.accountLogin || '',
                        ];
                      }),
                      orientation: 'landscape',
                    });
                    return;
                  }
                  if (subTab === 'equipes') {
                    exportPdfTable({
                      title: 'Liste — Professeurs & Personnels',
                      estName: est.name,
                      headers: ['Nom', 'Prénom', 'Naissance', 'Matière', 'Salle', 'Infos complémentaires', 'Identifiant'],
                      rows: activeItems.map((it) => {
                        const split = splitStudentName(it);
                        return [
                          split.lastName,
                          split.firstName,
                          it.birthDate || '',
                          it.subject || '',
                          it.defaultRoom || '',
                          it.detail || '',
                          it.accountLogin || '',
                        ];
                      }),
                      orientation: 'landscape',
                    });
                    return;
                  }
                  exportPdfTable({
                    title: `Liste — ${subTab.charAt(0).toUpperCase() + subTab.slice(1)}`,
                    estName: est.name,
                    headers: ['Nom', 'Type', 'Code', 'Classe', 'Capacité', 'Salle', 'Détail'],
                    rows: activeItems.map((it) => [
                      it.name,
                      it.kind,
                      it.code || '',
                      it.className || '',
                      it.capacity ?? '',
                      it.defaultRoom || '',
                      it.detail || '',
                    ]),
                  });
                }}
                onExportJson={() => {
                  const activeItems = roster.filter((r) => {
                    if (subTab === 'classes') return r.kind === 'class' || r.kind === 'group';
                    if (subTab === 'eleves') return r.kind === 'student';
                    if (subTab === 'equipes') return r.kind === 'teacher' || r.kind === 'staff';
                    if (subTab === 'salles') return r.kind === 'room';
                    if (subTab === 'matieres') return r.kind === 'subject' || r.kind === 'material';
                    return false;
                  });
                  exportJson(`${slugifyFilename(subTab)}-${est.slug}`, activeItems);
                }}
                onDownloadTemplate={() => {
                  if (subTab === 'eleves') {
                    exportCsv(
                      'modele-eleves',
                      ['Nom', 'Prénom', 'Classe', 'Date de naissance', 'Régime', 'Infos complémentaires'],
                      [
                        ['DUPONT', 'Léa', '6ème A', '2014-05-12', 'Demi-pensionnaire', 'Allergie arachides'],
                        ['MARTIN', 'Lucas', '6ème A', '2014-09-03', 'Externe', ''],
                      ]
                    );
                    return;
                  }
                  const sample =
                    subTab === 'equipes'
                      ? [['Jean-Luc Martin', 'teacher', 'P001', '', '', 'Salle 101', '', 'Mathématiques']]
                      : subTab === 'salles'
                        ? [['Salle 101', 'room', 'S101', '', '30', '', '', 'Bâtiment A']]
                        : subTab === 'matieres'
                          ? [['Mathématiques', 'subject', 'MAT', '', '', 'Salle 101', '', '']]
                          : [['6ème A', 'class', '6A', '', '28', '', '', '']];
                  exportCsv(
                    `modele-${slugifyFilename(subTab)}`,
                    ['Nom', 'Type', 'Code', 'Classe', 'Capacité', 'Salle par défaut', 'Date naissance', 'Détail'],
                    sample
                  );
                }}
                onImportFile={async (text, file) => {
                  const targetKind: ImportTargetKind =
                    subTab === 'classes'
                      ? 'class'
                      : subTab === 'eleves'
                        ? 'student'
                        : subTab === 'equipes'
                          ? 'teacher'
                          : subTab === 'salles'
                            ? 'room'
                            : 'subject';
                  const parsed = parseImportFileToRows(
                    text,
                    file.name,
                    targetKind,
                    getActiveSchoolDays(settings)
                  );
                  if (parsed.length === 0) throw new Error('Aucune ligne valide trouvée.');
                  setImportTarget(targetKind);
                  setImportFileName(file.name);
                  setImportRows(parsed);
                  setSubTab('importation');
                  return `${parsed.length} ligne${parsed.length > 1 ? 's' : ''} ouverte${parsed.length > 1 ? 's' : ''} dans l’onglet Importation.`;
                }}
              />
            {canManageRoster && (
              <div className="flex flex-wrap gap-2">
                {subTab === 'classes' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('class')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Nouvelle classe
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('group')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Nouveau groupe
                    </button>
                  </>
                )}
                {subTab === 'eleves' && (
                  <button
                    type="button"
                    onClick={() => handleOpenAddRoster('student')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter un élève
                  </button>
                )}
                {subTab === 'equipes' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('teacher')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter un professeur
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('staff')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter personnel
                    </button>
                  </>
                )}
                {subTab === 'salles' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('room')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter une salle
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('reservations')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" /> Réserver une salle
                    </button>
                  </>
                )}
                {subTab === 'matieres' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('subject')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Nouvelle matière
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('material')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter matériel
                    </button>
                  </>
                )}
              </div>
            )}
            </div>
          </div>

          {subTab === 'classes' &&
            renderTable(
              roster.filter((r) => r.kind === 'class' || r.kind === 'group'),
              'Aucune classe enregistrée.',
              { showClass: true, showStudentCount: true }
            )}
          {subTab === 'eleves' &&
            renderTable(
              roster.filter((r) => r.kind === 'student'),
              'Aucun élève affiché dans la liste.',
              { showClass: true, showBirthDate: true, showRegime: true, showAccountLogin: true }
            )}
          {subTab === 'equipes' &&
            renderTable(
              roster.filter((r) => r.kind === 'teacher' || r.kind === 'staff'),
              'Aucun membre d’équipe.',
              { showBirthDate: true, showSubject: true, showTeacherRoom: true, showAccountLogin: true }
            )}
          {subTab === 'salles' &&
            renderTable(
              roster.filter((r) => r.kind === 'room'),
              'Aucune salle enregistrée.',
              { showRoomFlag: true }
            )}
          {subTab === 'matieres' &&
            renderTable(
              roster.filter((r) => r.kind === 'subject' || r.kind === 'material'),
              'Aucune matière ou matériel.',
              { showColor: true, showTeacherRoom: true }
            )}
        </div>
      )}

      {/* Class students consultation modal */}
      {liveViewingClass && (() => {
        const classStudents = getStudentsForClass(liveViewingClass);
        const cq = classStudentSearch.trim().toLowerCase();
        const filteredStudents = classStudents.filter(
          (s) =>
            !cq ||
            s.name.toLowerCase().includes(cq) ||
            (s.firstName || '').toLowerCase().includes(cq) ||
            (s.lastName || '').toLowerCase().includes(cq) ||
            (s.regime || '').toLowerCase().includes(cq) ||
            (s.detail || '').toLowerCase().includes(cq) ||
            (s.accountLogin || '').toLowerCase().includes(cq)
        );
        const regimeCounts = classStudents.reduce<Record<string, number>>((acc, s) => {
          const rg = (s.regime || 'Non renseigné').trim() || 'Non renseigné';
          acc[rg] = (acc[rg] || 0) + 1;
          return acc;
        }, {});
        const exportRows = () =>
          filteredStudents.map((s) => {
            const split = splitStudentName(s);
            return [
              split.lastName,
              split.firstName,
              s.className || liveViewingClass.name,
              s.birthDate || '',
              s.regime || '',
              s.detail || '',
              s.accountLogin || '',
            ];
          });
        const exportHeaders = [
          'Nom',
          'Prénom',
          'Classe',
          'Date de naissance',
          'Régime',
          'Infos complémentaires',
          'Identifiant',
        ];
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
            onClick={() => setViewingClass(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl max-h-[85vh] flex flex-col bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[var(--accent)]/10 text-[var(--accent-text)] flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                      Élèves — {liveViewingClass.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {liveViewingClass.kind === 'group' ? 'Groupe' : 'Classe'}
                      {liveViewingClass.code ? ` · Code ${liveViewingClass.code}` : ''}
                      {liveViewingClass.className ? ` · Rattachement ${liveViewingClass.className}` : ''}
                      {' · '}
                      <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                        {classStudents.length}
                        {liveViewingClass.capacity ? ` / ${liveViewingClass.capacity}` : ''} élève
                        {classStudents.length > 1 ? 's' : ''}
                      </span>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingClass(null)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F161E]/60">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={classStudentSearch}
                    onChange={(e) => setClassStudentSearch(e.target.value)}
                    placeholder="Rechercher un élève (nom, prénom, régime, identifiant)…"
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={filteredStudents.length === 0}
                    onClick={() =>
                      exportCsv(
                        `eleves_${slugifyFilename(liveViewingClass.name)}.csv`,
                        exportHeaders,
                        exportRows()
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    disabled={filteredStudents.length === 0}
                    onClick={() =>
                      exportPdfTable({
                        title: `Liste des élèves — ${liveViewingClass.name}`,
                        estName: est.name,
                        headers: exportHeaders,
                        rows: exportRows(),
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium disabled:opacity-40 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const clsName = liveViewingClass.name;
                      setViewingClass(null);
                      setSearch(clsName);
                      setSubTab('eleves');
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium cursor-pointer"
                  >
                    Ouvrir dans Élèves
                  </button>
                  {canManageRoster && liveViewingClass.kind === 'group' && (
                    <button
                      type="button"
                      onClick={() => handleOpenEditRoster(liveViewingClass)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Modifier les élèves
                    </button>
                  )}
                  {canManageRoster && liveViewingClass.kind !== 'group' && (
                    <button
                      type="button"
                      onClick={() => handleOpenAddRoster('student', liveViewingClass.name)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter un élève
                    </button>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-auto">
                {filteredStudents.length === 0 ? (
                  <div className="p-10 text-center space-y-3">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      {classStudents.length === 0
                        ? `Aucun élève affecté à « ${liveViewingClass.name} ».`
                        : 'Aucun élève ne correspond à votre recherche.'}
                    </p>
                    {canManageRoster && classStudents.length === 0 && (
                      liveViewingClass.kind === 'group' ? (
                        <button
                          type="button"
                          onClick={() => handleOpenEditRoster(liveViewingClass)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Sélectionner des élèves pour ce groupe
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenAddRoster('student', liveViewingClass.name)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Ajouter un élève dans cette classe
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  <table className="w-full text-sm text-left border-collapse">
                    <thead className="sticky top-0 bg-white dark:bg-[#131B24] z-10">
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-2.5 px-4">Élève</th>
                        {liveViewingClass.kind === 'group' && <th className="py-2.5 px-4">Classe</th>}
                        <th className="py-2.5 px-4">Naissance</th>
                        <th className="py-2.5 px-4">Régime</th>
                        <th className="py-2.5 px-4">Identifiant</th>
                        <th className="py-2.5 px-4">Infos complémentaires</th>
                        {canManageRoster && <th className="py-2.5 px-4 text-right">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {st.name}
                          </td>
                          {liveViewingClass.kind === 'group' && (
                            <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                              {st.className || '—'}
                            </td>
                          )}
                          <td className="py-2.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                            {st.birthDate ? (
                              <span className="inline-flex items-center gap-1">
                                <Cake className="w-3 h-3 text-pink-500" />
                                {st.birthDate}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                            {st.regime || '—'}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-xs text-[var(--accent-text)]">
                            {st.accountLogin || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                            {st.detail || '—'}
                          </td>
                          {canManageRoster && (
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleOpenEditRoster(st)}
                                aria-label={`Modifier ${st.name}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-[var(--accent-text)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {liveViewingClass.kind === 'group' ? (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStudentFromGroup(liveViewingClass, st.id)}
                                  title="Retirer du groupe (l’élève reste dans sa classe)"
                                  aria-label={`Retirer ${st.name} du groupe`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onDeleteRoster(st.id)}
                                  aria-label={`Supprimer ${st.name}`}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F161E]/60 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
                    {filteredStudents.length} / {classStudents.length} affiché
                    {filteredStudents.length > 1 ? 's' : ''}
                  </span>
                  {Object.entries(regimeCounts).map(([rg, count]) => (
                    <span key={rg}>
                      {rg} : <strong className="tabular-nums text-slate-700 dark:text-slate-200">{count}</strong>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setViewingClass(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add / Edit roster modal */}
      {editItem && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setEditItem(null)}
        >
          <form
            onSubmit={submitRoster}
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${
              editItem.kind === 'group' ? 'max-w-xl' : 'max-w-md'
            } max-h-[90vh] overflow-y-auto bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4`}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {isEditingRoster ? 'Modifier la fiche' : 'Ajouter un élément'} ({editItem.kind})
              </h2>
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editItem.kind === 'student' || editItem.kind === 'teacher' ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Nom *</label>
                  <input
                    required
                    value={editItem.lastName || ''}
                    onChange={(e) => setEditItem({ ...editItem, lastName: e.target.value })}
                    placeholder={editItem.kind === 'teacher' ? 'MARTIN' : 'DUPONT'}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm uppercase"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Prénom *</label>
                  <input
                    required
                    value={editItem.firstName || ''}
                    onChange={(e) => setEditItem({ ...editItem, firstName: e.target.value })}
                    placeholder={editItem.kind === 'teacher' ? 'Jean-Luc' : 'Léa'}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-medium mb-1">Nom complet / libellé *</label>
                <input
                  required
                  value={editItem.name || ''}
                  onChange={(e) => setEditItem({ ...editItem, name: e.target.value })}
                  placeholder="Libellé"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">Code</label>
                <input
                  value={editItem.code || ''}
                  onChange={(e) => setEditItem({ ...editItem, code: e.target.value })}
                  placeholder="Code"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono"
                />
              </div>
              {editItem.kind === 'student' ? (
                <div>
                  <label className="block text-[11px] font-medium mb-1">Régime</label>
                  <select
                    value={editItem.regime || 'Demi-pensionnaire'}
                    onChange={(e) => setEditItem({ ...editItem, regime: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                  >
                    {STUDENT_REGIMES.map((rg) => (
                      <option key={rg} value={rg}>
                        {rg}
                      </option>
                    ))}
                  </select>
                </div>
              ) : editItem.kind === 'teacher' ? (
                <div>
                  <label className="block text-[11px] font-medium mb-1">Date de naissance</label>
                  <input
                    type="date"
                    value={editItem.birthDate || ''}
                    onChange={(e) => setEditItem({ ...editItem, birthDate: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-medium mb-1">Capacité</label>
                  <input
                    type="number"
                    value={editItem.capacity ?? 0}
                    onChange={(e) => setEditItem({ ...editItem, capacity: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm tabular-nums"
                  />
                </div>
              )}
            </div>

            {(editItem.kind === 'student' || editItem.kind === 'group') && (
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  {editItem.kind === 'group'
                    ? 'Classe de rattachement (optionnel — laisser vide pour multi-classes)'
                    : 'Classe'}
                </label>
                <ManagedSelect
                  listKey="classes"
                  value={editItem.className || ''}
                  onChange={(val) => setEditItem({ ...editItem, className: val })}
                  emptyLabel={
                    editItem.kind === 'group'
                      ? '— Multi-classes / élèves détachés —'
                      : '— Sélectionner une classe —'
                  }
                  className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                />
              </div>
            )}

            {editItem.kind === 'group' && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                <StudentPicker
                  students={allStudents}
                  selectedIds={editItem.memberIds || []}
                  onChange={(memberIds) => setEditItem({ ...editItem, memberIds })}
                  classOptions={classes.map((c) => c.name)}
                  label="Élèves détachés du groupe"
                  maxSelected={60}
                />
              </div>
            )}

            {editItem.kind === 'student' && (
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Date de naissance (icône gâteau sur l’appel)
                </label>
                <input
                  type="date"
                  value={editItem.birthDate || ''}
                  onChange={(e) => setEditItem({ ...editItem, birthDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono"
                />
              </div>
            )}

            {editItem.kind === 'teacher' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Matière</label>
                  <ManagedSelect
                    listKey="subjects"
                    value={editItem.subject || ''}
                    onChange={(val) => setEditItem({ ...editItem, subject: val })}
                    emptyLabel="— Sélectionner une matière —"
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Salle attribuée</label>
                  <ManagedSelect
                    listKey="rooms"
                    value={editItem.defaultRoom || ''}
                    onChange={(val) => setEditItem({ ...editItem, defaultRoom: val })}
                    emptyLabel="— Aucune salle attribuée —"
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                  />
                </div>
              </div>
            )}

            {editItem.kind === 'room' && (
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editItem.studentBookable)}
                  onChange={(e) => setEditItem({ ...editItem, studentBookable: e.target.checked })}
                />
                <span>Autoriser les élèves à réserver cette salle</span>
              </label>
            )}

            {editItem.kind === 'subject' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium mb-1">
                    Salle associée (attribuée automatiquement sur l’EDT)
                  </label>
                  <ManagedSelect
                    listKey="rooms"
                    value={editItem.defaultRoom || ''}
                    onChange={(val) => setEditItem({ ...editItem, defaultRoom: val })}
                    emptyLabel="— Aucune salle associée —"
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                  />
                </div>
                <div className="flex items-center gap-3">
                  <label className="text-[11px] font-medium">Couleur sur l’EDT</label>
                  <input
                    type="color"
                    value={editItem.subjectColor || '#152858'}
                    onChange={(e) => setEditItem({ ...editItem, subjectColor: e.target.value })}
                    className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
                  />
                  <span className="font-mono text-xs text-slate-500">
                    {editItem.subjectColor || '#152858'}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-medium mb-1">
                {editItem.kind === 'student'
                  ? 'Infos complémentaires (allergies, PAI, remarques…)'
                  : editItem.kind === 'teacher'
                    ? 'Infos complémentaires (prof principal, remarques…)'
                    : 'Précision / discipline / localisation'}
              </label>
              <input
                value={editItem.detail || ''}
                onChange={(e) => setEditItem({ ...editItem, detail: e.target.value })}
                placeholder="Optionnel"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                {isEditingRoster ? 'Mettre à jour' : 'Ajouter'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
