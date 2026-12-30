import React, { useState } from 'react';
import { CalendarDays, Plus, Search, Trash2, X } from 'lucide-react';
import type {
  CommItem,
  RosterItem,
  RosterKind,
  ScheduleSlot,
  SchoolDay,
  SlotStatus,
} from '../../types/proedt';

const DAYS: SchoolDay[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];

const STATUS_LABELS: Record<SlotStatus, string> = {
  normal: 'Maintenu',
  cancelled: 'Annulé',
  replaced: 'Remplacé',
  room_changed: 'Salle modifiée',
};

export function ResourcesSection({
  roster,
  schedule,
  reservations,
  canEdit,
  onAddRoster,
  onDeleteRoster,
  onSaveSlot,
  onDeleteSlot,
  onAddReservation,
}: {
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  reservations: CommItem[];
  canEdit: boolean;
  onAddRoster: (item: Omit<RosterItem, 'id' | 'estId' | 'ownerId'>) => Promise<void>;
  onDeleteRoster: (id: string) => Promise<void>;
  onSaveSlot: (slot: Omit<ScheduleSlot, 'id' | 'estId' | 'ownerId'> & { id?: string }, isUpdate: boolean) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
  onAddReservation: (title: string, body: string, dateLabel: string) => Promise<void>;
}) {
  const [subTab, setSubTab] = useState<
    'edt' | 'classes' | 'eleves' | 'equipes' | 'salles' | 'matieres'
  >('edt');
  const [filterClass, setFilterClass] = useState('Toutes');
  const [search, setSearch] = useState('');

  // Slot modal
  const [slotModal, setSlotModal] = useState<Partial<ScheduleSlot> | null>(null);
  const [slotIsEdit, setSlotIsEdit] = useState(false);

  // Roster modal
  const [addKind, setAddKind] = useState<RosterKind | null>(null);
  const [rName, setRName] = useState('');
  const [rCode, setRCode] = useState('');
  const [rClass, setRClass] = useState('6ème A');
  const [rDetail, setRDetail] = useState('');
  const [rCap, setRCap] = useState(25);

  const classes = roster.filter((r) => r.kind === 'class');
  const classNames = ['Toutes', ...classes.map((c) => c.name)];

  const filteredSlots = schedule.filter(
    (s) => filterClass === 'Toutes' || s.className === filterClass
  );

  const handleOpenAddRoster = (kind: RosterKind) => {
    setAddKind(kind);
    setRName('');
    setRCode('');
    setRClass(classes[0]?.name || '6ème A');
    setRDetail('');
    setRCap(25);
  };

  const submitRoster = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addKind || !rName.trim()) return;
    await onAddRoster({
      kind: addKind,
      name: rName.trim(),
      code: rCode.trim(),
      className: addKind === 'student' || addKind === 'group' ? rClass : '',
      detail: rDetail.trim(),
      capacity: rCap,
      average: 0,
    });
    setAddKind(null);
  };

  const submitSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotModal || !slotModal.subject || !slotModal.className) return;
    await onSaveSlot(
      {
        id: slotModal.id,
        day: (slotModal.day as SchoolDay) || 'Lundi',
        startTime: slotModal.startTime || '08:00',
        endTime: slotModal.endTime || '09:00',
        subject: slotModal.subject,
        className: slotModal.className,
        teacherName: slotModal.teacherName || 'À définir',
        roomName: slotModal.roomName || 'Salle 101',
        status: (slotModal.status as SlotStatus) || 'normal',
        note: slotModal.note || '',
        replacementTeacher: slotModal.replacementTeacher || '',
        replacementRoom: slotModal.replacementRoom || '',
      },
      slotIsEdit
    );
    setSlotModal(null);
  };

  const renderTable = (items: RosterItem[], emptyText: string, showClass = false) => {
    const q = search.trim().toLowerCase();
    const list = items.filter(
      (i) =>
        !q ||
        i.name.toLowerCase().includes(q) ||
        (i.detail || '').toLowerCase().includes(q) ||
        (i.className || '').toLowerCase().includes(q)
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
              {showClass && <th className="py-2.5 px-4">Classe</th>}
              <th className="py-2.5 px-4">Détails</th>
              <th className="py-2.5 px-4 text-right">Capacité</th>
              {canEdit && <th className="py-2.5 px-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {list.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                  {item.name}
                </td>
                <td className="py-2.5 px-4 font-mono text-xs text-slate-500">
                  {item.code || '—'}
                </td>
                {showClass && (
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                    {item.className || '—'}
                  </td>
                )}
                <td className="py-2.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                  {item.detail || '—'}
                </td>
                <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                  {item.capacity || '—'}
                </td>
                {canEdit && (
                  <td className="py-2.5 px-4 text-right">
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
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ressources &amp; Emploi du temps
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gestion des cours, classes, élèves, équipes pédagogiques, salles et matières
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 no-print">
          {[
            { id: 'edt', label: 'Emploi du temps' },
            { id: 'classes', label: 'Classes' },
            { id: 'eleves', label: 'Élèves' },
            { id: 'equipes', label: 'Professeurs' },
            { id: 'salles', label: 'Salles' },
            { id: 'matieres', label: 'Matières' },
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
        <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[var(--accent-text)]" />
              <select
                value={filterClass}
                onChange={(e) => setFilterClass(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium"
              >
                {classNames.map((c) => (
                  <option key={c} value={c}>{c === 'Toutes' ? 'Toutes les classes' : c}</option>
                ))}
              </select>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setSlotIsEdit(false);
                  setSlotModal({
                    day: 'Lundi',
                    startTime: '08:00',
                    endTime: '09:00',
                    className: filterClass === 'Toutes' ? (classes[0]?.name || '6ème A') : filterClass,
                    subject: 'Mathématiques',
                    teacherName: 'M. Laurent Bernard',
                    roomName: 'Salle 102',
                    status: 'normal',
                    note: '',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un cours</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            {DAYS.map((day) => {
              const daySlots = filteredSlots
                .filter((s) => s.day === day)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              return (
                <div key={day} className="space-y-2.5">
                  <div className="pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
                    <span>{day}</span>
                    <span className="font-mono text-slate-400 tabular-nums">{daySlots.length}</span>
                  </div>
                  {daySlots.length === 0 ? (
                    <div className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                      Aucun cours
                    </div>
                  ) : (
                    daySlots.map((slot) => {
                      const cancelled = slot.status === 'cancelled';
                      const replaced = slot.status === 'replaced';
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => {
                            if (!canEdit) return;
                            setSlotIsEdit(true);
                            setSlotModal(slot);
                          }}
                          className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                            cancelled
                              ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900'
                              : replaced
                                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
                                : 'bg-slate-50 dark:bg-[#0F161E] border-slate-200 dark:border-slate-700 hover:border-[var(--accent)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            <span>{slot.startTime}–{slot.endTime}</span>
                            {slot.status !== 'normal' && (
                              <span className={cancelled ? 'text-red-700 dark:text-red-300 font-semibold' : 'text-amber-700 dark:text-amber-300 font-semibold'}>
                                {STATUS_LABELS[slot.status]}
                              </span>
                            )}
                          </div>
                          <div className={`text-xs font-semibold mt-1 ${cancelled ? 'line-through text-red-900 dark:text-red-200' : 'text-slate-900 dark:text-slate-100'}`}>
                            {slot.subject}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
                            {slot.className} · {slot.roomName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {slot.replacementTeacher || slot.teacherName}
                          </div>
                          {slot.note && (
                            <div className="text-[10.5px] text-red-700 dark:text-red-300 mt-1 italic truncate">
                              {slot.note}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {subTab !== 'edt' && (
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
            {canEdit && (
              <div className="flex flex-wrap gap-2">
                {subTab === 'classes' && (
                  <>
                    <button type="button" onClick={() => handleOpenAddRoster('class')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Nouvelle classe
                    </button>
                    <button type="button" onClick={() => handleOpenAddRoster('group')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Nouveau groupe
                    </button>
                  </>
                )}
                {subTab === 'eleves' && (
                  <button type="button" onClick={() => handleOpenAddRoster('student')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Ajouter un élève
                  </button>
                )}
                {subTab === 'equipes' && (
                  <>
                    <button type="button" onClick={() => handleOpenAddRoster('teacher')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Ajouter un professeur
                    </button>
                    <button type="button" onClick={() => handleOpenAddRoster('staff')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Ajouter personnel
                    </button>
                  </>
                )}
                {subTab === 'salles' && (
                  <>
                    <button type="button" onClick={() => handleOpenAddRoster('room')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Ajouter une salle
                    </button>
                    <button
                      type="button"
                      onClick={() => onAddReservation('Réservation CDI', 'Séance recherche documentaire 6ème A', 'Mardi 10:05')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Réserver
                    </button>
                  </>
                )}
                {subTab === 'matieres' && (
                  <>
                    <button type="button" onClick={() => handleOpenAddRoster('subject')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Nouvelle matière
                    </button>
                    <button type="button" onClick={() => handleOpenAddRoster('material')} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
                      <Plus className="w-3.5 h-3.5" /> Ajouter matériel
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {subTab === 'classes' &&
            renderTable(roster.filter((r) => r.kind === 'class' || r.kind === 'group'), 'Aucune classe enregistrée.', true)}
          {subTab === 'eleves' &&
            renderTable(roster.filter((r) => r.kind === 'student'), 'Aucun élève affiché dans la liste.', true)}
          {subTab === 'equipes' &&
            renderTable(roster.filter((r) => r.kind === 'teacher' || r.kind === 'staff'), 'Aucun membre d’équipe.')}
          {subTab === 'salles' && (
            <>
              {renderTable(roster.filter((r) => r.kind === 'room'), 'Aucune salle enregistrée.')}
              {reservations.length > 0 && (
                <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Réservations récentes</div>
                  {reservations.map((res) => (
                    <div key={res.id} className="text-xs text-slate-600 dark:text-slate-300 flex justify-between">
                      <span><strong>{res.title}</strong> — {res.body}</span>
                      <span className="font-mono text-slate-400">{res.dateLabel}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
          {subTab === 'matieres' &&
            renderTable(roster.filter((r) => r.kind === 'subject' || r.kind === 'material'), 'Aucune matière ou matériel.')}
        </div>
      )}

      {/* Slot edit/create modal */}
      {slotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setSlotModal(null)}>
          <form onSubmit={submitSlot} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {slotIsEdit ? 'Modifier le cours' : 'Ajouter un cours'}
              </h2>
              <button type="button" onClick={() => setSlotModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select value={slotModal.day || 'Lundi'} onChange={(e) => setSlotModal({ ...slotModal, day: e.target.value as SchoolDay })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm">
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
              <input value={slotModal.startTime || ''} onChange={(e) => setSlotModal({ ...slotModal, startTime: e.target.value })} placeholder="08:00" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
              <input value={slotModal.endTime || ''} onChange={(e) => setSlotModal({ ...slotModal, endTime: e.target.value })} placeholder="09:00" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input required value={slotModal.subject || ''} onChange={(e) => setSlotModal({ ...slotModal, subject: e.target.value })} placeholder="Matière" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
              <input required value={slotModal.className || ''} onChange={(e) => setSlotModal({ ...slotModal, className: e.target.value })} placeholder="Classe" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input value={slotModal.teacherName || ''} onChange={(e) => setSlotModal({ ...slotModal, teacherName: e.target.value })} placeholder="Professeur" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
              <input value={slotModal.roomName || ''} onChange={(e) => setSlotModal({ ...slotModal, roomName: e.target.value })} placeholder="Salle" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <select value={slotModal.status || 'normal'} onChange={(e) => setSlotModal({ ...slotModal, status: e.target.value as SlotStatus })} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm">
                <option value="normal">Maintenu</option>
                <option value="cancelled">Annulé</option>
                <option value="replaced">Remplacé</option>
                <option value="room_changed">Salle modifiée</option>
              </select>
              <input value={slotModal.note || ''} onChange={(e) => setSlotModal({ ...slotModal, note: e.target.value })} placeholder="Motif (ex. Prérentrée Prof.)" className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            </div>
            <div className="flex items-center justify-between pt-2">
              {slotIsEdit && slotModal.id ? (
                <button
                  type="button"
                  onClick={async () => {
                    await onDeleteSlot(slotModal.id!);
                    setSlotModal(null);
                  }}
                  className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                >
                  Supprimer le cours
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setSlotModal(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
                <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">Enregistrer</button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Add roster modal */}
      {addKind && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setAddKind(null)}>
          <form onSubmit={submitRoster} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Ajouter un élément ({addKind})</h2>
            <input required value={rName} onChange={(e) => setRName(e.target.value)} placeholder="Nom complet / libellé *" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <input value={rCode} onChange={(e) => setRCode(e.target.value)} placeholder="Code" className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
              <input type="number" value={rCap} onChange={(e) => setRCap(Number(e.target.value))} placeholder="Capacité" className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm tabular-nums" />
            </div>
            {(addKind === 'student' || addKind === 'group') && (
              <input value={rClass} onChange={(e) => setRClass(e.target.value)} placeholder="Classe (ex. 6ème A)" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            )}
            <input value={rDetail} onChange={(e) => setRDetail(e.target.value)} placeholder="Précision / discipline / localisation" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddKind(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">Ajouter</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
