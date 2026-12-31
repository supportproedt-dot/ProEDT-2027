import type {
  BreakLineDef,
  CommItem,
  CommMeta,
  CustomListKey,
  EstablishmentSettings,
  GradeStatus,
  RosterItem,
  ScheduleSlot,
  SchoolDay,
  ScoreEntry,
  TimeSlotDef,
  WeeklyCanteenMenu,
} from '../types/proedt';

export const SCHOOL_DAYS: SchoolDay[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi'];
export const ALL_SCHOOL_DAYS: SchoolDay[] = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

export function getActiveSchoolDays(settings?: Partial<EstablishmentSettings> | null): SchoolDay[] {
  const raw = settings?.openDays;
  if (!Array.isArray(raw) || raw.length === 0) return SCHOOL_DAYS;
  const allowed = new Set<SchoolDay>(raw);
  const ordered = ALL_SCHOOL_DAYS.filter((d) => allowed.has(d));
  return ordered.length > 0 ? ordered : SCHOOL_DAYS;
}

export const CUSTOM_LIST_META: Record<
  CustomListKey,
  { label: string; description: string; placeholder: string; mergesRoster?: 'class' | 'subject' | 'room' | 'teacher' }
> = {
  classes: {
    label: 'Classes',
    description: 'Utilisée dans EDT, élèves, notes, devoirs et réservations',
    placeholder: 'Ex. 6ème A',
    mergesRoster: 'class',
  },
  subjects: {
    label: 'Matières',
    description: 'Utilisée dans EDT, évaluations et cahier de texte',
    placeholder: 'Ex. Mathématiques',
    mergesRoster: 'subject',
  },
  rooms: {
    label: 'Salles',
    description: 'Utilisée dans EDT, professeurs, matières et réservations',
    placeholder: 'Ex. Salle 101',
    mergesRoster: 'room',
  },
  teachers: {
    label: 'Professeurs',
    description: 'Utilisée dans EDT et sélection de cours',
    placeholder: 'Ex. Jean-Luc Martin',
    mergesRoster: 'teacher',
  },
  periods: {
    label: 'Périodes scolaires',
    description: 'Utilisée dans les évaluations et bulletins',
    placeholder: 'Ex. Semestre 1',
  },
  publishTargets: {
    label: 'Cibles de publication',
    description: 'Où publier les informations et actualités',
    placeholder: 'Ex. Site établissement',
  },
  recipientGroups: {
    label: 'Catégories destinataires',
    description: 'Groupes de destinataires dans la messagerie',
    placeholder: 'Ex. Équipe de direction',
  },
  reservationReasons: {
    label: 'Motifs de réservation',
    description: 'Choix rapides lors de la réservation d’une salle',
    placeholder: 'Ex. Réunion pédagogique',
  },
  observations: {
    label: 'Observations vie scolaire',
    description: 'Liste rapide sur la feuille d’appel',
    placeholder: 'Ex. Travail non fait',
  },
};

export const DEFAULT_CUSTOM_LISTS: Record<CustomListKey, string[]> = {
  classes: [],
  subjects: [],
  rooms: [],
  teachers: [],
  periods: ['Trimestre 1', 'Trimestre 2', 'Trimestre 3'],
  publishTargets: [
    'Site établissement',
    'Espace établissement',
    'Élèves / familles',
    'Salle des profs',
    'Vie scolaire',
  ],
  recipientGroups: ['Tous', 'Élèves', 'Parents', 'Professeurs', 'Personnels', 'Vie scolaire'],
  reservationReasons: [
    'Cours / Soutien',
    'Réunion pédagogique',
    'Conseil de classe',
    'Devoir surveillé',
    'Atelier / Club',
    'Travail de groupe élève',
    'Soutenance / Oral',
    'Événement',
  ],
  observations: [
    'Travail non fait',
    'Oubli de matériel',
    'Bavardage',
    'Comportement',
    'Absence justifiée',
    'Absence non justifiée',
    'Retard transport',
    'Infirmerie',
    'Convocation',
    'Félicitations',
  ],
};

export function getDropdownOptions(
  key: CustomListKey,
  settings: EstablishmentSettings,
  roster: RosterItem[] = []
): string[] {
  const custom = settings.customLists?.[key];
  const base = Array.isArray(custom)
    ? custom
    : DEFAULT_CUSTOM_LISTS[key];
  const rosterKind = CUSTOM_LIST_META[key].mergesRoster;
  const fromRoster = rosterKind
    ? roster.filter((r) => r.kind === rosterKind).map((r) => r.name.trim()).filter(Boolean)
    : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of [...fromRoster, ...base]) {
    const clean = item.trim();
    if (!clean) continue;
    const norm = clean.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      out.push(clean);
    }
  }
  return out;
}

export const DEFAULT_TIME_SLOTS: TimeSlotDef[] = [
  { id: 'm1', start: '08:00', end: '08:55', label: 'M1' },
  { id: 'm2', start: '09:00', end: '09:55', label: 'M2' },
  { id: 'm3', start: '10:10', end: '11:05', label: 'M3' },
  { id: 'm4', start: '11:10', end: '12:05', label: 'M4' },
  { id: 's1', start: '13:30', end: '14:25', label: 'S1' },
  { id: 's2', start: '14:30', end: '15:25', label: 'S2' },
  { id: 's3', start: '15:40', end: '16:35', label: 'S3' },
  { id: 's4', start: '16:40', end: '17:35', label: 'S4' },
];

export const DEFAULT_BREAK_LINES: BreakLineDef[] = [
  { id: 'rec-am', kind: 'recess', time: '10:00', label: 'Récréation (M2 / M3)', enabled: true },
  { id: 'lunch-start', kind: 'lunch', time: '12:00', label: 'Début pause repas', enabled: true },
  { id: 'lunch-end', kind: 'lunch', time: '13:45', label: 'Fin pause repas', enabled: true },
  { id: 'rec-pm', kind: 'recess', time: '15:30', label: 'Récréation (S2 / S3)', enabled: true },
];

export const DEFAULT_ESTABLISHMENT_SETTINGS: EstablishmentSettings = {
  timeSlots: DEFAULT_TIME_SLOTS,
  breakLines: DEFAULT_BREAK_LINES,
  customLists: DEFAULT_CUSTOM_LISTS,
  wednesdayAfternoonFree: true,
  wednesdayCutoffTime: '12:30',
  openDays: SCHOOL_DAYS,
  currentWeek: 'A',
  allowCallAfterOnly: true,
  showTeacherInitials: true,
  staffPermissions: {
    editEdt: false,
    manageGrades: false,
    manageAttendance: true,
    manageReservations: true,
    publishComms: true,
    manageRoster: false,
  },
  profPermissions: {
    editOwnEdt: false,
    manageReservations: true,
    publishComms: true,
  },
  studentBookableRoomIds: [],
  branding: {
    subtitle: '',
    welcomeMessage: '',
    logoUrl: '',
    contactEmail: '',
    websiteUrl: '',
    address: '',
  },
  modulesEnabled: {
    notes: true,
    vieScolaire: true,
    cahierDeTexte: true,
    communication: true,
    cantine: true,
    sondages: true,
    reservations: true,
  },
};

export function mergeEstablishmentSettings(
  partial?: Partial<EstablishmentSettings> | null
): EstablishmentSettings {
  if (!partial) return DEFAULT_ESTABLISHMENT_SETTINGS;
  return {
    ...DEFAULT_ESTABLISHMENT_SETTINGS,
    ...partial,
    timeSlots:
      Array.isArray(partial.timeSlots) && partial.timeSlots.length > 0
        ? partial.timeSlots
        : DEFAULT_ESTABLISHMENT_SETTINGS.timeSlots,
    breakLines: Array.isArray(partial.breakLines)
      ? partial.breakLines
      : DEFAULT_BREAK_LINES,
    openDays:
      Array.isArray(partial.openDays) && partial.openDays.length > 0
        ? ALL_SCHOOL_DAYS.filter((d) => partial.openDays!.includes(d))
        : SCHOOL_DAYS,
    customLists: {
      ...DEFAULT_CUSTOM_LISTS,
      ...(partial.customLists || {}),
    },
    staffPermissions: {
      ...DEFAULT_ESTABLISHMENT_SETTINGS.staffPermissions,
      ...(partial.staffPermissions || {}),
    },
    profPermissions: {
      ...DEFAULT_ESTABLISHMENT_SETTINGS.profPermissions,
      ...(partial.profPermissions || {}),
    },
    studentBookableRoomIds: Array.isArray(partial.studentBookableRoomIds)
      ? partial.studentBookableRoomIds
      : [],
    branding: {
      ...DEFAULT_ESTABLISHMENT_SETTINGS.branding,
      ...(partial.branding || {}),
    },
    modulesEnabled: {
      ...DEFAULT_ESTABLISHMENT_SETTINGS.modulesEnabled,
      ...(partial.modulesEnabled || {}),
    },
  };
}

/**
 * Formats teacher name with first-name initial(s), handling compound first names:
 * - "M. Jean-Luc Martin" -> "MARTIN J.-L."
 * - "MARTIN Jean-Luc" -> "MARTIN J.-L."
 * - "Mme Marie-Claire Dupont" -> "DUPONT M.-C."
 * - "Laurent Bernard" -> "BERNARD L."
 */
export function formatTeacherInitials(
  rawName: string,
  explicit?: { firstName?: string; lastName?: string } | null
): string {
  const formatFirstInitials = (first: string): string =>
    first
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) =>
        word
          .split('-')
          .filter(Boolean)
          .map((p) => `${p.charAt(0).toUpperCase()}.`)
          .join('-')
      )
      .join(' ');

  if (explicit?.lastName?.trim() || explicit?.firstName?.trim()) {
    const ln = (explicit.lastName || '').trim().toUpperCase();
    const init = explicit.firstName?.trim() ? formatFirstInitials(explicit.firstName) : '';
    const out = [ln, init].filter(Boolean).join(' ');
    if (out) return out;
  }

  const cleaned = (rawName || '')
    .trim()
    .replace(/^(M\.|Mr\.?|Mme\.?|Mlle\.?)\s+/i, '');
  if (!cleaned) return 'À définir';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].toUpperCase();
  const { lastName, firstName } = splitPersonName(cleaned);
  if (!firstName) return lastName.toUpperCase();
  return `${lastName.toUpperCase()} ${formatFirstInitials(firstName)}`;
}

/**
 * Splits "NOM Prénom" or "Prénom NOM" cleanly for tabular displays.
 */
export function splitPersonName(fullName: string): { lastName: string; firstName: string } {
  const parts = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { lastName: '', firstName: '' };
  if (parts.length === 1) return { lastName: parts[0], firstName: '' };
  const firstIsUpper = parts[0] === parts[0].toUpperCase() && parts[0].length > 1;
  if (firstIsUpper) {
    return { lastName: parts[0], firstName: parts.slice(1).join(' ') };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((x) => Number(x) || 0);
  return h * 60 + m;
}

export function minutesToTime(total: number): string {
  const clamped = ((total % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function isWednesdayAfternoon(
  day: SchoolDay,
  startTime: string,
  settings: EstablishmentSettings
): boolean {
  if (!settings.wednesdayAfternoonFree) return false;
  if (day !== 'Mercredi') return false;
  return timeToMinutes(startTime) >= timeToMinutes(settings.wednesdayCutoffTime || '12:30');
}

export function getSchoolDayFromIsoDate(isoDate: string): SchoolDay | null {
  if (!isoDate) return null;
  const d = new Date(`${isoDate}T12:00:00`);
  const jsDay = d.getDay(); // 0=Sun, 1=Mon...
  const map: Record<number, SchoolDay> = {
    1: 'Lundi',
    2: 'Mardi',
    3: 'Mercredi',
    4: 'Jeudi',
    5: 'Vendredi',
    6: 'Samedi',
  };
  return map[jsDay] || null;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isSlotCancelledOnDate(slot: ScheduleSlot, isoDate?: string): boolean {
  if (slot.status === 'cancelled') {
    if (!slot.cancelledDates || slot.cancelledDates.length === 0) return true;
    return isoDate ? slot.cancelledDates.includes(isoDate) : false;
  }
  if (isoDate && slot.cancelledDates && slot.cancelledDates.includes(isoDate)) {
    return true;
  }
  return false;
}

/**
 * Returns true if the roll call can be taken for a session starting at (isoDate, startTime).
 * Rule: CANNOT be taken BEFORE the course starts; CAN be taken infinitely AFTER.
 */
export function canTakeRollCall(
  isoDate: string,
  startTime: string,
  allowCallAfterOnly = true
): { allowed: boolean; reason?: string } {
  if (!allowCallAfterOnly) return { allowed: true };
  if (!isoDate || !startTime) return { allowed: true };
  const [y, m, d] = isoDate.split('-').map(Number);
  const [hh, mm] = startTime.split(':').map(Number);
  const slotStart = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  const now = new Date();
  if (slotStart.getTime() > now.getTime()) {
    return {
      allowed: false,
      reason: `Appel impossible avant le début du cours (${startTime}).`,
    };
  }
  return { allowed: true };
}

export function isBirthdayOnDate(birthDateIso: string | undefined, targetIsoDate: string): boolean {
  if (!birthDateIso || !targetIsoDate) return false;
  const bParts = birthDateIso.split('-');
  const tParts = targetIsoDate.split('-');
  if (bParts.length < 3 || tParts.length < 3) return false;
  return bParts[1] === tParts[1] && bParts[2] === tParts[2];
}

export const DURATION_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '1h', minutes: 60 },
  { label: '1h30', minutes: 90 },
  { label: '2h', minutes: 120 },
  { label: '2h30', minutes: 150 },
  { label: '3h', minutes: 180 },
];

export function computeDurationMinutes(startTime: string, endTime: string): number {
  const diff = timeToMinutes(endTime) - timeToMinutes(startTime);
  return diff > 0 ? diff : 55;
}

export function getIsoWeekRange(isoDate: string): { startIso: string; endIso: string } | null {
  if (!isoDate) return null;
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return null;
  const jsDay = d.getDay() || 7; // Mon=1 .. Sun=7
  const mon = new Date(d);
  mon.setDate(d.getDate() - (jsDay - 1));
  const fri = new Date(mon);
  fri.setDate(mon.getDate() + 4);
  const fmt = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  return { startIso: fmt(mon), endIso: fmt(fri) };
}

function formatLocalIso(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function getIsoWeekNumber(isoDate: string): number {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return 1;
  const dayNum = d.getDay() || 7;
  d.setDate(d.getDate() + 4 - dayNum);
  const yearStart = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setDate(d.getDate() + days);
  return formatLocalIso(d);
}

export function getDefaultSchoolYearStart(academicYear?: string): string {
  const match = (academicYear || '').match(/\b(20\d{2})\b/);
  const year = match
    ? Number(match[1])
    : new Date().getMonth() >= 7
      ? new Date().getFullYear()
      : new Date().getFullYear() - 1;
  return `${year}-09-01`;
}

export function getSchoolWeekStartIso(schoolYearStartDate?: string, academicYear?: string): string {
  const baseIso = schoolYearStartDate || getDefaultSchoolYearStart(academicYear);
  const range = getIsoWeekRange(baseIso);
  if (range) return range.startIso;
  const fallback = getIsoWeekRange(getDefaultSchoolYearStart(academicYear));
  return fallback ? fallback.startIso : baseIso;
}

/**
 * Returns the week offset relative to the school start Monday (rentrée):
 * Rentrée week = 1 (Semaine 1), next week = 2, etc.
 * Weeks before rentrée return 0, -1, -2...
 */
export function getSchoolWeekNumber(
  isoDate: string,
  schoolYearStartDate?: string,
  academicYear?: string
): number {
  const targetRange = getIsoWeekRange(isoDate);
  const startMonIso = getSchoolWeekStartIso(schoolYearStartDate, academicYear);
  if (!targetRange || !startMonIso) return getIsoWeekNumber(isoDate);
  const tMon = new Date(`${targetRange.startIso}T12:00:00`).getTime();
  const sMon = new Date(`${startMonIso}T12:00:00`).getTime();
  const diffWeeks = Math.round((tMon - sMon) / (7 * 86400000));
  return diffWeeks >= 0 ? diffWeeks + 1 : diffWeeks;
}

/**
 * Strictly anchors Semaine 1 (rentrée scolaire) = A, Semaine 2 = B, Semaine 3 = A, etc.
 */
export function getSchoolWeekParity(
  isoDate: string,
  schoolYearStartDate?: string,
  academicYear?: string
): 'A' | 'B' {
  const targetRange = getIsoWeekRange(isoDate);
  const startMonIso = getSchoolWeekStartIso(schoolYearStartDate, academicYear);
  if (!targetRange || !startMonIso) return 'A';
  const tMon = new Date(`${targetRange.startIso}T12:00:00`).getTime();
  const sMon = new Date(`${startMonIso}T12:00:00`).getTime();
  const diffWeeks = Math.round((tMon - sMon) / (7 * 86400000));
  return Math.abs(diffWeeks) % 2 === 0 ? 'A' : 'B';
}

export function formatSchoolWeekCode(weekNumber: number): string {
  if (weekNumber >= 1) return `S${weekNumber}`;
  return `PR${weekNumber === 0 ? '-1' : weekNumber - 1}`;
}

export function getWeekParityForDate(
  targetIso: string,
  currentIso: string,
  currentParity: 'A' | 'B',
  schoolYearStartDate?: string,
  academicYear?: string
): 'A' | 'B' {
  if (schoolYearStartDate) {
    return getSchoolWeekParity(targetIso, schoolYearStartDate, academicYear);
  }
  const targetRange = getIsoWeekRange(targetIso);
  const currentRange = getIsoWeekRange(currentIso);
  if (!targetRange || !currentRange) return currentParity;
  const tMon = new Date(`${targetRange.startIso}T12:00:00`).getTime();
  const cMon = new Date(`${currentRange.startIso}T12:00:00`).getTime();
  const diffWeeks = Math.round((tMon - cMon) / (7 * 86400000));
  if (Math.abs(diffWeeks) % 2 === 0) return currentParity;
  return currentParity === 'A' ? 'B' : 'A';
}

export interface SelectableWeek {
  mondayIso: string;
  fridayIso: string;
  weekNumber: number;
  parity: 'A' | 'B';
  label: string;
  isCurrent: boolean;
}

export function buildSelectableWeeks(
  todayIso: string,
  currentParity: 'A' | 'B',
  weeksBefore = 30,
  weeksAfter = 35,
  schoolYearStartDate?: string,
  academicYear?: string
): SelectableWeek[] {
  const curRange = getIsoWeekRange(todayIso);
  if (!curRange) return [];
  const fmtShort = (dt: Date) =>
    dt.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  const list: SelectableWeek[] = [];
  for (let offset = -weeksBefore; offset <= weeksAfter; offset++) {
    const monIso = shiftIsoDate(curRange.startIso, offset * 7);
    const friIso = shiftIsoDate(monIso, 4);
    const dMon = new Date(`${monIso}T12:00:00`);
    const dFri = new Date(`${friIso}T12:00:00`);
    const wn = schoolYearStartDate
      ? getSchoolWeekNumber(monIso, schoolYearStartDate, academicYear)
      : getIsoWeekNumber(monIso);
    const parity: 'A' | 'B' = schoolYearStartDate
      ? getSchoolWeekParity(monIso, schoolYearStartDate, academicYear)
      : Math.abs(offset) % 2 === 0
        ? currentParity
        : currentParity === 'A'
          ? 'B'
          : 'A';
    const isCurrent = offset === 0;
    const yearSuffix =
      dMon.getFullYear() !== new Date(`${curRange.startIso}T12:00:00`).getFullYear()
        ? ` ${dMon.getFullYear()}`
        : '';
    const code = schoolYearStartDate ? formatSchoolWeekCode(wn) : `S${wn}`;
    const rentreeTag = schoolYearStartDate && wn === 1 ? ' · Rentrée' : '';
    list.push({
      mondayIso: monIso,
      fridayIso: friIso,
      weekNumber: wn,
      parity,
      label: `${code} · ${fmtShort(dMon)} – ${fmtShort(dFri)}${yearSuffix} (${parity})${rentreeTag}${isCurrent ? ' — En cours' : ''}`,
      isCurrent,
    });
  }
  return list;
}

export function timesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  return sA < eB && sB < eA;
}

export function weekTypesConflict(a: 'AB' | 'A' | 'B' = 'AB', b: 'AB' | 'A' | 'B' = 'AB'): boolean {
  if (a === 'AB' || b === 'AB') return true;
  return a === b;
}

export function isRoomBusyAtSlot(
  roomName: string,
  day: SchoolDay,
  startTime: string,
  endTime: string,
  weekType: 'AB' | 'A' | 'B',
  schedule: ScheduleSlot[],
  excludeSlotId?: string,
  exceptionDate?: string
): ScheduleSlot | null {
  const target = roomName.trim().toLowerCase();
  if (!target) return null;
  for (const s of schedule) {
    if (excludeSlotId && s.id === excludeSlotId) continue;
    if (s.day !== day) continue;
    if (s.status === 'cancelled' && (!s.cancelledDates || s.cancelledDates.length === 0)) continue;
    if (exceptionDate && s.cancelledDates && s.cancelledDates.includes(exceptionDate)) continue;
    if (s.isExceptional && exceptionDate && s.exceptionDate && s.exceptionDate !== exceptionDate) {
      continue;
    }
    if (!weekTypesConflict(weekType, s.weekType || 'AB')) continue;
    const usedRoom = (s.replacementRoom || s.roomName || '').trim().toLowerCase();
    if (usedRoom !== target) continue;
    if (timesOverlap(startTime, endTime, s.startTime, s.endTime)) {
      return s;
    }
  }
  return null;
}

export function isTeacherBusyAtSlot(
  teacherName: string,
  day: SchoolDay,
  startTime: string,
  endTime: string,
  weekType: 'AB' | 'A' | 'B',
  schedule: ScheduleSlot[],
  excludeSlotId?: string,
  exceptionDate?: string
): ScheduleSlot | null {
  const target = teacherName.trim().toLowerCase();
  if (!target || target === 'à définir') return null;
  for (const s of schedule) {
    if (excludeSlotId && s.id === excludeSlotId) continue;
    if (s.day !== day) continue;
    if (s.status === 'cancelled' && (!s.cancelledDates || s.cancelledDates.length === 0)) continue;
    if (exceptionDate && s.cancelledDates && s.cancelledDates.includes(exceptionDate)) continue;
    if (s.isExceptional && exceptionDate && s.exceptionDate && s.exceptionDate !== exceptionDate) {
      continue;
    }
    if (!weekTypesConflict(weekType, s.weekType || 'AB')) continue;
    const usedTeacher = (s.replacementTeacher || s.teacherName || '').trim().toLowerCase();
    if (usedTeacher !== target) continue;
    if (timesOverlap(startTime, endTime, s.startTime, s.endTime)) {
      return s;
    }
  }
  return null;
}

export interface TeacherSuggestion {
  teacher: RosterItem;
  matchesSubject: boolean;
  busySlot: ScheduleSlot | null;
}

function teacherTeachesSubject(
  teacher: RosterItem,
  targetSubject: string,
  schedule: ScheduleSlot[]
): boolean {
  const target = targetSubject.trim().toLowerCase();
  if (!target) return false;
  const checkTokenList = (raw?: string): boolean => {
    if (!raw) return false;
    const parts = raw
      .split(/[,;/|]+/)
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);
    return parts.some((p) => p === target || (p.length >= 4 && (p.includes(target) || target.includes(p))));
  };
  if (checkTokenList(teacher.subject)) return true;
  if (!teacher.subject?.trim() && checkTokenList(teacher.detail)) return true;
  const tName = teacher.name.trim().toLowerCase();
  return schedule.some(
    (s) =>
      s.teacherName.trim().toLowerCase() === tName &&
      s.subject.trim().toLowerCase() === target
  );
}

export function getSuggestedTeachersForSlot(opts: {
  subjectName: string;
  day: SchoolDay;
  startTime: string;
  endTime: string;
  weekType?: 'AB' | 'A' | 'B';
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  excludeSlotId?: string;
  exceptionDate?: string;
}): TeacherSuggestion[] {
  const {
    subjectName,
    day,
    startTime,
    endTime,
    weekType = 'AB',
    roster,
    schedule,
    excludeSlotId,
    exceptionDate,
  } = opts;
  const teachers = roster
    .filter((r) => r.kind === 'teacher')
    .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return teachers
    .map((teacher) => ({
      teacher,
      matchesSubject: teacherTeachesSubject(teacher, subjectName, schedule),
      busySlot: isTeacherBusyAtSlot(
        teacher.name,
        day,
        startTime,
        endTime,
        weekType,
        schedule,
        excludeSlotId,
        exceptionDate
      ),
    }))
    .sort((a, b) => {
      if (a.matchesSubject !== b.matchesSubject) return a.matchesSubject ? -1 : 1;
      if (Boolean(a.busySlot) !== Boolean(b.busySlot)) return a.busySlot ? 1 : -1;
      return a.teacher.name.localeCompare(b.teacher.name, 'fr');
    });
}

export interface AutoRoomResult {
  room: string;
  source: 'subject' | 'teacher' | 'history' | 'fallback' | 'default';
  fallbackUsed: boolean;
  preferredRoom?: string;
  conflictLabel?: string;
}

/**
 * Assigns a room automatically with priority:
 * 1. Subject's defaultRoom (if free)
 * 2. Teacher's defaultRoom (if free)
 * 3. Most-used room for that subject / teacher (if free)
 * 4. First FREE room on the overlapping time slot & week type
 */
export function autoPickRoomSmart(opts: {
  subjectName: string;
  teacherName: string;
  day: SchoolDay;
  startTime: string;
  endTime: string;
  weekType?: 'AB' | 'A' | 'B';
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  excludeSlotId?: string;
  exceptionDate?: string;
}): AutoRoomResult {
  const {
    subjectName,
    teacherName,
    day,
    startTime,
    endTime,
    weekType = 'AB',
    roster,
    schedule,
    excludeSlotId,
    exceptionDate,
  } = opts;

  const rooms = roster.filter((r) => r.kind === 'room');
  const sLower = (subjectName || '').trim().toLowerCase();
  const tLower = (teacherName || '').trim().toLowerCase();

  const subjectItem = sLower
    ? roster.find((r) => r.kind === 'subject' && r.name.trim().toLowerCase() === sLower)
    : undefined;
  const teacherItem = tLower
    ? roster.find((r) => r.kind === 'teacher' && r.name.trim().toLowerCase() === tLower)
    : undefined;

  const candidates: Array<{ room: string; source: AutoRoomResult['source'] }> = [];
  if (subjectItem?.defaultRoom) {
    candidates.push({ room: subjectItem.defaultRoom, source: 'subject' });
  }
  if (teacherItem?.defaultRoom) {
    candidates.push({ room: teacherItem.defaultRoom, source: 'teacher' });
  }

  // Most frequently used room for this subject, then teacher
  const subjectCounts = new Map<string, number>();
  const teacherCounts = new Map<string, number>();
  for (const s of schedule) {
    if (!s.roomName) continue;
    if (sLower && s.subject.trim().toLowerCase() === sLower) {
      subjectCounts.set(s.roomName, (subjectCounts.get(s.roomName) || 0) + 1);
    }
    if (tLower && s.teacherName.trim().toLowerCase() === tLower) {
      teacherCounts.set(s.roomName, (teacherCounts.get(s.roomName) || 0) + 1);
    }
  }
  if (subjectCounts.size > 0) {
    const best = [...subjectCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    candidates.push({ room: best, source: 'history' });
  }
  if (teacherCounts.size > 0) {
    const best = [...teacherCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    candidates.push({ room: best, source: 'history' });
  }

  let firstBusyPreferred: { room: string; conflict: ScheduleSlot } | null = null;
  const seen = new Set<string>();
  for (const c of candidates) {
    const key = c.room.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const busy = isRoomBusyAtSlot(
      c.room,
      day,
      startTime,
      endTime,
      weekType,
      schedule,
      excludeSlotId,
      exceptionDate
    );
    if (!busy) {
      return {
        room: c.room,
        source: c.source,
        fallbackUsed: false,
        preferredRoom: c.room,
      };
    }
    if (!firstBusyPreferred) {
      firstBusyPreferred = { room: c.room, conflict: busy };
    }
  }

  // Fallback: first FREE room in roster
  const freeRoom = rooms.find(
    (r) =>
      !isRoomBusyAtSlot(
        r.name,
        day,
        startTime,
        endTime,
        weekType,
        schedule,
        excludeSlotId,
        exceptionDate
      )
  );
  if (freeRoom) {
    return {
      room: freeRoom.name,
      source: 'fallback',
      fallbackUsed: Boolean(firstBusyPreferred),
      preferredRoom: firstBusyPreferred?.room,
      conflictLabel: firstBusyPreferred
        ? `${firstBusyPreferred.room} occupée (${firstBusyPreferred.conflict.subject} ${firstBusyPreferred.conflict.className}) → ${freeRoom.name} libre`
        : undefined,
    };
  }

  return {
    room: firstBusyPreferred?.room || rooms[0]?.name || 'Salle 101',
    source: 'default',
    fallbackUsed: Boolean(firstBusyPreferred),
    preferredRoom: firstBusyPreferred?.room,
    conflictLabel: firstBusyPreferred
      ? `Aucune autre salle libre — ${firstBusyPreferred.room} occupée par ${firstBusyPreferred.conflict.subject}`
      : undefined,
  };
}

export function autoPickRoomForTeacher(
  teacherName: string,
  day: SchoolDay,
  startTime: string,
  roster: RosterItem[],
  schedule: ScheduleSlot[]
): string {
  return autoPickRoomSmart({
    subjectName: '',
    teacherName,
    day,
    startTime,
    endTime: minutesToTime(timeToMinutes(startTime) + 55),
    weekType: 'AB',
    roster,
    schedule,
  }).room;
}

export const GRADE_STATUS_LABELS: Record<GradeStatus, string> = {
  note: 'Noté',
  ABS: 'ABS',
  DISP: 'DISP',
  'N.not': 'N.not',
  'N.rend': 'N.rend',
  EX: 'EX',
};

export function computeEvaluationStats(
  scores: ScoreEntry[],
  maxScore: number
): { average: number; min: number; max: number; gradedCount: number; specialCount: number } {
  const numeric = scores
    .filter((s) => (!s.status || s.status === 'note') && typeof s.score === 'number' && !Number.isNaN(s.score))
    .map((s) => Math.max(0, Math.min(maxScore, s.score as number)));
  const specialCount = scores.filter((s) => s.status && s.status !== 'note').length;
  if (numeric.length === 0) {
    return { average: 0, min: 0, max: 0, gradedCount: 0, specialCount };
  }
  const sum = numeric.reduce((a, b) => a + b, 0);
  return {
    average: Number((sum / numeric.length).toFixed(2)),
    min: Math.min(...numeric),
    max: Math.max(...numeric),
    gradedCount: numeric.length,
    specialCount,
  };
}

export function parseCommMeta(item: CommItem | null | undefined): CommMeta {
  if (!item?.metaJson) return {};
  try {
    return JSON.parse(item.metaJson) as CommMeta;
  } catch {
    return {};
  }
}

const SAFE_DATA_URL_RE =
  /^data:(application\/pdf|image\/(png|jpeg|jpg|webp)|text\/(plain|csv)|application\/zip);base64,/i;

export function safeUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '#';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return trimmed;
  if (/^blob:/i.test(trimmed)) return trimmed;
  if (SAFE_DATA_URL_RE.test(trimmed)) return trimmed;
  return '#';
}

const STARTERS = [
  'Salade de carottes râpées au citron',
  'Concombres à la menthe et fromage blanc',
  'Velouté de potiron maison',
  'Tomates mozzarella & basilic',
  'Taboulé oriental frais',
  'Salade composée maïs, dés de jambon',
  'Betteraves vinaigrette douce',
  'Rillettes de thon sur toast',
];

const MAINS = [
  'Poulet rôti fermier',
  'Filet de colin sauce citron',
  'Bolognaise maison',
  'Couscous royal légumes & volaille',
  'Lasagnes végétariennes épinards-ricotta',
  'Parmentier de bœuf gratiné',
  'Sauté de dinde à la crème',
  'Pavé de saumon rôti au four',
  'Curry de pois chiches & légumes (Végé)',
];

const SIDES = [
  'Haricots verts persillés',
  'Purée de pommes de terre maison',
  'Riz basmati pilaf',
  'Coquillettes semi-complètes',
  'Ratatouille provençale',
  'Gratin de courgettes',
  'Semoule fine aux épices douces',
  'Brocolis vapeur & pommes noisette',
];

const DAIRIES = [
  'Yaourt nature bio',
  'Comté AOP',
  'Emmental râpé',
  'Fromage blanc miel',
  'Petit-suisse aux fruits',
  'Camembert doux',
  'Chèvre frais',
];

const DESSERTS = [
  'Pomme Golden de Savoie',
  'Compote pomme-poire sans sucre ajouté',
  'Poire Conférence',
  'Salade de fruits de saison',
  'Mousse au chocolat noir',
  'Clémentines',
  'Tarte aux pommes maison',
  'Banane bio',
];

export function generateWeeklyCanteenSuggestion(weekLabel?: string): WeeklyCanteenMenu {
  const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5);
  const st = shuffle(STARTERS);
  const ma = shuffle(MAINS);
  const si = shuffle(SIDES);
  const da = shuffle(DAIRIES);
  const de = shuffle(DESSERTS);

  const label =
    weekLabel?.trim() ||
    `Semaine du ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;

  return {
    weekLabel: label,
    days: SCHOOL_DAYS.map((day, idx) => ({
      day,
      starter: st[idx % st.length],
      main: ma[idx % ma.length],
      side: si[idx % si.length],
      dairy: da[idx % da.length],
      dessert: de[idx % de.length],
      note: idx === 4 ? 'Option végétarienne disponible' : idx === 2 ? 'Menu bio local' : '',
    })),
  };
}
