# ProEDT 2027 — Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every unmatched Firestore path is denied read/write.
2. **Establishment Isolation (Master Gate)**: Every subcollection document under `/establishments/{estId}/*` verifies parent existence and that the caller is either the parent `ownerId` or a verified Super Admin (`isAdmin()`).
3. **PII Isolation**:
   - `/establishments/{estId}` stores ONLY public-safe school directory metadata (`name`, `type`, `city`, `postalCode`, `slug`, `academicYear`, `accentColor`, `stats`). No student/teacher emails or personal data.
   - `/users/{userId}` and `/supportTickets/{ticketId}` contain PII (`email`) and are readable ONLY by their owner (`request.auth.uid`) or a verified Super Admin.
   - `/establishments/{estId}/roster/{itemId}` is readable ONLY by the establishment owner or a verified Super Admin.
4. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on update.
5. **Email Verification Gate**: All authenticated write operations require `request.auth.token.email_verified == true`.
6. **Strict Schema & ID Poisoning Guards**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), all strings enforce explicit `.size()` bounds, all arrays enforce `.size() <= MAX`, and all creates enforce `keys().hasAll(...) && keys().hasOnly(...)`.
7. **Terminal State Locking**: Closed support tickets (`status == 'closed'`) cannot be modified except by a verified Super Admin.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Shadow Field Injection on Establishment**: `{ ..., isVerifiedAdmin: true }` → blocked by `hasOnly(...)`.
2. **ID Poisoning on Establishment**: doc ID `'a'.repeat(300)` or `'bad/id$!'` → blocked by `isValidId(estId)`.
3. **Identity Spoofing on Roster Create**: `{ ownerId: 'other-user-uid', ... }` → blocked by `incoming().ownerId == request.auth.uid`.
4. **Unverified Admin Email Spoof**: token `{ email: 'bibollettimeo@gmail.com', email_verified: false }` → blocked by `email_verified == true`.
5. **PII Blanket Read on Support Tickets**: non-owner calling `get` / `list` on `/supportTickets` → blocked by owner/admin check.
6. **PII Blanket Read on User Profile**: User B calling `get` on `/users/userA` → blocked by `isOwner(userId) || isAdmin()`.
7. **Self-Assigned Admin Role**: User B calling `create` on `/admins/userB` → blocked by `isAdmin()` check.
8. **Fake Client Timestamp on Homework**: `{ createdAt: Timestamp(2020-01-01), ... }` → blocked by `createdAt == request.time`.
9. **Immutable Owner Mutation on Schedule Update**: changing `ownerId` during `update` → blocked by `incoming().ownerId == existing().ownerId`.
10. **Value Poisoning on Evaluation Scores**: `scores` array with 500 elements or string `title` > 140 chars → blocked by `isValidEvaluation()`.
11. **Terminal State Override on Closed Ticket**: owner updating a ticket with `existing().status == 'closed'` → blocked by terminal state lock.
12. **Orphan Subcollection Write**: writing `/establishments/nonexistent-id/homework/hw1` → blocked by `exists(/databases/.../establishments/nonexistent-id)`.
