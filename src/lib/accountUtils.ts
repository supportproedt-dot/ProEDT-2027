import type { RosterItem, RosterKind, UserSpaceRole } from '../types/proedt';

export function isHumanRosterKind(kind: RosterKind): boolean {
  return kind === 'student' || kind === 'teacher' || kind === 'staff';
}

export function defaultSpaceForKind(kind: RosterKind, detail?: string): UserSpaceRole {
  if (kind === 'student') return 'eleve';
  if (kind === 'teacher') return 'prof';
  if (kind === 'staff') {
    const d = (detail || '').toLowerCase();
    if (/vie scolaire|cpe|aed|surveillant/.test(d)) return 'vs';
    if (/directeur|directrice|principal|proviseur|adjoint|admin|chef d/.test(d)) return 'admin';
    return 'personnel';
  }
  return 'eleve';
}

function normalizeSlugPart(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Generates an identifier of the form `p.nom` (+ numeric suffix on duplicates).
 * Example: "Jean-Luc Martin" -> "j.martin", duplicate -> "j.martin2".
 */
export function generateUniqueLogin(
  fullName: string,
  existingLogins: string[],
  firstName?: string,
  lastName?: string
): string {
  const f = normalizeSlugPart(firstName || '');
  const l = normalizeSlugPart(lastName || '');
  let base = 'utilisateur';
  if (f && l) {
    base = `${f.charAt(0)}.${l}`;
  } else {
    const cleaned = fullName.trim().replace(/\s+/g, ' ');
    const parts = cleaned.split(' ').filter(Boolean);
    if (parts.length >= 2) {
      const first = normalizeSlugPart(parts[0]);
      const last = normalizeSlugPart(parts.slice(1).join(''));
      if (first && last) base = `${first.charAt(0)}.${last}`;
      else base = last || first || 'utilisateur';
    } else if (parts.length === 1) {
      base = normalizeSlugPart(parts[0]) || 'utilisateur';
    }
  }
  base = base.slice(0, 48);

  const taken = new Set(existingLogins.map((l) => l.trim().toLowerCase()).filter(Boolean));
  if (!taken.has(base)) return base;

  let n = 2;
  while (taken.has(`${base}${n}`) && n < 9999) {
    n++;
  }
  return `${base}${n}`;
}

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnopqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '!@#$%*?-_';
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

function randomIndex(max: number): number {
  const arr = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/**
 * Generates a cryptographically random password containing uppercase,
 * lowercase, digits, and symbols (ambiguous chars O/0/I/l/1 excluded).
 */
export function generateSecurePassword(length = 12): string {
  const len = Math.max(10, Math.min(24, length));
  const chars = [
    UPPER[randomIndex(UPPER.length)],
    LOWER[randomIndex(LOWER.length)],
    DIGITS[randomIndex(DIGITS.length)],
    SYMBOLS[randomIndex(SYMBOLS.length)],
  ];
  while (chars.length < len) {
    chars.push(ALL_CHARS[randomIndex(ALL_CHARS.length)]);
  }
  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }
  return chars.join('');
}

export function buildAutoAccountFields(
  name: string,
  kind: RosterKind,
  detail: string | undefined,
  existingRoster: RosterItem[],
  excludeId?: string,
  firstName?: string,
  lastName?: string
): {
  accountLogin: string;
  accountPassword: string;
  accountSpace: UserSpaceRole;
  accountActive: boolean;
  accountPasswordUpdatedAt: string;
} {
  const existingLogins = existingRoster
    .filter((r) => !excludeId || r.id !== excludeId)
    .map((r) => r.accountLogin || '')
    .filter(Boolean);
  return {
    accountLogin: generateUniqueLogin(name, existingLogins, firstName, lastName),
    accountPassword: generateSecurePassword(12),
    accountSpace: defaultSpaceForKind(kind, detail),
    accountActive: true,
    accountPasswordUpdatedAt: new Date().toISOString().slice(0, 10),
  };
}
