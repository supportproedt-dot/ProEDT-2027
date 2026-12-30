/**
 * Payload-First Security Rule Verification Spec for ProEDT 2027
 * Run with @firebase/rules-unit-testing against the Firestore emulator.
 */
export const dirtyDozenCases = [
  { id: 1, name: 'Shadow field on establishment create', path: 'establishments/test-est', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'ID poisoning on establishment (>128 chars)', path: `establishments/${'a'.repeat(160)}`, expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Identity spoofing on roster create', path: 'establishments/dev/roster/r1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Unverified admin email spoof', path: 'docs/d1', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'PII blanket list on supportTickets', path: 'supportTickets', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'PII read on another user profile', path: 'users/other-uid', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Self-assigned admin role', path: 'admins/attacker-uid', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Fake client timestamp on homework', path: 'establishments/dev/homework/hw1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Immutable ownerId mutation on schedule update', path: 'establishments/dev/schedule/s1', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Value poisoning on evaluation scores (>60)', path: 'establishments/dev/evaluations/e1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Terminal state override on closed support ticket', path: 'supportTickets/t1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Orphan subcollection write without parent', path: 'establishments/missing/homework/hw1', expected: 'PERMISSION_DENIED' },
];
