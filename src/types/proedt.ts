export type EstablishmentType =
  | 'Collège'
  | 'Lycée'
  | 'Cité scolaire'
  | 'Établissement privé'
  | 'École'
  | 'Campus';

export type EstablishmentMode = 'vierge' | 'demo' | 'personnalisee';

export interface EstablishmentStats {
  eleves: number;
  responsables: number;
  professeurs: number;
  personnels: number;
  classes: number;
  groupes: number;
  matieres: number;
  salles: number;
  reservations: number;
  materiels: number;
  bulletins: number;
  documents: number;
  comptes: number;
}

export interface Establishment {
  id: string;
  slug: string;
  name: string;
  type: EstablishmentType;
  city: string;
  postalCode?: string;
  academicYear: string;
  accentColor?: string;
  isPublic: boolean;
  mode: EstablishmentMode;
  ownerId: string;
  ownerName: string;
  lat?: number;
  lng?: number;
  stats: EstablishmentStats;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TimeSlotDef {
  id: string;
  start: string;
  end: string;
  label?: string;
}

export interface BreakLineDef {
  id: string;
  kind: 'recess' | 'lunch';
  time: string;
  label?: string;
  enabled: boolean;
}

export interface StaffPermissions {
  editEdt: boolean;
  manageGrades: boolean;
  manageAttendance: boolean;
  manageReservations: boolean;
  publishComms: boolean;
  manageRoster: boolean;
}

export interface ProfPermissions {
  editOwnEdt: boolean;
  manageReservations: boolean;
  publishComms: boolean;
}

export type CustomListKey =
  | 'classes'
  | 'subjects'
  | 'rooms'
  | 'teachers'
  | 'periods'
  | 'publishTargets'
  | 'recipientGroups'
  | 'reservationReasons'
  | 'observations';

export interface EstablishmentSettings {
  timeSlots: TimeSlotDef[];
  breakLines?: BreakLineDef[];
  customLists?: Partial<Record<CustomListKey, string[]>>;
  wednesdayAfternoonFree: boolean;
  wednesdayCutoffTime: string;
  /** Jours ouvrés affichés sur l'EDT (défaut : Lundi à Vendredi) */
  openDays?: SchoolDay[];
  currentWeek: 'A' | 'B';
  /** Date de rentrée scolaire (YYYY-MM-DD) définissant Semaine 1 = A */
  schoolYearStartDate?: string;
  allowCallAfterOnly: boolean;
  showTeacherInitials: boolean;
  staffPermissions: StaffPermissions;
  profPermissions: ProfPermissions;
  studentBookableRoomIds: string[];
  branding: {
    subtitle?: string;
    welcomeMessage?: string;
    logoUrl?: string;
    contactEmail?: string;
    websiteUrl?: string;
    address?: string;
  };
  modulesEnabled: {
    notes: boolean;
    vieScolaire: boolean;
    cahierDeTexte: boolean;
    communication: boolean;
    cantine: boolean;
    sondages: boolean;
    reservations: boolean;
  };
}

export type RosterKind =
  | 'class'
  | 'group'
  | 'subject'
  | 'room'
  | 'teacher'
  | 'staff'
  | 'student'
  | 'material';

export interface RosterItem {
  id: string;
  estId: string;
  kind: RosterKind;
  name: string;
  firstName?: string; // Prénom (élèves / humains)
  lastName?: string; // Nom de famille (élèves / humains)
  code?: string;
  className?: string;
  memberIds?: string[]; // Élèves détachés rattachés individuellement (groupes)
  regime?: string; // Régime élève (Externe, Demi-pensionnaire, Interne...)
  subject?: string; // Matière principale (professeurs)
  detail?: string;
  email?: string;
  capacity?: number;
  average?: number;
  birthDate?: string; // ISO YYYY-MM-DD (used for birthday icon on roll call)
  defaultRoom?: string; // Default room assigned automatically for teacher
  studentBookable?: boolean; // Whether students may book this room
  subjectColor?: string; // Hex color for subject on EDT
  accountLogin?: string; // Auto-generated p.nom(+num) ProEDT account login
  accountPassword?: string; // Auto-generated or user-changed secure password
  accountSpace?: UserSpaceRole; // Target ProEDT space for this account
  accountActive?: boolean; // Whether the access account is active
  accountPasswordUpdatedAt?: string; // ISO timestamp/date of last password update
  ownerId: string;
}

export type SchoolDay = 'Lundi' | 'Mardi' | 'Mercredi' | 'Jeudi' | 'Vendredi' | 'Samedi';
export type SlotStatus = 'normal' | 'cancelled' | 'replaced' | 'room_changed';
export type WeekType = 'AB' | 'A' | 'B';

export interface ScheduleSlot {
  id: string;
  estId: string;
  day: SchoolDay;
  startTime: string;
  endTime: string;
  subject: string;
  className: string;
  studentIds?: string[]; // Élèves détachés sélectionnés individuellement pour ce cours
  teacherName: string;
  roomName: string;
  status: SlotStatus;
  weekType?: WeekType; // 'AB' (every week), 'A' only, or 'B' only
  isExceptional?: boolean; // true = one-off exceptional course (shown only in week view, never annual)
  exceptionDate?: string; // YYYY-MM-DD when isExceptional is true
  cancelledDates?: string[]; // Exceptional cancellation dates (YYYY-MM-DD)
  color?: string;
  note?: string;
  replacementTeacher?: string;
  replacementRoom?: string;
  ownerId: string;
}

export type GradeStatus = 'note' | 'ABS' | 'DISP' | 'N.not' | 'N.rend' | 'EX';

export interface ScoreEntry {
  studentId?: string;
  studentName: string;
  score: number | null;
  status?: GradeStatus;
  comment?: string;
}

export type AcademicPeriod = 'Trimestre 1' | 'Trimestre 2' | 'Trimestre 3' | (string & {});

export interface Evaluation {
  id: string;
  estId: string;
  title: string;
  subject: string;
  className: string;
  period: AcademicPeriod;
  date: string;
  coefficient: number;
  maxScore: number;
  isOptional?: boolean; // Fac. (only counts if >= average)
  comment?: string; // Global evaluation comment
  average?: number;
  gradesCount?: number;
  scores?: ScoreEntry[];
  ownerId: string;
}

export type AttendanceType = 'absence' | 'retard' | 'incident';
export type RollCallStatus = 'present' | 'absence' | 'retard' | 'retenue' | 'exclusion' | 'incident';

export interface AttendanceRecord {
  id: string;
  estId: string;
  studentName: string;
  className: string;
  type: AttendanceType;
  status?: RollCallStatus;
  date: string;
  sessionDateIso?: string; // YYYY-MM-DD
  slot: string;
  reason?: string;
  observation?: string;
  minutesLate?: number;
  flags?: string[]; // 'travail_non_fait' | 'oubli_materiel' | 'tenue' | 'comportement'
  teacherName?: string;
  subject?: string;
  justified: boolean;
  ownerId: string;
}

export interface HomeworkEntry {
  id: string;
  estId: string;
  className: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  teacherName: string;
  done: boolean;
  ownerId: string;
}

export type CommKind = 'message' | 'news' | 'poll' | 'canteen' | 'activity' | 'reservation';

export interface CommAttachment {
  label: string;
  url: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  dataUrl?: string;
}

export interface CanteenDayMenu {
  day: SchoolDay;
  starter: string;
  main: string;
  side: string;
  dairy: string;
  dessert: string;
  note?: string;
}

export interface WeeklyCanteenMenu {
  weekLabel: string;
  days: CanteenDayMenu[];
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollData {
  question: string;
  multiple: boolean;
  closesAt?: string;
  options: PollOption[];
  votedBy?: string[];
}

export interface CommMeta {
  publishTargets?: string[];
  attachments?: CommAttachment[];
  recipientGroups?: string[];
  recipientIds?: string[];
  recipientNames?: string[];
  menu?: WeeklyCanteenMenu;
  poll?: PollData;
  roomName?: string;
  slotDate?: string;
  slotTime?: string;
  className?: string;
  bookedByRole?: string;
}

export interface CommItem {
  id: string;
  estId: string;
  kind: CommKind;
  title: string;
  body: string;
  authorName: string;
  target?: string;
  dateLabel?: string;
  metaJson?: string;
  ownerId: string;
}

export type NoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'white';

export interface StickyNote {
  id: string;
  estId: string;
  title: string;
  content: string;
  color: NoteColor;
  order: number;
  ownerId: string;
}

export interface PublicDoc {
  id: string;
  title: string;
  description: string;
  category: string;
  fileName: string;
  fileType: 'PDF' | 'DOCX' | 'MD' | 'TXT';
  fileSizeLabel: string;
  publishedDate: string;
  contentText: string;
  ownerId: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  firstName: string;
  lastName: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'answered' | 'closed';
  ownerId: string;
}

export interface TicketReply {
  id: string;
  authorName: string;
  authorId: string;
  isSupport: boolean;
  body: string;
}

export type UserSpaceRole = 'admin' | 'prof' | 'vs' | 'personnel' | 'eleve' | 'parent';

export const USER_ROLE_LABELS: Record<UserSpaceRole, string> = {
  admin: 'Administration',
  prof: 'Professeur',
  vs: 'Vie scolaire',
  personnel: 'Personnel',
  eleve: 'Élève',
  parent: 'Parent / Responsable',
};
