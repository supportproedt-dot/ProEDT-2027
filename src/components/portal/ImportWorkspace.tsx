import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  History,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  Establishment,
  EstablishmentSettings,
  RosterItem,
  RosterKind,
  ScheduleSlot,
  SchoolDay,
  WeekType,
} from '../../types/proedt';
import { getActiveSchoolDays } from '../../lib/portalUtils';
import {
  exportCsv,
  parseCsvRecords,
  pickField,
  readFileAsText,
} from '../../lib/importExport';

export type ImportTargetKind = 'student' | 'class' | 'teacher' | 'room' | 'subject' | 'edt';

export interface ImportDraftRow {
  uid: string;
  selected: boolean;
  target: ImportTargetKind;
  // Roster fields
  kind: RosterKind;
  name: string;
  lastName: string;
  firstName: string;
  code: string;
  className: string;
  birthDate: string;
  regime: string;
  capacity: string;
  defaultRoom: string;
  detail: string;
  // EDT fields
  day: SchoolDay;
  startTime: string;
  endTime: string;
  weekType: WeekType;
  subject: string;
  teacherName: string;
  roomName: string;
  note: string;
  isExceptional: boolean;
  exceptionDate: string;
}

export interface ImportHistoryEntry {
  id: string;
  fileName: string;
  target: ImportTargetKind;
  importedCount: number;
  skippedCount: number;
  at: string;
}

export const IMPORT_TARGET_LABELS: Record<ImportTargetKind, string> = {
  student: 'Élèves',
  class: 'Classes / Groupes',
  teacher: 'Professeurs / Personnels',
  room: 'Salles',
  subject: 'Matières / Matériel',
  edt: 'Cours (EDT)',
};

const STUDENT_REGIMES = ['Externe', 'Demi-pensionnaire', 'Interne', 'Autre'];

function normalizeImportBirthDate(raw: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const fr = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (fr) {
    return `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  }
  return s;
}

function splitLegacyStudentName(full: string): { lastName: string; firstName: string } {
  const parts = (full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { lastName: parts[0] || '', firstName: '' };
  return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
}

function makeUid(): string {
  return `imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function parseImportFileToRows(
  text: string,
  fileName: string,
  target: ImportTargetKind,
  activeDays: SchoolDay[]
): ImportDraftRow[] {
  const isJson = fileName.toLowerCase().endsWith('.json');
  const rows: ImportDraftRow[] = [];

  if (target === 'edt') {
    if (isJson) {
      const parsed = JSON.parse(text) as Array<Partial<ScheduleSlot>>;
      if (!Array.isArray(parsed)) throw new Error('Le fichier JSON doit contenir un tableau de cours.');
      for (const s of parsed) {
        if (!s.subject && !s.className) continue;
        const d = activeDays.includes(s.day as SchoolDay) ? (s.day as SchoolDay) : activeDays[0] || 'Lundi';
        rows.push({
          uid: makeUid(),
          selected: true,
          target,
          kind: 'class',
          name: '',
          lastName: '',
          firstName: '',
          code: '',
          className: String(s.className || '').trim(),
          birthDate: '',
          regime: '',
          capacity: '',
          defaultRoom: '',
          detail: '',
          day: d,
          startTime: String(s.startTime || '08:00').trim(),
          endTime: String(s.endTime || '08:55').trim(),
          weekType: s.weekType === 'A' || s.weekType === 'B' ? s.weekType : 'AB',
          subject: String(s.subject || '').trim(),
          teacherName: String(s.teacherName || '').trim(),
          roomName: String(s.roomName || '').trim(),
          note: String(s.note || '').trim(),
          isExceptional: Boolean(s.isExceptional),
          exceptionDate: String(s.exceptionDate || '').trim(),
        });
      }
    } else {
      const { records } = parseCsvRecords(text);
      for (const r of records) {
        const subject = pickField(r, ['matiere', 'subject']);
        const className = pickField(r, ['classe', 'class', 'classname']);
        if (!subject && !className) continue;
        const dayRaw = pickField(r, ['jour', 'day']);
        const day = activeDays.find((d) => d.toLowerCase() === dayRaw.toLowerCase()) || activeDays[0] || 'Lundi';
        const wtRaw = pickField(r, ['frequence', 'semaine', 'weektype']).toUpperCase();
        const excRaw = pickField(r, ['exceptionnel', 'isexceptional']).toLowerCase();
        rows.push({
          uid: makeUid(),
          selected: true,
          target,
          kind: 'class',
          name: '',
          lastName: '',
          firstName: '',
          code: '',
          className,
          birthDate: '',
          regime: '',
          capacity: '',
          defaultRoom: '',
          detail: '',
          day,
          startTime: pickField(r, ['debut', 'start', 'starttime']) || '08:00',
          endTime: pickField(r, ['fin', 'end', 'endtime']) || '08:55',
          weekType: wtRaw === 'A' || wtRaw === 'B' ? (wtRaw as WeekType) : 'AB',
          subject,
          teacherName: pickField(r, ['professeur', 'prof', 'teacher', 'teachername']),
          roomName: pickField(r, ['salle', 'room', 'roomname']),
          note: pickField(r, ['note', 'commentaire']),
          isExceptional: excRaw === 'oui' || excRaw === 'true' || excRaw === '1',
          exceptionDate: pickField(r, ['dateexceptionnelle', 'exceptiondate']),
        });
      }
    }
    return rows;
  }

  const validKinds: RosterKind[] = ['class', 'group', 'student', 'teacher', 'staff', 'room', 'subject', 'material'];
  const defaultKind: RosterKind = target;

  if (isJson) {
    const parsed = JSON.parse(text) as Array<Partial<RosterItem>>;
    if (!Array.isArray(parsed)) throw new Error('Le fichier JSON doit contenir un tableau.');
    for (const r of parsed) {
      const rowKind: RosterKind = validKinds.includes(r.kind as RosterKind) ? (r.kind as RosterKind) : defaultKind;
      let lastName = String(r.lastName || '').trim();
      let firstName = String(r.firstName || '').trim();
      const rawName = String(r.name || '').trim();
      if ((rowKind === 'student' || rowKind === 'teacher') && !lastName && !firstName && rawName) {
        const sp = splitLegacyStudentName(rawName);
        lastName = sp.lastName;
        firstName = sp.firstName;
      }
      const name =
        rowKind === 'student' || rowKind === 'teacher'
          ? [lastName.toUpperCase(), firstName].filter(Boolean).join(' ').trim() || rawName
          : rawName;
      rows.push({
        uid: makeUid(),
        selected: true,
        target,
        kind: rowKind,
        name,
        lastName,
        firstName,
        code: String(r.code || '').trim(),
        className: String(r.className || '').trim(),
        birthDate: normalizeImportBirthDate(String(r.birthDate || '')),
        regime: String(r.regime || '').trim(),
        capacity: r.capacity !== undefined && r.capacity !== null ? String(r.capacity) : '',
        defaultRoom: String(r.defaultRoom || '').trim(),
        detail: String(r.detail || '').trim(),
        day: 'Lundi',
        startTime: '08:00',
        endTime: '08:55',
        weekType: 'AB',
        subject: String(r.subject || '').trim(),
        teacherName: '',
        roomName: '',
        note: '',
        isExceptional: false,
        exceptionDate: '',
      });
    }
  } else {
    const { records } = parseCsvRecords(text);
    for (const rec of records) {
      const kindRaw = pickField(rec, ['type', 'kind']) as RosterKind;
      const rowKind: RosterKind = validKinds.includes(kindRaw) ? kindRaw : defaultKind;
      const rawLast = pickField(rec, ['nom', 'nomdefamille', 'lastname', 'name', 'libelle', 'intitule', 'eleve']);
      const rawFirst = pickField(rec, ['prenom', 'firstname']);
      let lastName = rawLast;
      let firstName = rawFirst;
      let name = rawLast;
      if (rowKind === 'student' || rowKind === 'teacher') {
        if (rawFirst) {
          name = [rawLast.toUpperCase(), rawFirst].filter(Boolean).join(' ').trim();
        } else if (rawLast) {
          const sp = splitLegacyStudentName(rawLast);
          lastName = sp.lastName;
          firstName = sp.firstName;
          name = rawLast.trim();
        }
      }
      rows.push({
        uid: makeUid(),
        selected: true,
        target,
        kind: rowKind,
        name,
        lastName,
        firstName,
        code: pickField(rec, ['code', 'id']),
        className: pickField(rec, ['classe', 'class', 'classname']),
        birthDate: normalizeImportBirthDate(
          pickField(rec, ['datedenaissance', 'datenaissance', 'naissance', 'birthdate', 'ddn'])
        ),
        regime: pickField(rec, ['regime', 'regimes', 'pension', 'statut']),
        capacity: pickField(rec, ['capacite', 'capacity', 'places']),
        defaultRoom: pickField(rec, ['sallepardefaut', 'salle', 'defaultroom', 'room']),
        detail: pickField(rec, [
          'infoscomplementaires',
          'infocomplementaire',
          'informationscomplementaires',
          'infos',
          'info',
          'detail',
          'details',
          'precision',
          'localisation',
          'remarques',
          'observations',
          'note',
        ]),
        day: 'Lundi',
        startTime: '08:00',
        endTime: '08:55',
        weekType: 'AB',
        subject: pickField(rec, ['matiere', 'matieres', 'discipline', 'subject']),
        teacherName: '',
        roomName: '',
        note: '',
        isExceptional: false,
        exceptionDate: '',
      });
    }
  }

  return rows;
}

export function ImportWorkspace({
  est,
  settings,
  roster,
  schedule,
  canManageRoster,
  canEditEdt,
  target,
  fileName,
  rows,
  history,
  onChangeTarget,
  onChangeRows,
  onLoadFile,
  onCommitImport,
  onClearSession,
  onGoToTarget,
}: {
  est: Establishment;
  settings: EstablishmentSettings;
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  canManageRoster: boolean;
  canEditEdt: boolean;
  target: ImportTargetKind;
  fileName: string;
  rows: ImportDraftRow[];
  history: ImportHistoryEntry[];
  onChangeTarget: (next: ImportTargetKind) => void;
  onChangeRows: (next: ImportDraftRow[]) => void;
  onLoadFile: (file: File, target: ImportTargetKind) => Promise<void>;
  onCommitImport: () => Promise<void>;
  onClearSession: () => void;
  onGoToTarget: (target: ImportTargetKind) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'new' | 'dup' | 'invalid'>('all');
  const [dragOver, setDragOver] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{ imported: number; skipped: number; target: ImportTargetKind } | null>(null);

  const activeDays = useMemo(() => getActiveSchoolDays(settings), [settings]);

  const availableTargets: ImportTargetKind[] = useMemo(() => {
    const out: ImportTargetKind[] = [];
    if (canManageRoster) {
      out.push('student', 'class', 'teacher', 'room', 'subject');
    }
    if (canEditEdt) {
      out.push('edt');
    }
    return out;
  }, [canManageRoster, canEditEdt]);

  const getRowStatus = (r: ImportDraftRow): 'new' | 'dup' | 'invalid' => {
    if (r.target === 'edt') {
      if (!r.subject.trim() || !r.className.trim()) return 'invalid';
      const dup = schedule.some(
        (s) =>
          s.day === r.day &&
          s.startTime === r.startTime &&
          s.className.toLowerCase() === r.className.trim().toLowerCase() &&
          s.subject.toLowerCase() === r.subject.trim().toLowerCase()
      );
      return dup ? 'dup' : 'new';
    }
    const effectiveName =
      r.kind === 'student' || r.kind === 'teacher'
        ? [r.lastName.trim().toUpperCase(), r.firstName.trim()].filter(Boolean).join(' ') || r.name.trim()
        : r.name.trim();
    if (!effectiveName) return 'invalid';
    const dup = roster.some(
      (x) =>
        x.kind === r.kind &&
        x.name.trim().toLowerCase() === effectiveName.toLowerCase() &&
        (r.kind !== 'student' ||
          !r.className.trim() ||
          (x.className || '').trim().toLowerCase() === r.className.trim().toLowerCase())
    );
    return dup ? 'dup' : 'new';
  };

  const enriched = useMemo(
    () => rows.map((row) => ({ row, status: getRowStatus(row) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, roster, schedule]
  );

  const counts = useMemo(() => {
    let validSelected = 0;
    let dup = 0;
    let invalid = 0;
    let fresh = 0;
    for (const { row, status } of enriched) {
      if (status === 'dup') dup++;
      else if (status === 'invalid') invalid++;
      else fresh++;
      if (row.selected && status !== 'invalid') validSelected++;
    }
    return { total: enriched.length, fresh, dup, invalid, validSelected };
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter(({ row, status }) => {
      if (statusFilter !== 'all' && status !== statusFilter) return false;
      if (!q) return true;
      return [
        row.name,
        row.lastName,
        row.firstName,
        row.className,
        row.regime,
        row.detail,
        row.subject,
        row.teacherName,
        row.roomName,
        row.code,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [enriched, search, statusFilter]);

  const updateRow = (uid: string, patch: Partial<ImportDraftRow>) => {
    onChangeRows(rows.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  };

  const removeRow = (uid: string) => {
    onChangeRows(rows.filter((r) => r.uid !== uid));
  };

  const addBlankRow = () => {
    const blank: ImportDraftRow = {
      uid: makeUid(),
      selected: true,
      target,
      kind: target === 'edt' ? 'class' : target,
      name: '',
      lastName: '',
      firstName: '',
      code: '',
      className: '',
      birthDate: '',
      regime: target === 'student' ? 'Demi-pensionnaire' : '',
      capacity: target === 'room' ? '30' : '',
      defaultRoom: '',
      detail: '',
      day: activeDays[0] || 'Lundi',
      startTime: '08:00',
      endTime: '08:55',
      weekType: 'AB',
      subject: '',
      teacherName: '',
      roomName: '',
      note: '',
      isExceptional: false,
      exceptionDate: '',
    };
    onChangeRows([blank, ...rows]);
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    setLoadError(null);
    setLastResult(null);
    try {
      await onLoadFile(file, target);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Impossible de lire ce fichier.');
    }
  };

  const downloadTemplate = () => {
    if (target === 'student') {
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
    if (target === 'teacher') {
      exportCsv(
        'modele-professeurs',
        ['Nom', 'Prénom', 'Date de naissance', 'Matière', 'Salle', 'Infos complémentaires'],
        [
          ['MARTIN', 'Jean-Luc', '1984-03-15', 'Mathématiques', 'Salle 101', 'Professeur principal 6ème A'],
          ['BERNARD', 'Claire', '1989-11-22', 'Français', 'Salle 104', ''],
        ]
      );
      return;
    }
    if (target === 'edt') {
      exportCsv(
        'modele-edt',
        ['Jour', 'Début', 'Fin', 'Fréquence', 'Matière', 'Classe', 'Professeur', 'Salle', 'Note'],
        [['Lundi', '08:00', '08:55', 'AB', 'Mathématiques', '6ème A', 'Jean-Luc Martin', 'Salle 101', '']]
      );
      return;
    }
    const sample =
      target === 'room'
        ? [['Salle 101', 'room', 'S101', '', '30', '', '', 'Bâtiment A']]
        : target === 'subject'
          ? [['Mathématiques', 'subject', 'MAT', '', '', 'Salle 101', '', '']]
          : [['6ème A', 'class', '6A', '', '28', '', '', '']];
    exportCsv(
      `modele-${target}`,
      ['Nom', 'Type', 'Code', 'Classe', 'Capacité', 'Salle par défaut', 'Date naissance', 'Détail'],
      sample
    );
  };

  const exportPreviewCsv = () => {
    if (target === 'student') {
      exportCsv(
        `apercu-import-eleves-${est.slug}`,
        ['Nom', 'Prénom', 'Classe', 'Date de naissance', 'Régime', 'Infos complémentaires'],
        rows.map((r) => [r.lastName, r.firstName, r.className, r.birthDate, r.regime, r.detail])
      );
      return;
    }
    if (target === 'teacher') {
      exportCsv(
        `apercu-import-professeurs-${est.slug}`,
        ['Nom', 'Prénom', 'Date de naissance', 'Matière', 'Salle', 'Infos complémentaires'],
        rows.map((r) => [r.lastName, r.firstName, r.birthDate, r.subject, r.defaultRoom, r.detail])
      );
      return;
    }
    if (target === 'edt') {
      exportCsv(
        `apercu-import-edt-${est.slug}`,
        ['Jour', 'Début', 'Fin', 'Fréquence', 'Matière', 'Classe', 'Professeur', 'Salle', 'Note'],
        rows.map((r) => [r.day, r.startTime, r.endTime, r.weekType, r.subject, r.className, r.teacherName, r.roomName, r.note])
      );
      return;
    }
    exportCsv(
      `apercu-import-${target}-${est.slug}`,
      ['Nom', 'Type', 'Code', 'Classe', 'Capacité', 'Salle par défaut', 'Détail'],
      rows.map((r) => [r.name, r.kind, r.code, r.className, r.capacity, r.defaultRoom, r.detail])
    );
  };

  const runCommit = async () => {
    if (committing || counts.validSelected === 0) return;
    setCommitting(true);
    setLastResult(null);
    const currentTarget = target;
    const toImport = counts.validSelected;
    const skipped = counts.total - counts.validSelected;
    try {
      await onCommitImport();
      setLastResult({ imported: toImport, skipped, target: currentTarget });
    } finally {
      setCommitting(false);
    }
  };

  const inputCls =
    'w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs focus:outline-none focus:border-[var(--accent)]';

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-[var(--accent-text)]" />
              Gestion des importations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Vérifiez, modifiez, filtrez ou excluez les lignes avant de les enregistrer dans {est.name}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={target}
              onChange={(e) => onChangeTarget(e.target.value as ImportTargetKind)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium"
            >
              {availableTargets.map((t) => (
                <option key={t} value={t}>
                  Importer : {IMPORT_TARGET_LABELS[t]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={downloadTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              Modèle CSV
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,.txt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                void handleFileSelected(f);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Choisir un fichier…
            </button>
          </div>
        </div>

        {/* Dropzone when empty */}
        {rows.length === 0 && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragOver
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-slate-300 dark:border-slate-700 hover:border-[var(--accent)]/60'
            }`}
          >
            <Upload className="w-7 h-7 mx-auto text-slate-400 mb-2" />
            <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Glissez un fichier CSV ou JSON ici, ou cliquez pour parcourir
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Type sélectionné : <strong>{IMPORT_TARGET_LABELS[target]}</strong>
              {target === 'student' && ' · Colonnes : Nom, Prénom, Classe, Date de naissance, Régime, Infos complémentaires'}
            </p>
          </div>
        )}

        {loadError && (
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {lastResult && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-xs flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Import terminé : <strong>{lastResult.imported}</strong> fiche{lastResult.imported > 1 ? 's' : ''} enregistrée{lastResult.imported > 1 ? 's' : ''}
                {lastResult.skipped > 0 ? ` (${lastResult.skipped} ignorée${lastResult.skipped > 1 ? 's' : ''})` : ''}.
                {lastResult.target === 'student' || lastResult.target === 'teacher'
                  ? ' Les comptes d’accès ProEDT (p.nom) et les listes déroulantes ont été synchronisés.'
                  : ' Les listes déroulantes ont été synchronisées.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onGoToTarget(lastResult.target)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold cursor-pointer"
            >
              Voir dans {IMPORT_TARGET_LABELS[lastResult.target]}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Active preview & editor */}
        {rows.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                  {fileName || 'Fichier importé'}
                </span>
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    statusFilter === 'all' ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold' : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Toutes ({counts.total})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('new')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    statusFilter === 'new' ? 'bg-emerald-600 text-white border-emerald-600 font-semibold' : 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  Nouvelles ({counts.fresh})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('dup')}
                  className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                    statusFilter === 'dup' ? 'bg-amber-500 text-white border-amber-500 font-semibold' : 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400'
                  }`}
                >
                  Doublons ({counts.dup})
                </button>
                {counts.invalid > 0 && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('invalid')}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                      statusFilter === 'invalid' ? 'bg-red-600 text-white border-red-600 font-semibold' : 'border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
                    }`}
                  >
                    Incomplètes ({counts.invalid})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeRows(rows.map((r) => ({ ...r, selected: getRowStatus(r) === 'new' })))
                  }
                  className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer"
                >
                  Ignorer doublons
                </button>
                <button
                  type="button"
                  onClick={addBlankRow}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Ligne
                </button>
                <button
                  type="button"
                  onClick={exportPreviewCsv}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" /> CSV
                </button>
                <button
                  type="button"
                  onClick={onClearSession}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Vider
                </button>
              </div>
            </div>

            <div className="relative max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher dans l’aperçu…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
              />
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl max-h-[55vh] overflow-y-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-[#0F161E] z-10 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500">
                  <tr>
                    <th className="py-2 px-2.5 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && rows.every((r) => r.selected)}
                        onChange={(e) => {
                          const v = e.target.checked;
                          onChangeRows(rows.map((r) => ({ ...r, selected: v })));
                        }}
                      />
                    </th>
                    <th className="py-2 px-2.5 w-24">Statut</th>
                    {target === 'student' ? (
                      <>
                        <th className="py-2 px-2">Nom *</th>
                        <th className="py-2 px-2">Prénom *</th>
                        <th className="py-2 px-2">Classe</th>
                        <th className="py-2 px-2">Date naissance</th>
                        <th className="py-2 px-2">Régime</th>
                        <th className="py-2 px-2">Infos complémentaires</th>
                      </>
                    ) : target === 'teacher' ? (
                      <>
                        <th className="py-2 px-2">Nom *</th>
                        <th className="py-2 px-2">Prénom *</th>
                        <th className="py-2 px-2">Date naissance</th>
                        <th className="py-2 px-2">Matière</th>
                        <th className="py-2 px-2">Salle</th>
                        <th className="py-2 px-2">Infos complémentaires</th>
                      </>
                    ) : target === 'edt' ? (
                      <>
                        <th className="py-2 px-2">Jour</th>
                        <th className="py-2 px-2">Début</th>
                        <th className="py-2 px-2">Fin</th>
                        <th className="py-2 px-2">Fréq.</th>
                        <th className="py-2 px-2">Matière *</th>
                        <th className="py-2 px-2">Classe *</th>
                        <th className="py-2 px-2">Professeur</th>
                        <th className="py-2 px-2">Salle</th>
                      </>
                    ) : (
                      <>
                        <th className="py-2 px-2">Nom / Libellé *</th>
                        <th className="py-2 px-2">Code</th>
                        <th className="py-2 px-2">Type</th>
                        <th className="py-2 px-2">Classe</th>
                        <th className="py-2 px-2">Salle</th>
                        <th className="py-2 px-2">Capacité</th>
                        <th className="py-2 px-2">Détail</th>
                      </>
                    )}
                    <th className="py-2 px-2 w-10 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map(({ row, status }) => (
                    <tr
                      key={row.uid}
                      className={
                        !row.selected
                          ? 'opacity-50 bg-slate-50/50 dark:bg-slate-900/20'
                          : status === 'invalid'
                            ? 'bg-red-50/40 dark:bg-red-950/15'
                            : status === 'dup'
                              ? 'bg-amber-50/40 dark:bg-amber-950/15'
                              : ''
                      }
                    >
                      <td className="py-1.5 px-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => updateRow(row.uid, { selected: e.target.checked })}
                        />
                      </td>
                      <td className="py-1.5 px-2.5 whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            status === 'invalid'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                              : status === 'dup'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                          }`}
                        >
                          {status === 'invalid' ? 'Incomplet' : status === 'dup' ? 'Doublon' : 'Nouveau'}
                        </span>
                      </td>

                      {target === 'student' ? (
                        <>
                          <td className="py-1.5 px-1.5 min-w-[110px]">
                            <input
                              value={row.lastName}
                              onChange={(e) => updateRow(row.uid, { lastName: e.target.value })}
                              className={`${inputCls} uppercase`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[100px]">
                            <input
                              value={row.firstName}
                              onChange={(e) => updateRow(row.uid, { firstName: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[90px]">
                            <input
                              value={row.className}
                              onChange={(e) => updateRow(row.uid, { className: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[125px]">
                            <input
                              type="date"
                              value={row.birthDate}
                              onChange={(e) => updateRow(row.uid, { birthDate: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[130px]">
                            <select
                              value={STUDENT_REGIMES.includes(row.regime) ? row.regime : row.regime ? 'Autre' : ''}
                              onChange={(e) => updateRow(row.uid, { regime: e.target.value })}
                              className={inputCls}
                            >
                              <option value="">—</option>
                              {STUDENT_REGIMES.map((rg) => (
                                <option key={rg} value={rg}>
                                  {rg}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[150px]">
                            <input
                              value={row.detail}
                              onChange={(e) => updateRow(row.uid, { detail: e.target.value })}
                              placeholder="Allergies, PAI…"
                              className={inputCls}
                            />
                          </td>
                        </>
                      ) : target === 'teacher' ? (
                        <>
                          <td className="py-1.5 px-1.5 min-w-[110px]">
                            <input
                              value={row.lastName}
                              onChange={(e) => updateRow(row.uid, { lastName: e.target.value })}
                              className={`${inputCls} uppercase`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[100px]">
                            <input
                              value={row.firstName}
                              onChange={(e) => updateRow(row.uid, { firstName: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[125px]">
                            <input
                              type="date"
                              value={row.birthDate}
                              onChange={(e) => updateRow(row.uid, { birthDate: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[120px]">
                            <input
                              value={row.subject}
                              onChange={(e) => updateRow(row.uid, { subject: e.target.value })}
                              placeholder="Mathématiques…"
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[100px]">
                            <input
                              value={row.defaultRoom}
                              onChange={(e) => updateRow(row.uid, { defaultRoom: e.target.value })}
                              placeholder="Salle 101"
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[150px]">
                            <input
                              value={row.detail}
                              onChange={(e) => updateRow(row.uid, { detail: e.target.value })}
                              placeholder="Infos complémentaires…"
                              className={inputCls}
                            />
                          </td>
                        </>
                      ) : target === 'edt' ? (
                        <>
                          <td className="py-1.5 px-1.5 min-w-[95px]">
                            <select
                              value={row.day}
                              onChange={(e) => updateRow(row.uid, { day: e.target.value as SchoolDay })}
                              className={inputCls}
                            >
                              {activeDays.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-1.5 px-1.5 w-20">
                            <input
                              type="time"
                              value={row.startTime}
                              onChange={(e) => updateRow(row.uid, { startTime: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 w-20">
                            <input
                              type="time"
                              value={row.endTime}
                              onChange={(e) => updateRow(row.uid, { endTime: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 w-16">
                            <select
                              value={row.weekType}
                              onChange={(e) => updateRow(row.uid, { weekType: e.target.value as WeekType })}
                              className={inputCls}
                            >
                              <option value="AB">AB</option>
                              <option value="A">A</option>
                              <option value="B">B</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[120px]">
                            <input
                              value={row.subject}
                              onChange={(e) => updateRow(row.uid, { subject: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[85px]">
                            <input
                              value={row.className}
                              onChange={(e) => updateRow(row.uid, { className: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[120px]">
                            <input
                              value={row.teacherName}
                              onChange={(e) => updateRow(row.uid, { teacherName: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[85px]">
                            <input
                              value={row.roomName}
                              onChange={(e) => updateRow(row.uid, { roomName: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-1.5 px-1.5 min-w-[150px]">
                            <input
                              value={row.name}
                              onChange={(e) => updateRow(row.uid, { name: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 w-20">
                            <input
                              value={row.code}
                              onChange={(e) => updateRow(row.uid, { code: e.target.value })}
                              className={`${inputCls} font-mono`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 w-28">
                            <select
                              value={row.kind}
                              onChange={(e) => updateRow(row.uid, { kind: e.target.value as RosterKind })}
                              className={inputCls}
                            >
                              <option value="class">Classe</option>
                              <option value="group">Groupe</option>
                              <option value="teacher">Professeur</option>
                              <option value="staff">Personnel</option>
                              <option value="room">Salle</option>
                              <option value="subject">Matière</option>
                              <option value="material">Matériel</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[85px]">
                            <input
                              value={row.className}
                              onChange={(e) => updateRow(row.uid, { className: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[85px]">
                            <input
                              value={row.defaultRoom}
                              onChange={(e) => updateRow(row.uid, { defaultRoom: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 w-20">
                            <input
                              type="number"
                              value={row.capacity}
                              onChange={(e) => updateRow(row.uid, { capacity: e.target.value })}
                              className={`${inputCls} tabular-nums`}
                            />
                          </td>
                          <td className="py-1.5 px-1.5 min-w-[140px]">
                            <input
                              value={row.detail}
                              onChange={(e) => updateRow(row.uid, { detail: e.target.value })}
                              className={inputCls}
                            />
                          </td>
                        </>
                      )}

                      <td className="py-1.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(row.uid)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Retirer cette ligne"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs text-slate-500">
                <strong>{counts.validSelected}</strong> ligne{counts.validSelected > 1 ? 's' : ''} prête{counts.validSelected > 1 ? 's' : ''} à importer sur {counts.total}.
                {target === 'student' || target === 'teacher'
                  ? ' Les identifiants p.nom et mots de passe sécurisés seront générés automatiquement.'
                  : ''}
              </div>
              <button
                type="button"
                disabled={committing || counts.validSelected === 0}
                onClick={runCommit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {committing
                  ? 'Importation en cours…'
                  : `Valider et importer (${counts.validSelected})`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Session import history */}
      {history.length > 0 && (
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
          <div className="text-xs font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <History className="w-3.5 h-3.5" />
            Importations récentes (session)
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {history.map((h) => (
              <div key={h.id} className="py-1.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold">{h.fileName}</span>
                  <span className="text-slate-500 ml-2">{IMPORT_TARGET_LABELS[h.target]}</span>
                </div>
                <div className="text-slate-500">
                  <strong className="text-emerald-700 dark:text-emerald-400">{h.importedCount}</strong> importée{h.importedCount > 1 ? 's' : ''}
                  {h.skippedCount > 0 ? ` · ${h.skippedCount} ignorée${h.skippedCount > 1 ? 's' : ''}` : ''} · {h.at}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
