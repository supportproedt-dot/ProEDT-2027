import React, { useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AcademicPeriod,
  AttendanceRecord,
  AttendanceType,
  CommItem,
  CommKind,
  Establishment,
  Evaluation,
  HomeworkEntry,
  RosterItem,
} from '../../types/proedt';

// ------------------------------------------------------------------
// Notes / Evaluations / Bulletins
// ------------------------------------------------------------------
export function GradesSection({
  evaluations,
  classes,
  canEdit,
  onAddEvaluation,
  onDeleteEvaluation,
}: {
  evaluations: Evaluation[];
  classes: RosterItem[];
  canEdit: boolean;
  onAddEvaluation: (ev: Omit<Evaluation, 'id' | 'estId' | 'ownerId'>) => Promise<void>;
  onDeleteEvaluation: (id: string) => Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('Mathématiques');
  const [className, setClassName] = useState(classes[0]?.name || '6ème A');
  const [period, setPeriod] = useState<AcademicPeriod>('Trimestre 1');
  const [avg, setAvg] = useState(14);
  const [coef, setCoef] = useState(1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onAddEvaluation({
      title: title.trim(),
      subject,
      className,
      period,
      date: new Date().toLocaleDateString('fr-FR'),
      coefficient: coef,
      maxScore: 20,
      average: avg,
      gradesCount: 20,
      scores: [],
    });
    setTitle('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Notes, Évaluations &amp; Bulletins</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Saisie par période, moyennes pondérées et préparation des bulletins
        </p>
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end no-print">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium mb-1">Titre de l’évaluation</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. Contrôle Fractions" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Matière</label>
            <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Classe</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs">
              {(classes.length ? classes.map((c) => c.name) : ['6ème A']).map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium mb-1">Moy. /20</label>
              <input type="number" min={0} max={20} step={0.5} value={avg} onChange={(e) => setAvg(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Coef</label>
              <input type="number" min={0.5} max={10} step={0.5} value={coef} onChange={(e) => setCoef(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs tabular-nums" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Période</label>
            <div className="flex gap-2">
              <select value={period} onChange={(e) => setPeriod(e.target.value as AcademicPeriod)} className="flex-1 min-w-0 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs">
                <option value="Trimestre 1">T1</option>
                <option value="Trimestre 2">T2</option>
                <option value="Trimestre 3">T3</option>
              </select>
              <button type="submit" className="px-3 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {evaluations.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            0 évaluation enregistrée pour le moment. Ajoutez votre première évaluation ci-dessus pour calculer automatiquement les moyennes de classe.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Évaluation</th>
                  <th className="py-2.5 px-4">Classe</th>
                  <th className="py-2.5 px-4">Matière</th>
                  <th className="py-2.5 px-4">Période</th>
                  <th className="py-2.5 px-4 text-right">Coef</th>
                  <th className="py-2.5 px-4 text-right">Moyenne</th>
                  {canEdit && <th className="py-2.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {evaluations.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 px-4 font-medium">{ev.title}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{ev.className}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">{ev.subject}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{ev.period}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{ev.coefficient}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">
                      {(ev.average ?? 0).toFixed(1)}/{ev.maxScore}
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => onDeleteEvaluation(ev.id)} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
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
// Vie scolaire & Appel
// ------------------------------------------------------------------
export function SchoolLifeSection({
  attendance,
  students,
  classes,
  canEdit,
  onAddAttendance,
  onToggleJustified,
  onDeleteAttendance,
}: {
  attendance: AttendanceRecord[];
  students: RosterItem[];
  classes: RosterItem[];
  canEdit: boolean;
  onAddAttendance: (rec: Omit<AttendanceRecord, 'id' | 'estId' | 'ownerId'>) => Promise<void>;
  onToggleJustified: (rec: AttendanceRecord) => Promise<void>;
  onDeleteAttendance: (id: string) => Promise<void>;
}) {
  const [studentName, setStudentName] = useState(students[0]?.name || '');
  const [className, setClassName] = useState(classes[0]?.name || '6ème A');
  const [type, setType] = useState<AttendanceType>('absence');
  const [slot, setSlot] = useState('08:00 - 09:00');
  const [reason, setReason] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) return;
    await onAddAttendance({
      studentName: studentName.trim(),
      className,
      type,
      date: new Date().toLocaleDateString('fr-FR'),
      slot,
      reason: reason.trim(),
      justified: false,
    });
    setReason('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Vie scolaire &amp; Feuille d’appel</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Absences, retards, justificatifs des familles et incidents
        </p>
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end no-print">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium mb-1">Élève</label>
            <input required list="proedt-students" value={studentName} onChange={(e) => setStudentName(e.target.value)} placeholder="Nom Prénom" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
            <datalist id="proedt-students">
              {students.map((s) => <option key={s.id} value={s.name} />)}
            </datalist>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Classe</label>
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs">
              {(classes.length ? classes.map((c) => c.name) : ['6ème A']).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Type</label>
            <select value={type} onChange={(e) => setType(e.target.value as AttendanceType)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs">
              <option value="absence">Absence</option>
              <option value="retard">Retard</option>
              <option value="incident">Incident</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Créneau / Motif</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif (optionnel)" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
          </div>
          <div className="flex gap-2">
            <input value={slot} onChange={(e) => setSlot(e.target.value)} className="flex-1 min-w-0 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono" />
            <button type="submit" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
              <ClipboardCheck className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {attendance.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            0 absence ou retard enregistré aujourd’hui.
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
                  <th className="py-2.5 px-4">Motif</th>
                  <th className="py-2.5 px-4">Statut</th>
                  {canEdit && <th className="py-2.5 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attendance.map((rec) => (
                  <tr key={rec.id}>
                    <td className="py-2.5 px-4 font-medium">{rec.studentName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-500">{rec.className}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold">
                      {rec.type === 'absence' ? 'Absence' : rec.type === 'retard' ? 'Retard' : 'Incident'}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                      {rec.date} · {rec.slot}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-slate-300">{rec.reason || '—'}</td>
                    <td className="py-2.5 px-4 text-xs">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => onToggleJustified(rec)}
                        className={`font-semibold cursor-pointer ${
                          rec.justified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {rec.justified ? 'Justifié' : 'Non justifié'}
                      </button>
                    </td>
                    {canEdit && (
                      <td className="py-2.5 px-4 text-right">
                        <button type="button" onClick={() => onDeleteAttendance(rec.id)} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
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
        <h1 className="font-display text-2xl font-bold tracking-tight">Cahier de texte &amp; Devoirs</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Travail à faire et suivi des séances par classe
        </p>
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 no-print">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre du devoir *" className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
            <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Matière" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
            <select value={className} onChange={(e) => setClassName(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs">
              {(classes.length ? classes.map((c) => c.name) : ['6ème A']).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Consignes détaillées…" className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono" />
            <button type="submit" className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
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
            <div key={hw.id} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-4">
              <button type="button" onClick={() => onToggleDone(hw)} className="mt-0.5 w-5 h-5 rounded border border-slate-300 dark:border-slate-600 flex items-center justify-center shrink-0 cursor-pointer">
                {hw.done && <Check className="w-3.5 h-3.5 text-emerald-600" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="text-xs text-slate-500 font-mono">
                  {hw.className} · {hw.subject} · Pour le {hw.dueDate}
                </div>
                <div className={`text-sm font-semibold mt-0.5 ${hw.done ? 'line-through text-slate-400' : ''}`}>
                  {hw.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{hw.description}</p>
              </div>
              {canEdit && (
                <button type="button" onClick={() => onDeleteHomework(hw.id)} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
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

// ------------------------------------------------------------------
// Communication & Cantine
// ------------------------------------------------------------------
export function CommsSection({
  comms,
  canEdit,
  onAddComm,
  onDeleteComm,
}: {
  comms: CommItem[];
  canEdit: boolean;
  onAddComm: (kind: CommKind, title: string, body: string) => Promise<void>;
  onDeleteComm: (id: string) => Promise<void>;
}) {
  const [kind, setKind] = useState<'news' | 'message' | 'canteen' | 'poll'>('news');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const items = comms.filter((c) => c.kind === kind);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    await onAddComm(kind, title.trim(), body.trim());
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Communication &amp; Cantine</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Actualités de l’établissement, messagerie, sondages et menu de la restauration scolaire
          </p>
        </div>
        <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 gap-1 no-print">
          {[
            { id: 'news', label: 'Actualités' },
            { id: 'message', label: 'Messages' },
            { id: 'canteen', label: 'Menu cantine' },
            { id: 'poll', label: 'Sondages' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setKind(t.id as typeof kind)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                kind === t.id ? 'bg-[var(--accent)] text-white font-semibold' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {canEdit && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3 no-print">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
          <textarea required rows={3} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Contenu…" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs" />
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Publier
          </button>
        </form>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
            Aucun contenu publié dans cette rubrique.
          </div>
        ) : (
          items.map((item) => (
            <article key={item.id} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 font-mono">
                    {item.authorName} · {item.dateLabel || 'Récent'}
                  </div>
                  <h3 className="font-display text-base font-bold mt-0.5">{item.title}</h3>
                </div>
                {canEdit && (
                  <button type="button" onClick={() => onDeleteComm(item.id)} className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">{item.body}</p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Paramètres de l'établissement
// ------------------------------------------------------------------
const ACCENT_PRESETS = ['#152858', '#0F4C5C', '#1D4E3E', '#5B2A4A', '#334155'];

export function SettingsSection({
  est,
  canEdit,
  onSaveSettings,
  onExportJson,
}: {
  est: Establishment;
  canEdit: boolean;
  onSaveSettings: (patch: Partial<Pick<Establishment, 'name' | 'city' | 'postalCode' | 'academicYear' | 'accentColor' | 'isPublic'>>) => Promise<void>;
  onExportJson: () => void;
}) {
  const [name, setName] = useState(est.name);
  const [city, setCity] = useState(est.city);
  const [postalCode, setPostalCode] = useState(est.postalCode || '');
  const [academicYear, setAcademicYear] = useState(est.academicYear);
  const [accentColor, setAccentColor] = useState(est.accentColor || '#152858');
  const [isPublic, setIsPublic] = useState(est.isPublic);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings({ name, city, postalCode, academicYear, accentColor, isPublic });
  };

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Paramètres de l’établissement</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Identité visuelle, visibilité dans l’annuaire public et export de sauvegarde
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium mb-1">Nom de l’établissement</label>
          <input disabled={!canEdit} value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm disabled:opacity-60" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Ville</label>
            <input disabled={!canEdit} value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm disabled:opacity-60" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Code postal</label>
            <input disabled={!canEdit} value={postalCode} onChange={(e) => setPostalCode(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono disabled:opacity-60" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Année scolaire</label>
            <input disabled={!canEdit} value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono disabled:opacity-60" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium mb-2">Couleur principale du portail</label>
          <div className="flex items-center gap-2.5">
            {ACCENT_PRESETS.map((hex) => (
              <button
                key={hex}
                type="button"
                disabled={!canEdit}
                onClick={() => setAccentColor(hex)}
                style={{ backgroundColor: hex }}
                aria-label={`Couleur ${hex}`}
                className={`w-7 h-7 rounded-lg cursor-pointer ${accentColor === hex ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''}`}
              />
            ))}
            <span className="font-mono text-xs text-slate-500 ml-2">{accentColor}</span>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input type="checkbox" disabled={!canEdit} checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          <span>Afficher cet établissement dans l’annuaire public ProEDT</span>
        </label>
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter la base (JSON)
          </button>
          {canEdit && (
            <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
              Enregistrer les paramètres
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
