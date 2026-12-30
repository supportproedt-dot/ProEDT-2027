import type {
  AttendanceRecord,
  Establishment,
  Evaluation,
  HomeworkEntry,
  PublicDoc,
  StickyNote,
} from '../types/proedt';

export const INITIAL_ESTABLISHMENTS: Establishment[] = [];

export function buildDefaultNotes(estId: string, ownerId: string): StickyNote[] {
  return [
    {
      id: 'note-1',
      estId,
      title: '',
      content: '',
      color: 'yellow',
      order: 1,
      ownerId,
    },
  ];
}

export const INITIAL_DOCS: PublicDoc[] = [
  {
    id: 'doc-1-0-0',
    title: 'Documentation 1.0.0',
    description: '1er version du document !',
    category: 'Documentation',
    fileName: 'Documentation_ProEDT.docx',
    fileType: 'DOCX',
    fileSizeLabel: '31 Ko',
    publishedDate: '23/12/2026',
    ownerId: 'admin',
    contentText: [
      'PROEDT 2027 — DOCUMENTATION OFFICIELLE v1.0.0',
      '==============================================',
      '',
      '1. ARCHITECTURE EN 3 ESPACES DISTINCTS',
      '- Accueil ProEDT (/): Présentation institutionnelle, inscription Super Admin et annuaire public.',
      '- Console Super Admin (/console): Création, association, renommage et sauvegarde des bases établissements.',
      '- Portail Établissement (/:slug): Espace quotidien dédié aux élèves, parents, professeurs, vie scolaire et direction.',
      '',
      '2. DÉMARRAGE RAPIDE',
      '- Connectez-vous en Super Admin via Google.',
      '- Créez votre établissement depuis la Console (ex. /college-jean-moulin).',
      '- Personnalisez le nom, la couleur d’accent (#152858) et la visibilité dans l’annuaire public.',
      '',
      '3. MODULES INCLUS',
      '- Accueil & Pense-bête multi-onglets',
      '- Ressources (Emploi du temps, Classes, Groupes, Élèves, Professeurs, Salles, Matières)',
      '- Notes, évaluations et bulletins imprimables',
      '- Vie scolaire (Appels, absences, retards, justificatifs, incidents)',
      '- Cahier de texte & devoirs',
      '- Communication (Actualités, messagerie, menu cantine)',
      '- Support client intégré avec suivi de ticket',
      '',
      'Contact support : support.proedt@ikmail.com',
    ].join('\n'),
  },
];

export const EMPTY_EVALS: Evaluation[] = [];
export const EMPTY_ATTENDANCE: AttendanceRecord[] = [];
export const EMPTY_HOMEWORK: HomeworkEntry[] = [];
