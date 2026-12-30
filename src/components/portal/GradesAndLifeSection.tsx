import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Cake,
  Check,
  ClipboardCheck,
  Clock,
  Lock,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  AcademicPeriod,
  AttendanceRecord,
  AttendanceType,
  EstablishmentSettings,
  Evaluation,
  GradeStatus,
  HomeworkEntry,
  RollCallStatus,
  RosterItem,
  ScheduleSlot,
  ScoreEntry,
  UserSpaceRole,
} from '../../types/proedt';
import {
  GRADE_STATUS_LABELS,
  canTakeRollCall,
  computeEvaluationStats,
  formatTeacherInitials,
  getSchoolDayFromIsoDate,
  getTodayIso,
  isBirthdayOnDate,
  isSlotCancelledOnDate,
  minutesToTime,
  splitPersonName,
  timeToMinutes,
} from '../../lib/portalUtils';
import { ManagedSelect } from './ManagedSelect';
import { ImportExportBar } from './ImportExportBar';
import {
  exportCsv,
  exportPdfTable,
  parseCsvRecords,
  pickField,
  slugifyFilename,
} from '../../lib/importExport';

export { CommsSection } from './CommsSection';
export { SettingsSection } from './SettingsSection';

// ------------------------------------------------------------------
// Notes / Evaluations / Bulletins
// ------------------------------------------------------------------
export function GradesSection({
  evaluations,
  students,
  classes,
  subjects,
  canEdit,
  onSaveEvaluation,
  onDeleteEvaluation,
}: {
  evaluations: Evaluation[];
  students: RosterItem[];
  classes: RosterItem[];
  subjects: RosterItem[];
  canEdit: boolean;
  onSaveEvaluation: (
    ev: Omit<Evaluation, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
  onDeleteEvaluation: (id: string) => Promise<void>;
}) {
  const classNames = useMemo(
    () => (classes.length ? classes.map((c) => c.name) : ['6ème A']),
    [classes]
  );

  const [selectedClass, setSelectedClass] = useState<string>(classNames[0] || '6ème A');
  const [selectedEvalId, setSelectedEvalId] = useState<string>('');
  const [creatingNew, setCreatingNew] = useState<boolean>(false);

  // Form state for active evaluation
  const [evTitle, setEvTitle] = useState('');
  const [evSubject, setEvSubject] = useState(subjects[0]?.name || 'Mathématiques');
  const [evPeriod, setEvPeriod] = useState<AcademicPeriod>('Trimestre 1');
  const [evDate, setEvDate] = useState(getTodayIso());
  const [evCoef, setEvCoef] = useState<number>(1);
  const [evMax, setEvMax] = useState<number>(20);
  const [evOptional, setEvOptional] = useState<boolean>(false);
  const [evComment, setEvComment] = useState<string>('');
  const [scoreRows, setScoreRows] = useState<ScoreEntry[]>([]);

  const classEvaluations = useMemo(
    () => evaluations.filter((e) => e.className === selectedClass),
    [evaluations, selectedClass]
  );

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => !s.className || s.className === selectedClass)
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [students, selectedClass]
  );

  const buildRowsFromStudents = (existingScores: ScoreEntry[] = []): ScoreEntry[] => {
    const byName = new Map<string, ScoreEntry>();
    existingScores.forEach((sc) => byName.set(sc.studentName.toLowerCase(), sc));
    if (classStudents.length > 0) {
      return classStudents.map((st) => {
        const hit = byName.get(st.name.toLowerCase());
        return (
          hit || {
            studentId: st.id,
            studentName: st.name,
            score: null,
            status: 'note',
            comment: '',
          }
        );
      });
    }
    return existingScores;
  };

  // Auto-select first evaluation when class changes
  useEffect(() => {
    if (creatingNew) return;
    if (classEvaluations.length > 0) {
      const stillExists = classEvaluations.find((e) => e.id === selectedEvalId);
      const chosen = stillExists || classEvaluations[0];
      setSelectedEvalId(chosen.id);
      setEvTitle(chosen.title);
      setEvSubject(chosen.subject);
      setEvPeriod(chosen.period);
      setEvDate(chosen.date);
      setEvCoef(chosen.coefficient);
      setEvMax(chosen.maxScore);
      setEvOptional(Boolean(chosen.isOptional));
      setEvComment(chosen.comment || '');
      setScoreRows(buildRowsFromStudents(chosen.scores || []));
    } else {
      setSelectedEvalId('');
      setScoreRows(buildRowsFromStudents([]));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, evaluations.length, selectedEvalId, creatingNew]);

  const startNewEval = () => {
    setCreatingNew(true);
    setSelectedEvalId('');
    setEvTitle('');
    setEvSubject(subjects[0]?.name || 'Mathématiques');
    setEvPeriod('Trimestre 1');
    setEvDate(getTodayIso());
    setEvCoef(1);
    setEvMax(20);
    setEvOptional(false);
    setEvComment('');
    setScoreRows(buildRowsFromStudents([]));
  };

  const updateRow = (idx: number, patch: Partial<ScoreEntry>) => {
    setScoreRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const stats = useMemo(() => computeEvaluationStats(scoreRows, evMax), [scoreRows, evMax]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evTitle.trim()) return;
    const isUpdate = !creatingNew && Boolean(selectedEvalId);
    await onSaveEvaluation(
      {
        id: isUpdate ? selectedEvalId : undefined,
        title: evTitle.trim(),
        subject: evSubject.trim() || 'Général',
        className: selectedClass,
        period: evPeriod,
        date: evDate,
        coefficient: Number(evCoef) || 1,
        maxScore: Number(evMax) || 20,
        isOptional: evOptional,
        comment: evComment.trim(),
        average: stats.average,
        gradesCount: stats.gradedCount,
        scores: scoreRows,
      },
      isUpdate
    );
    setCreatingNew(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Notes, Évaluations &amp; Bulletins
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Sélectionnez une classe et une évaluation pour saisir notes, coefficients, facultatif,
            statuts spéciaux (ABS / DISP / N.not) et commentaires
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setCreatingNew(false);
              setSelectedEvalId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-semibold"
          >
            {classNames.map((n) => (
              <option key={n} value={n}>
                Classe {n}
              </option>
            ))}
          </select>

          <select
            value={creatingNew ? '__new__' : selectedEvalId}
            onChange={(e) => {
              if (e.target.value === '__new__') {
                startNewEval();
              } else {
                setCreatingNew(false);
                setSelectedEvalId(e.target.value);
              }
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs min-w-[180px]"
          >
            {classEvaluations.length === 0 && (
              <option value="">Aucune évaluation</option>
            )}
            {classEvaluations.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title} ({ev.subject})
              </option>
            ))}
            {canEdit && <option value="__new__">+ Nouvelle évaluation…</option>}
          </select>

          {(creatingNew || selectedEvalId) && (
            <ImportExportBar
              compact
              canImport={canEdit}
              importAccept=".csv"
              onExportCsv={() =>
                exportCsv(
                  `notes-${slugifyFilename(selectedClass)}-${slugifyFilename(evTitle || 'evaluation')}`,
                  ['Élève', 'Classe', 'Matière', 'Évaluation', 'Note', 'Sur', 'Coef', 'Statut', 'Commentaire'],
                  scoreRows.map((r) => [
                    r.studentName,
                    selectedClass,
                    evSubject,
                    evTitle || 'Évaluation',
                    r.score ?? '',
                    evMax,
                    evCoef,
                    GRADE_STATUS_LABELS[r.status || 'note'],
                    r.comment || '',
                  ])
                )
              }
              onExportPdf={() =>
                exportPdfTable({
                  title: `${evTitle || 'Évaluation'} — Classe ${selectedClass}`,
                  subtitle: `${evSubject} · ${evPeriod} · Coef ${evCoef} · Sur ${evMax} · Moyenne : ${stats.average.toFixed(2)}/${evMax}`,
                  headers: ['Élève', 'Note', 'Statut', 'Commentaire'],
                  rows: scoreRows.map((r) => [
                    r.studentName,
                    r.score !== null && r.score !== undefined ? `${r.score}/${evMax}` : '—',
                    GRADE_STATUS_LABELS[r.status || 'note'],
                    r.comment || '',
                  ]),
                })
              }
              onDownloadTemplate={() =>
                exportCsv(
                  `modele-notes-${slugifyFilename(selectedClass)}`,
                  ['Élève', 'Note', 'Statut', 'Commentaire'],
                  scoreRows.length > 0
                    ? scoreRows.map((r) => [r.studentName, '', 'note', ''])
                    : [['DUPONT Léa', '15.5', 'note', 'Très bien']]
                )
              }
              onImportFile={async (text) => {
                const { records } = parseCsvRecords(text);
                if (records.length === 0) throw new Error('Aucune ligne trouvée.');
                const nextRows = [...scoreRows];
                let matched = 0;
                for (const rec of records) {
                  const name = pickField(rec, ['eleve', 'nom', 'student', 'studentname']);
                  if (!name) continue;
                  const idx = nextRows.findIndex(
                    (row) => row.studentName.toLowerCase() === name.toLowerCase()
                  );
                  if (idx === -1) continue;
                  const rawScore = pickField(rec, ['note', 'score']).replace(',', '.');
                  const rawStatus = pickField(rec, ['statut', 'status']).toLowerCase();
                  let status: GradeStatus = 'note';
                  if (rawStatus.startsWith('abs')) status = 'ABS';
                  else if (rawStatus.startsWith('disp')) status = 'DISP';
                  else if (rawStatus.includes('rend')) status = 'N.rend';
                  else if (rawStatus.startsWith('n.') || rawStatus.startsWith('nn') || rawStatus.includes('non')) status = 'N.not';
                  else if (rawStatus.startsWith('ex')) status = 'EX';
                  const parsedScore = rawScore !== '' && !Number.isNaN(Number(rawScore)) ? Number(rawScore) : null;
                  nextRows[idx] = {
                    ...nextRows[idx],
                    status,
                    score: status === 'note' ? parsedScore : null,
                    comment: pickField(rec, ['commentaire', 'comment', 'appreciation']) || nextRows[idx].comment || '',
                  };
                  matched++;
                }
                setScoreRows(nextRows);
                return `${matched} note${matched > 1 ? 's' : ''} importée${matched > 1 ? 's' : ''} (pensez à enregistrer).`;
              }}
            />
          )}

          {canEdit && (
            <button
              type="button"
              onClick={startNewEval}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle évaluation
            </button>
          )}
        </div>
      </div>

      {/* Live Stats Bar */}
      {(creatingNew || selectedEvalId) && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">Moyenne classe</div>
            <div className="font-display text-xl font-bold tabular-nums">
              {stats.average.toFixed(2)}/{evMax}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">Note min</div>
            <div className="font-display text-xl font-bold tabular-nums">
              {stats.gradedCount ? stats.min.toFixed(1) : '—'}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">Note max</div>
            <div className="font-display text-xl font-bold tabular-nums">
              {stats.gradedCount ? stats.max.toFixed(1) : '—'}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">Élèves notés</div>
            <div className="font-display text-xl font-bold tabular-nums">
              {stats.gradedCount} / {scoreRows.length}
            </div>
          </div>
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[11px] text-slate-500">ABS / DISP / N.not</div>
            <div className="font-display text-xl font-bold tabular-nums">
              {stats.specialCount}
            </div>
          </div>
        </div>
      )}

      {/* Active Evaluation Editor & Student Table */}
      {(creatingNew || selectedEvalId) ? (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
        >
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-medium mb-1">Titre de l’évaluation *</label>
                <input
                  required
                  disabled={!canEdit}
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Ex. Contrôle Fractions"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Matière</label>
                <ManagedSelect
                  listKey="subjects"
                  disabled={!canEdit}
                  value={evSubject}
                  onChange={(val) => setEvSubject(val)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Période</label>
                <ManagedSelect
                  listKey="periods"
                  disabled={!canEdit}
                  value={evPeriod}
                  onChange={(val) => setEvPeriod(val as AcademicPeriod)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium mb-1">Coef</label>
                  <input
                    disabled={!canEdit}
                    type="number"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={evCoef}
                    onChange={(e) => setEvCoef(Number(e.target.value))}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs tabular-nums disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium mb-1">Sur</label>
                  <input
                    disabled={!canEdit}
                    type="number"
                    min={1}
                    max={100}
                    value={evMax}
                    onChange={(e) => setEvMax(Number(e.target.value))}
                    className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs tabular-nums disabled:opacity-60"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Date</label>
                <input
                  disabled={!canEdit}
                  type="date"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono disabled:opacity-60"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={evOptional}
                  onChange={(e) => setEvOptional(e.target.checked)}
                />
                <span>Évaluation facultative (Fac.)</span>
              </label>
              <input
                disabled={!canEdit}
                value={evComment}
                onChange={(e) => setEvComment(e.target.value)}
                placeholder="Commentaire global de l’évaluation (visible sur la fiche / bulletin)…"
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            {scoreRows.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Aucun élève trouvé dans la classe {selectedClass}. Ajoutez vos élèves dans
                Ressources → Élèves pour remplir le tableau de notes.
              </div>
            ) : (
              <table className="w-full text-sm text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 text-xs font-semibold text-slate-500">
                    <th className="py-2.5 px-4">Nom</th>
                    <th className="py-2.5 px-4">Prénom</th>
                    <th className="py-2.5 px-4 w-28">Note /{evMax}</th>
                    <th className="py-2.5 px-4 w-32">Statut / Fac.</th>
                    <th className="py-2.5 px-4">Commentaire élève</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {scoreRows.map((row, idx) => {
                    const { lastName, firstName } = splitPersonName(row.studentName);
                    const status = row.status || 'note';
                    const disabledNote = status !== 'note';
                    return (
                      <tr key={row.studentId || `${row.studentName}-${idx}`}>
                        <td className="py-2 px-4 font-semibold uppercase text-xs text-slate-900 dark:text-slate-100">
                          {lastName}
                        </td>
                        <td className="py-2 px-4 text-xs text-slate-700 dark:text-slate-300">
                          {firstName}
                        </td>
                        <td className="py-2 px-4">
                          <input
                            type="number"
                            disabled={!canEdit || disabledNote}
                            min={0}
                            max={evMax}
                            step={0.25}
                            value={disabledNote || row.score === null ? '' : row.score}
                            onChange={(e) =>
                              updateRow(idx, {
                                score: e.target.value === '' ? null : Number(e.target.value),
                              })
                            }
                            placeholder={disabledNote ? status : '—'}
                            className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono tabular-nums disabled:opacity-50"
                          />
                        </td>
                        <td className="py-2 px-4">
                          <select
                            disabled={!canEdit}
                            value={status}
                            onChange={(e) => {
                              const next = e.target.value as GradeStatus;
                              updateRow(idx, {
                                status: next,
                                score: next === 'note' ? row.score : null,
                              });
                            }}
                            className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium disabled:opacity-60"
                          >
                            {(Object.keys(GRADE_STATUS_LABELS) as GradeStatus[]).map((k) => (
                              <option key={k} value={k}>
                                {GRADE_STATUS_LABELS[k]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-4">
                          <input
                            disabled={!canEdit}
                            value={row.comment || ''}
                            onChange={(e) => updateRow(idx, { comment: e.target.value })}
                            placeholder="Appréciation individuelle…"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {canEdit && (
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 no-print">
              {!creatingNew && selectedEvalId ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteEvaluation(selectedEvalId);
                    setSelectedEvalId('');
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Supprimer cette évaluation
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {creatingNew ? 'Créer et enregistrer les notes' : 'Enregistrer les modifications'}
              </button>
            </div>
          )}
        </form>
      ) : (
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-500">
            0 évaluation enregistrée pour la classe <strong>{selectedClass}</strong>.
          </p>
          {canEdit && (
            <button
              type="button"
              onClick={startNewEval}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Créer une évaluation
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Vie scolaire & Feuille d'appel complète
// ------------------------------------------------------------------
const CALL_FLAGS = [
  { id: 'travail_non_fait', label: 'Travail non fait' },
  { id: 'oubli_materiel', label: 'Oubli matériel' },
  { id: 'tenue', label: 'Tenue' },
  { id: 'comportement', label: 'Comportement' },
];

interface DraftCallRow {
  studentId: string;
  studentName: string;
  birthDate?: string;
  status: RollCallStatus;
  minutesLate: number;
  flags: string[];
  observation: string;
}

export function SchoolLifeSection({
  attendance,
  students,
  teachers,
  schedule,
  settings,
  activeRole,
  currentTeacherName,
  canEdit,
  onBatchSaveAttendance,
  onToggleJustified,
  onDeleteAttendance,
}: {
  attendance: AttendanceRecord[];
  students: RosterItem[];
  teachers: RosterItem[];
  schedule: ScheduleSlot[];
  settings: EstablishmentSettings;
  activeRole: UserSpaceRole;
  currentTeacherName: string;
  canEdit: boolean;
  onBatchSaveAttendance: (
    records: Array<Omit<AttendanceRecord, 'id' | 'estId' | 'ownerId'>>
  ) => Promise<void>;
  onToggleJustified: (rec: AttendanceRecord) => Promise<void>;
  onDeleteAttendance: (id: string) => Promise<void>;
}) {
  const [dateIso, setDateIso] = useState<string>(getTodayIso());
  const isProfLocked = activeRole === 'prof' && Boolean(currentTeacherName);
  const [selectedTeacher, setSelectedTeacher] = useState<string>(
    currentTeacherName || teachers[0]?.name || ''
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [draftRows, setDraftRows] = useState<DraftCallRow[]>([]);
  const [savingCall, setSavingCall] = useState(false);

  const effectiveTeacher = isProfLocked
    ? currentTeacherName
    : selectedTeacher || teachers[0]?.name || '';

  const dayName = getSchoolDayFromIsoDate(dateIso);

  const teacherDaySlots = useMemo(() => {
    if (!dayName) return [];
    return schedule
      .filter((s) => {
        if (s.day !== dayName) return false;
        if (
          effectiveTeacher &&
          s.teacherName.toLowerCase() !== effectiveTeacher.toLowerCase()
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
  }, [schedule, dayName, effectiveTeacher]);

  const activeSlot = useMemo(
    () => teacherDaySlots.find((s) => s.id === selectedSlotId) || teacherDaySlots[0] || null,
    [teacherDaySlots, selectedSlotId]
  );

  // Build roll call rows when active slot changes (0 click = present)
  useEffect(() => {
    if (!activeSlot) {
      setDraftRows([]);
      return;
    }
    const classStudents = students
      .filter((st) => !st.className || st.className === activeSlot.className)
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    setDraftRows(
      classStudents.map((st) => ({
        studentId: st.id,
        studentName: st.name,
        birthDate: st.birthDate,
        status: 'present',
        minutesLate: 10,
        flags: [],
        observation: '',
      }))
    );
  }, [activeSlot, students]);

  // Rule: CANNOT take roll call BEFORE course starts; CAN take it infinitely AFTER!
  const callCheck = activeSlot
    ? canTakeRollCall(dateIso, activeSlot.startTime, settings.allowCallAfterOnly)
    : { allowed: false, reason: 'Sélectionnez un cours.' };
  const isSlotCancelled = activeSlot ? isSlotCancelledOnDate(activeSlot, dateIso) : false;

  const updateDraft = (idx: number, patch: Partial<DraftCallRow>) => {
    setDraftRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const toggleFlag = (idx: number, flagId: string) => {
    setDraftRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const has = r.flags.includes(flagId);
        return { ...r, flags: has ? r.flags.filter((f) => f !== flagId) : [...r.flags, flagId] };
      })
    );
  };

  const handleSaveRollCall = async () => {
    if (!activeSlot || !callCheck.allowed || isSlotCancelled) return;
    const toRecord = draftRows.filter(
      (r) => r.status !== 'present' || r.flags.length > 0 || r.observation.trim().length > 0
    );
    if (toRecord.length === 0) {
      // Nothing absent/late/flagged — notify gently via zero-error return
      return;
    }
    setSavingCall(true);
    try {
      const frDate = new Date(`${dateIso}T12:00:00`).toLocaleDateString('fr-FR');
      const slotLabel = `${activeSlot.startTime}-${activeSlot.endTime}`;
      const records: Array<Omit<AttendanceRecord, 'id' | 'estId' | 'ownerId'>> = toRecord.map(
        (r) => {
          const attType: AttendanceType =
            r.status === 'absence'
              ? 'absence'
              : r.status === 'retard'
                ? 'retard'
                : 'incident';
          const arrivalTime =
            r.status === 'retard'
              ? minutesToTime(timeToMinutes(activeSlot.startTime) + (r.minutesLate || 0))
              : '';
          const reasonParts: string[] = [];
          if (r.status === 'retard') {
            reasonParts.push(`Retard ${r.minutesLate || 0} min (arrivé à ${arrivalTime})`);
          } else if (r.status === 'retenue') {
            reasonParts.push('Retenue');
          } else if (r.status === 'exclusion') {
            reasonParts.push('Exclusion de cours');
          }
          if (r.flags.length > 0) {
            const labels = r.flags
              .map((f) => CALL_FLAGS.find((x) => x.id === f)?.label || f)
              .join(', ');
            reasonParts.push(labels);
          }
          if (r.observation.trim()) reasonParts.push(r.observation.trim());
          return {
            studentName: r.studentName,
            className: activeSlot.className,
            type: attType,
            status: r.status,
            date: frDate,
            sessionDateIso: dateIso,
            slot: slotLabel,
            reason: reasonParts.join(' · '),
            observation: r.observation.trim(),
            minutesLate: r.status === 'retard' ? Number(r.minutesLate) || 0 : 0,
            flags: r.flags,
            teacherName: activeSlot.teacherName,
            subject: activeSlot.subject,
            justified: false,
          };
        }
      );
      await onBatchSaveAttendance(records);
      setDraftRows((prev) =>
        prev.map((r) => ({ ...r, status: 'present', flags: [], observation: '', minutesLate: 10 }))
      );
    } finally {
      setSavingCall(false);
    }
  };

  const totalLateMinutes = useMemo(
    () => attendance.reduce((sum, a) => sum + (a.minutesLate || 0), 0),
    [attendance]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Vie scolaire &amp; Feuille d’appel
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            0 clic = présent · Appel interdit avant le début du cours, possible à tout moment après
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <input
            type="date"
            value={dateIso}
            onChange={(e) => setDateIso(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
          />
          {!isProfLocked ? (
            <select
              value={effectiveTeacher}
              onChange={(e) => {
                setSelectedTeacher(e.target.value);
                setSelectedSlotId('');
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium min-w-[180px]"
            >
              <option value="">Tous les professeurs</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          ) : (
            <span className="px-3 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)] text-xs font-semibold">
              {currentTeacherName}
            </span>
          )}
        </div>
      </div>

      {/* Visual Day EDT for Selected Teacher */}
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-200">
            Cours du {dayName || 'week-end'} ({dateIso})
          </span>
          <span className="text-slate-500 font-mono">
            {teacherDaySlots.length} créneau{teacherDaySlots.length > 1 ? 'x' : ''}
          </span>
        </div>

        {!dayName ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            Aucun cours le week-end. Sélectionnez une date du lundi au vendredi.
          </div>
        ) : teacherDaySlots.length === 0 ? (
          <div className="text-xs text-slate-500 py-4 text-center">
            Aucun cours trouvé pour {effectiveTeacher || 'cette sélection'} le {dayName}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {teacherDaySlots.map((slot) => {
              const active = activeSlot?.id === slot.id;
              const cancelled = isSlotCancelledOnDate(slot, dateIso);
              const check = canTakeRollCall(dateIso, slot.startTime, settings.allowCallAfterOnly);
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => setSelectedSlotId(slot.id)}
                  className={`text-left rounded-lg border p-3 transition-all cursor-pointer ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]'
                      : cancelled
                        ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/20'
                        : 'border-slate-200 dark:border-slate-700 hover:border-[var(--accent)]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>
                      {slot.startTime}–{slot.endTime}
                    </span>
                    {cancelled ? (
                      <span className="text-red-600 font-bold">Annulé</span>
                    ) : !check.allowed ? (
                      <Lock className="w-3 h-3 text-slate-400" />
                    ) : (
                      <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600" />
                    )}
                  </div>
                  <div className={`text-xs font-bold mt-1 ${cancelled ? 'line-through' : ''}`}>
                    {slot.subject}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    {slot.className} · {slot.roomName} · {formatTeacherInitials(slot.teacherName)}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Roll Call Table */}
      {activeSlot && (
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-sm font-bold">
                Feuille d’appel — {activeSlot.subject} ({activeSlot.className})
              </div>
              <div className="text-xs text-slate-500 font-mono">
                {dateIso} · {activeSlot.startTime}–{activeSlot.endTime} · {activeSlot.roomName}
              </div>
            </div>
            {canEdit && callCheck.allowed && !isSlotCancelled && (
              <button
                type="button"
                disabled={savingCall}
                onClick={handleSaveRollCall}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Enregistrer l’appel
              </button>
            )}
          </div>

          {isSlotCancelled ? (
            <div className="p-6 text-xs text-red-700 dark:text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Ce cours est annulé exceptionnellement le {dateIso}. Appel désactivé.</span>
            </div>
          ) : !callCheck.allowed ? (
            <div className="p-6 text-xs text-amber-800 dark:text-amber-200 bg-amber-50/50 dark:bg-amber-950/20 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                {callCheck.reason} L’appel sera automatiquement débloqué dès le début du cours et
                restera modifiable sans limite de temps ensuite.
              </span>
            </div>
          ) : draftRows.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Aucun élève enregistré pour la classe {activeSlot.className}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 font-semibold text-slate-500">
                    <th className="py-2.5 px-3">Nom / Prénom</th>
                    <th className="py-2.5 px-3">Statut (0 clic = Présent)</th>
                    <th className="py-2.5 px-3">Retard (min &amp; heure)</th>
                    <th className="py-2.5 px-3">Suivi / Oublis</th>
                    <th className="py-2.5 px-3">Observation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {draftRows.map((row, idx) => {
                    const { lastName, firstName } = splitPersonName(row.studentName);
                    const bday = isBirthdayOnDate(row.birthDate, dateIso);
                    const arrivalTime =
                      row.status === 'retard'
                        ? minutesToTime(
                            timeToMinutes(activeSlot.startTime) + (row.minutesLate || 0)
                          )
                        : '';
                    return (
                      <tr
                        key={row.studentId}
                        className={
                          row.status === 'absence'
                            ? 'bg-red-50/40 dark:bg-red-950/15'
                            : row.status === 'retard'
                              ? 'bg-amber-50/40 dark:bg-amber-950/15'
                              : row.status === 'retenue' || row.status === 'exclusion'
                                ? 'bg-purple-50/40 dark:bg-purple-950/15'
                                : ''
                        }
                      >
                        <td className="py-2 px-3 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold uppercase">{lastName}</span>
                            <span>{firstName}</span>
                            {bday && (
                              <span
                                title="Anniversaire aujourd’hui !"
                                className="inline-flex items-center text-pink-500"
                              >
                                <Cake className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-1">
                            {(
                              [
                                { id: 'absence', label: 'Abs.', cls: 'bg-red-600 text-white border-red-600' },
                                { id: 'retard', label: 'Retard', cls: 'bg-amber-500 text-white border-amber-500' },
                                { id: 'retenue', label: 'Retenue', cls: 'bg-indigo-600 text-white border-indigo-600' },
                                { id: 'exclusion', label: 'Excl.', cls: 'bg-rose-800 text-white border-rose-800' },
                              ] as const
                            ).map((btn) => {
                              const active = row.status === btn.id;
                              return (
                                <button
                                  key={btn.id}
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() =>
                                    updateDraft(idx, {
                                      status: active ? 'present' : btn.id,
                                    })
                                  }
                                  className={`px-2 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                                    active
                                      ? btn.cls
                                      : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  {btn.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-2 px-3">
                          {row.status === 'retard' ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={120}
                                value={row.minutesLate}
                                onChange={(e) =>
                                  updateDraft(idx, { minutesLate: Number(e.target.value) || 0 })
                                }
                                className="w-16 px-2 py-1 rounded border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#0F161E] font-mono tabular-nums"
                              />
                              <span className="font-mono text-[11px] text-amber-800 dark:text-amber-200 inline-flex items-center gap-0.5">
                                <Clock className="w-3 h-3" />
                                {arrivalTime}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="py-2 px-3">
                          <div className="flex flex-wrap gap-x-2.5 gap-y-1">
                            {CALL_FLAGS.map((fl) => (
                              <label
                                key={fl.id}
                                className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <input
                                  type="checkbox"
                                  disabled={!canEdit}
                                  checked={row.flags.includes(fl.id)}
                                  onChange={() => toggleFlag(idx, fl.id)}
                                />
                                <span className="text-[11px]">{fl.label}</span>
                              </label>
                            ))}
                          </div>
                        </td>
                        <td className="py-2 px-3 min-w-[200px]">
                          <ManagedSelect
                            listKey="observations"
                            disabled={!canEdit}
                            value={row.observation}
                            onChange={(val) => updateDraft(idx, { observation: val })}
                            emptyLabel="— Aucune —"
                            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs disabled:opacity-60"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* History & Summary */}
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-bold">Historique des signalements ({attendance.length})</span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-slate-500">
              Cumul retards : <strong>{totalLateMinutes} min</strong>
            </span>
            <ImportExportBar
              compact
              onExportCsv={() =>
                exportCsv(
                  'vie-scolaire-signalements',
                  ['Élève', 'Classe', 'Type', 'Date', 'Créneau', 'Minutes retard', 'Détail / Observation', 'Justifié'],
                  attendance.map((rec) => [
                    rec.studentName,
                    rec.className,
                    rec.type,
                    rec.date,
                    rec.slot,
                    rec.minutesLate ?? '',
                    rec.reason || rec.observation || '',
                    rec.justified ? 'Oui' : 'Non',
                  ])
                )
              }
              onExportPdf={() =>
                exportPdfTable({
                  title: 'Vie scolaire — Historique des signalements',
                  subtitle: `Total : ${attendance.length} · Cumul retards : ${totalLateMinutes} min`,
                  orientation: 'landscape',
                  headers: ['Élève', 'Classe', 'Type', 'Date', 'Créneau', 'Détail / Observation', 'Justifié'],
                  rows: attendance.map((rec) => [
                    rec.studentName,
                    rec.className,
                    rec.type,
                    rec.date,
                    rec.slot,
                    rec.reason || rec.observation || '',
                    rec.justified ? 'Oui' : 'Non',
                  ]),
                })
              }
            />
          </div>
        </div>
        {attendance.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            0 absence, retard ou incident enregistré.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Élève</th>
                  <th className="py-2.5 px-4">Classe</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4">Date · Créneau</th>
                  <th className="py-2.5 px-4">Détail / Observation</th>
                  <th className="py-2.5 px-4">Statut</th>
                  {canEdit && <th className="py-2.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendance.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 px-4 font-medium">{rec.studentName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{rec.className}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold capitalize">
                      {rec.status || rec.type}
                      {rec.minutesLate ? ` (${rec.minutesLate} min)` : ''}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                      {rec.date} · {rec.slot}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">
                      {rec.reason || rec.observation || '—'}
                    </td>
                    <td className="py-2.5 px-4 text-xs">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => onToggleJustified(rec)}
                        className={`font-semibold cursor-pointer ${
                          rec.justified
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {rec.justified ? 'Justifié' : 'Non justifié'}
                      </button>
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteAttendance(rec.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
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
  );
}

// ------------------------------------------------------------------
// Cahier de texte
// ------------------------------------------------------------------
export function HomeworkSection({
  homework,
  classes,
  canEdit,
  onAddHomework,
  onToggleDone,
  onDeleteHomework,
}: {
  homework: HomeworkEntry[];
  classes: RosterItem[];
  canEdit: boolean;
  onAddHomework: (hw: Omit<HomeworkEntry, 'id' | 'estId' | 'ownerId'>) => Promise<void>;
  onToggleDone: (hw: HomeworkEntry) => Promise<void>;
  onDeleteHomework: (id: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Mathématiques');
  const [className, setClassName] = useState(classes[0]?.name || '6ème A');
  const [dueDate, setDueDate] = useState('2027-01-04');
  const [description, setDescription] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddHomework({
      className,
      subject,
      title: title.trim(),
      description: description.trim() || 'Consigne précisée en classe.',
      dueDate,
      teacherName: 'Équipe pédagogique',
      done: false,
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Cahier de texte &amp; Devoirs
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Travail à faire et suivi des séances par classe
        </p>
      </div>

      {canEdit && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 no-print"
        >
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titre du devoir *"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            />
            <ManagedSelect
              listKey="subjects"
              value={subject}
              onChange={(val) => setSubject(val)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            />
            <ManagedSelect
              listKey="classes"
              value={className}
              onChange={(val) => setClassName(val)}
              extraOptions={classes.length ? [] : ['6ème A']}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Consignes détaillées…"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
            />
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Publier
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {homework.length === 0 ? (
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
            Aucun devoir saisi pour le moment.
          </div>
        ) : (
          homework.map((hw) => (
            <div
              key={hw.id}
              className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-4"
            >
              <button
                type="button"
                onClick={() => onToggleDone(hw)}
                className="mt-0.5 w-5 h-5 rounded border border-slate-300 dark:border-slate-600 flex items-center justify-center shrink-0 cursor-pointer"
              >
                {hw.done && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-slate-500 font-mono">
                  {hw.className} · {hw.subject} · Pour le {hw.dueDate}
                </div>
                <div
                  className={`text-sm font-semibold mt-0.5 ${
                    hw.done ? 'line-through text-slate-400' : ''
                  }`}
                >
                  {hw.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{hw.description}</p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onDeleteHomework(hw.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
