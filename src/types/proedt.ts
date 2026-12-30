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
  code?: string;
  className?: string;
  detail?: string;
  email?: string;
  capacity?: number;
  average?: number;
  ownerId: string;
}

export type SchoolDay = 'Lundi' | 'Mardi' | 'Mercredi' | 'Jeudi' | 'Vendredi';
export type SlotStatus = 'normal' | 'cancelled' | 'replaced' | 'room_changed';

export interface ScheduleSlot {
  id: string;
  estId: string;
  day: SchoolDay;
  startTime: string;
  endTime: string;
  subject: string;
  className: string;
  teacherName: string;
  roomName: string;
  status: SlotStatus;
  note?: string;
  replacementTeacher?: string;
  replacementRoom?: string;
  ownerId: string;
}

export interface ScoreEntry {
  studentName: string;
  score: number | null;
  comment?: string;
}

export type AcademicPeriod = 'Trimestre 1' | 'Trimestre 2' | 'Trimestre 3';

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
  average?: number;
  gradesCount?: number;
  scores?: ScoreEntry[];
  ownerId: string;
}

export type AttendanceType = 'absence' | 'retard' | 'incident';

export interface AttendanceRecord {
  id: string;
  estId: string;
  studentName: string;
  className: string;
  type: AttendanceType;
  date: string;
  slot: string;
  reason?: string;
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

export interface CommItem {
  id: string;
  estId: string;
  kind: CommKind;
  title: string;
  body: string;
  authorName: string;
  target?: string;
  dateLabel?: string;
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
