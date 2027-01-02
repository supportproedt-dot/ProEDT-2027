import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  isSiteAdminEmail,
  OperationType,
} from '../lib/firebase';
import type {
  AttendanceRecord,
  CommItem,
  Establishment,
  EstablishmentSettings,
  Evaluation,
  HomeworkEntry,
  PublicDoc,
  RosterItem,
  ScheduleSlot,
  StickyNote,
  SupportTicket,
  TicketReply,
} from '../types/proedt';
import { mergeEstablishmentSettings } from '../lib/portalUtils';
import { DEFAULT_ACCENT_COLOR, mergeSiteConfig, type SiteConfig } from '../types/siteConfig';

export function sanitizeId(input: string): string {
  const cleaned = input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || `base-${Date.now()}`;
}

export function generateSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

// ------------------------------------------------------------------
// User Profile
// ------------------------------------------------------------------
export async function syncUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
  emailVerified: boolean;
}): Promise<boolean> {
  if (!user.emailVerified || !user.email) return false;
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || user.email.split('@')[0]).slice(0, 120),
        email: user.email.slice(0, 200),
        darkMode: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return false;
    }
    return Boolean(snap.data().darkMode);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserDarkMode(uid: string, darkMode: boolean): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      darkMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Establishments (Public directory + Owner/Admin Console)
// ------------------------------------------------------------------
export async function fetchPublicEstablishments(): Promise<Establishment[]> {
  const path = 'establishments';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Establishment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchManagedEstablishments(
  uid: string,
  email: string | null
): Promise<Establishment[]> {
  const path = 'establishments';
  try {
    const isAdmin = isSiteAdminEmail(email);
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Establishment, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchEstablishmentById(estId: string): Promise<Establishment | null> {
  const safeId = sanitizeId(estId);
  const path = `establishments/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'establishments', safeId));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Establishment, 'id'>) };
    }
  } catch (error) {
    console.warn('fetchEstablishmentById direct lookup fallback:', path, error);
  }
  try {
    const q = query(
      collection(db, 'establishments'),
      where('isPublic', '==', true),
      where('slug', '==', safeId),
      limit(1)
    );
    const listSnap = await getDocs(q);
    if (!listSnap.empty) {
      const d = listSnap.docs[0];
      return { id: d.id, ...(d.data() as Omit<Establishment, 'id'>) };
    }
  } catch (error) {
    console.warn('fetchEstablishmentById slug query fallback:', path, error);
  }
  return null;
}

export async function createEstablishment(
  est: Omit<Establishment, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<Establishment> {
  const id = sanitizeId(est.id || est.slug);
  const path = `establishments/${id}`;
  const payload = {
    slug: id,
    name: est.name.trim().slice(0, 140),
    type: est.type,
    city: est.city.trim().slice(0, 100),
    postalCode: (est.postalCode || '').trim().slice(0, 16),
    academicYear: est.academicYear.trim().slice(0, 20),
    accentColor: est.accentColor && /^#[0-9a-fA-F]{6}$/.test(est.accentColor)
      ? est.accentColor
      : DEFAULT_ACCENT_COLOR,
    isPublic: est.isPublic,
    mode: est.mode,
    ownerId: est.ownerId,
    ownerName: est.ownerName.slice(0, 120),
    stats: est.stats,
    ...(typeof est.lat === 'number' ? { lat: est.lat } : {}),
    ...(typeof est.lng === 'number' ? { lng: est.lng } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'establishments', id), payload);
    return { ...est, id, slug: id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEstablishment(
  estId: string,
  patch: Partial<
    Pick<
      Establishment,
      'name' | 'slug' | 'type' | 'city' | 'postalCode' | 'academicYear' | 'accentColor' | 'isPublic' | 'mode' | 'stats'
    >
  >
): Promise<void> {
  const path = `establishments/${estId}`;
  try {
    await updateDoc(doc(db, 'establishments', estId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEstablishment(estId: string): Promise<void> {
  const path = `establishments/${estId}`;
  const subcollections = [
    'roster',
    'schedule',
    'evaluations',
    'attendance',
    'homework',
    'comms',
    'notes',
    'settings',
  ];
  try {
    for (const sub of subcollections) {
      try {
        const q = sub === 'notes' && auth.currentUser?.uid
          ? query(
              collection(db, path, sub),
              where('ownerId', '==', auth.currentUser.uid),
              limit(200)
            )
          : query(collection(db, path, sub), limit(200));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      } catch {
        // Ignore subcollection read/delete error if empty or restricted
      }
    }
    await deleteDoc(doc(db, 'establishments', estId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}



// ------------------------------------------------------------------
// Portal Subcollection Loaders & Mutations
// ------------------------------------------------------------------
export async function fetchEstablishmentBundle(estId: string): Promise<{
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  evaluations: Evaluation[];
  attendance: AttendanceRecord[];
  homework: HomeworkEntry[];
  comms: CommItem[];
  notes: StickyNote[];
}> {
  const base = `establishments/${estId}`;
  try {
    const [rosterS, schedS, evalS, attS, hwS, commsS, notesS] = await Promise.all([
      getDocs(query(collection(db, base, 'roster'), limit(150))),
      getDocs(query(collection(db, base, 'schedule'), limit(120))),
      getDocs(query(collection(db, base, 'evaluations'), limit(80))),
      getDocs(query(collection(db, base, 'attendance'), limit(100))),
      getDocs(query(collection(db, base, 'homework'), limit(100))),
      getDocs(query(collection(db, base, 'comms'), limit(100))),
      getDocs(
        query(
          collection(db, base, 'notes'),
          where('ownerId', '==', auth.currentUser?.uid || ''),
          limit(20)
        )
      ),
    ]);
    return {
      roster: rosterS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RosterItem, 'id'>) })),
      schedule: schedS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ScheduleSlot, 'id'>) })),
      evaluations: evalS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Evaluation, 'id'>) })),
      attendance: attS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })),
      homework: hwS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HomeworkEntry, 'id'>) })),
      comms: commsS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommItem, 'id'>) })),
      notes: notesS.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StickyNote, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, base);
  }
}

export async function saveRosterItem(
  estId: string,
  item: Omit<RosterItem, 'id'> & { id?: string },
  isUpdate = false
): Promise<RosterItem> {
  const id = item.id || generateSafeDocId(item.kind);
  const path = `establishments/${estId}/roster/${id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'roster', id);
    const validSpaces = ['admin', 'prof', 'vs', 'personnel', 'eleve', 'parent'];
    const payload: Record<string, unknown> = {
      kind: item.kind,
      name: item.name.trim().slice(0, 140),
      code: (item.code || '').slice(0, 40),
      className: (item.className || '').slice(0, 60),
      detail: (item.detail || '').slice(0, 240),
      email: (item.email || '').slice(0, 200),
      capacity: item.capacity ?? 0,
      average: item.average ?? 0,
      birthDate: (item.birthDate || '').slice(0, 20),
      defaultRoom: (item.defaultRoom || '').slice(0, 60),
      studentBookable: Boolean(item.studentBookable),
      subjectColor: (item.subjectColor || '').slice(0, 20),
      updatedAt: serverTimestamp(),
    };
    if (typeof item.firstName === 'string') {
      payload.firstName = item.firstName.trim().slice(0, 80);
    }
    if (typeof item.lastName === 'string') {
      payload.lastName = item.lastName.trim().slice(0, 80);
    }
    if (typeof item.regime === 'string') {
      payload.regime = item.regime.trim().slice(0, 60);
    }
    if (typeof item.subject === 'string') {
      payload.subject = item.subject.trim().slice(0, 80);
    }
    if (Array.isArray(item.memberIds)) {
      payload.memberIds = Array.from(
        new Set(item.memberIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
      ).slice(0, 60);
    }
    if (typeof item.accountLogin === 'string') {
      payload.accountLogin = item.accountLogin.slice(0, 60);
    }
    if (typeof item.accountPassword === 'string') {
      payload.accountPassword = item.accountPassword.slice(0, 120);
    }
    if (item.accountSpace && validSpaces.includes(item.accountSpace)) {
      payload.accountSpace = item.accountSpace;
    }
    if (typeof item.accountActive === 'boolean') {
      payload.accountActive = item.accountActive;
    }
    if (typeof item.accountPasswordUpdatedAt === 'string') {
      payload.accountPasswordUpdatedAt = item.accountPasswordUpdatedAt.slice(0, 30);
    }
    if (isUpdate) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, {
        ...payload,
        estId,
        ownerId: item.ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return { ...item, id, estId };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeSubDoc(estId: string, sub: string, id: string): Promise<void> {
  const path = `establishments/${estId}/${sub}/${id}`;
  try {
    await deleteDoc(doc(db, 'establishments', estId, sub, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveScheduleSlot(
  estId: string,
  slot: Omit<ScheduleSlot, 'id'> & { id?: string },
  isUpdate = false
): Promise<ScheduleSlot> {
  const id = slot.id || generateSafeDocId('slot');
  const path = `establishments/${estId}/schedule/${id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'schedule', id);
    const cancelledDates = (slot.cancelledDates || []).slice(0, 80);
    const studentIds = Array.from(
      new Set((slot.studentIds || []).filter((x): x is string => typeof x === 'string' && x.trim().length > 0))
    ).slice(0, 60);
    const common = {
      day: slot.day,
      startTime: slot.startTime.slice(0, 10),
      endTime: slot.endTime.slice(0, 10),
      subject: slot.subject.slice(0, 100),
      className: slot.className.slice(0, 60),
      studentIds,
      teacherName: slot.teacherName.slice(0, 120),
      roomName: slot.roomName.slice(0, 60),
      status: slot.status,
      weekType: slot.weekType || 'AB',
      isExceptional: Boolean(slot.isExceptional),
      exceptionDate: (slot.exceptionDate || '').slice(0, 20),
      cancelledDates,
      color: (slot.color || '').slice(0, 20),
      note: (slot.note || '').slice(0, 300),
      replacementTeacher: (slot.replacementTeacher || '').slice(0, 120),
      replacementRoom: (slot.replacementRoom || '').slice(0, 60),
      updatedAt: serverTimestamp(),
    };
    if (isUpdate) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ...common,
        estId,
        ownerId: slot.ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return {
      ...slot,
      id,
      estId,
      weekType: slot.weekType || 'AB',
      isExceptional: Boolean(slot.isExceptional),
      exceptionDate: slot.exceptionDate || '',
      cancelledDates,
      studentIds,
    };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveEvaluation(
  estId: string,
  ev: Omit<Evaluation, 'id'> & { id?: string },
  isUpdate = false
): Promise<Evaluation> {
  const id = ev.id || generateSafeDocId('eval');
  const path = `establishments/${estId}/evaluations/${id}`;
  const trimmedScores = (ev.scores || []).slice(0, 60);
  try {
    const ref = doc(db, 'establishments', estId, 'evaluations', id);
    const common = {
      title: ev.title.slice(0, 140),
      subject: ev.subject.slice(0, 100),
      className: ev.className.slice(0, 60),
      period: ev.period,
      date: ev.date.slice(0, 20),
      coefficient: ev.coefficient,
      maxScore: ev.maxScore,
      isOptional: Boolean(ev.isOptional),
      comment: (ev.comment || '').slice(0, 1000),
      average: ev.average ?? 0,
      gradesCount: ev.gradesCount ?? trimmedScores.length,
      scores: trimmedScores,
      updatedAt: serverTimestamp(),
    };
    if (isUpdate) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ...common,
        estId,
        ownerId: ev.ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return { ...ev, id, estId, scores: trimmedScores };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveAttendance(
  estId: string,
  rec: Omit<AttendanceRecord, 'id'> & { id?: string },
  isUpdate = false
): Promise<AttendanceRecord> {
  const id = rec.id || generateSafeDocId('att');
  const path = `establishments/${estId}/attendance/${id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'attendance', id);
    const common = {
      studentName: rec.studentName.slice(0, 120),
      className: rec.className.slice(0, 60),
      type: rec.type,
      status: rec.status || rec.type,
      date: rec.date.slice(0, 20),
      sessionDateIso: (rec.sessionDateIso || '').slice(0, 20),
      slot: rec.slot.slice(0, 20),
      reason: (rec.reason || '').slice(0, 300),
      observation: (rec.observation || '').slice(0, 500),
      minutesLate: typeof rec.minutesLate === 'number' ? rec.minutesLate : 0,
      flags: (rec.flags || []).slice(0, 12),
      teacherName: (rec.teacherName || '').slice(0, 120),
      subject: (rec.subject || '').slice(0, 100),
      justified: rec.justified,
      updatedAt: serverTimestamp(),
    };
    if (isUpdate) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ...common,
        estId,
        ownerId: rec.ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return { ...rec, id, estId };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveHomework(
  estId: string,
  hw: Omit<HomeworkEntry, 'id'> & { id?: string },
  isUpdate = false
): Promise<HomeworkEntry> {
  const id = hw.id || generateSafeDocId('hw');
  const path = `establishments/${estId}/homework/${id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'homework', id);
    if (isUpdate) {
      await updateDoc(ref, {
        className: hw.className.slice(0, 60),
        subject: hw.subject.slice(0, 100),
        title: hw.title.slice(0, 160),
        description: hw.description.slice(0, 2000),
        dueDate: hw.dueDate.slice(0, 20),
        teacherName: hw.teacherName.slice(0, 120),
        done: hw.done,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        estId,
        className: hw.className.slice(0, 60),
        subject: hw.subject.slice(0, 100),
        title: hw.title.slice(0, 160),
        description: hw.description.slice(0, 2000),
        dueDate: hw.dueDate.slice(0, 20),
        teacherName: hw.teacherName.slice(0, 120),
        done: hw.done,
        ownerId: hw.ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...hw, id, estId };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveCommItem(
  estId: string,
  item: Omit<CommItem, 'id'> & { id?: string },
  isUpdate = false
): Promise<CommItem> {
  const id = item.id || generateSafeDocId(item.kind);
  const path = `establishments/${estId}/comms/${id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'comms', id);
    const common = {
      kind: item.kind,
      title: item.title.slice(0, 160),
      body: item.body.slice(0, 2000),
      authorName: item.authorName.slice(0, 120),
      target: (item.target || '').slice(0, 120),
      dateLabel: (item.dateLabel || '').slice(0, 60),
      metaJson: (item.metaJson || '').slice(0, 20000),
      updatedAt: serverTimestamp(),
    };
    if (isUpdate) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ...common,
        estId,
        ownerId: item.ownerId,
        createdAt: serverTimestamp(),
      });
    }
    return { ...item, id, estId };
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchEstablishmentSettings(
  estId: string
): Promise<EstablishmentSettings | null> {
  const path = `establishments/${estId}/settings/main`;
  try {
    const snap = await getDoc(doc(db, 'establishments', estId, 'settings', 'main'));
    if (!snap.exists()) return null;
    const raw = snap.data().settingsJson;
    if (typeof raw === 'string' && raw.length > 0) {
      return mergeEstablishmentSettings(JSON.parse(raw) as Partial<EstablishmentSettings>);
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveEstablishmentSettings(
  estId: string,
  settings: EstablishmentSettings,
  updatedBy: string
): Promise<void> {
  const path = `establishments/${estId}/settings/main`;
  try {
    const json = JSON.stringify(settings).slice(0, 29500);
    await setDoc(doc(db, 'establishments', estId, 'settings', 'main'), {
      estId,
      settingsJson: json,
      updatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveStickyNote(
  estId: string,
  note: StickyNote,
  isNew = false
): Promise<void> {
  const path = `establishments/${estId}/notes/${note.id}`;
  try {
    const ref = doc(db, 'establishments', estId, 'notes', note.id);
    if (isNew) {
      await setDoc(ref, {
        estId,
        title: note.title.slice(0, 80),
        content: note.content.slice(0, 2000),
        color: note.color,
        order: note.order,
        ownerId: note.ownerId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: note.title.slice(0, 80),
        content: note.content.slice(0, 2000),
        color: note.color,
        order: note.order,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Public Documentation
// ------------------------------------------------------------------
export async function fetchPublicDocs(): Promise<PublicDoc[]> {
  const path = 'docs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PublicDoc, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function savePublicDoc(
  docData: Omit<PublicDoc, 'id'> & { id?: string }
): Promise<PublicDoc> {
  const id = docData.id || generateSafeDocId('doc');
  const path = `docs/${id}`;
  try {
    await setDoc(doc(db, 'docs', id), {
      title: docData.title.slice(0, 140),
      description: docData.description.slice(0, 1000),
      category: docData.category.slice(0, 60),
      fileName: docData.fileName.slice(0, 120),
      fileType: docData.fileType,
      fileSizeLabel: docData.fileSizeLabel.slice(0, 30),
      publishedDate: docData.publishedDate.slice(0, 20),
      contentText: docData.contentText.slice(0, 8000),
      ownerId: docData.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...docData, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// ------------------------------------------------------------------
// Support Tickets
// ------------------------------------------------------------------
export async function createSupportTicket(
  ticket: Omit<SupportTicket, 'id' | 'ticketCode' | 'status'>
): Promise<SupportTicket> {
  const code = `EDT-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Date.now().toString(36).slice(-4).toUpperCase()}`;
  const id = generateSafeDocId('tkt');
  const path = `supportTickets/${id}`;
  try {
    await setDoc(doc(db, 'supportTickets', id), {
      ticketCode: code,
      firstName: ticket.firstName.trim().slice(0, 80),
      lastName: ticket.lastName.trim().slice(0, 80),
      email: ticket.email.trim().slice(0, 200),
      category: ticket.category.slice(0, 80),
      subject: ticket.subject.trim().slice(0, 200),
      message: ticket.message.trim().slice(0, 10000),
      status: 'open',
      ownerId: ticket.ownerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...ticket, id, ticketCode: code, status: 'open' };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchSupportTickets(
  uid: string,
  email: string | null
): Promise<SupportTicket[]> {
  const path = 'supportTickets';
  try {
    const isAdmin = isSiteAdminEmail(email);
    const q = isAdmin
      ? query(collection(db, path), limit(50))
      : query(collection(db, path), where('ownerId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTicketReplies(ticketId: string): Promise<TicketReply[]> {
  const path = `supportTickets/${ticketId}/replies`;
  try {
    const snap = await getDocs(query(collection(db, 'supportTickets', ticketId, 'replies'), limit(50)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TicketReply, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addTicketReply(
  ticketId: string,
  reply: Omit<TicketReply, 'id'>
): Promise<TicketReply> {
  const id = generateSafeDocId('rep');
  const path = `supportTickets/${ticketId}/replies/${id}`;
  try {
    await setDoc(doc(db, 'supportTickets', ticketId, 'replies', id), {
      authorName: reply.authorName.slice(0, 120),
      authorId: reply.authorId,
      isSupport: reply.isSupport,
      body: reply.body.slice(0, 5000),
      createdAt: serverTimestamp(),
    });
    return { ...reply, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTicketStatus(
  ticketId: string,
  status: SupportTicket['status']
): Promise<void> {
  const path = `supportTickets/${ticketId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ------------------------------------------------------------------
// Global Site Customization (siteConfig/main)
// ------------------------------------------------------------------
export async function fetchSiteConfig(): Promise<SiteConfig | null> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (!snap.exists()) return null;
    const d = snap.data();
    let parsedPages: SiteConfig['pages'] | undefined;
    if (typeof d.pagesJson === 'string' && d.pagesJson.trim()) {
      try {
        parsedPages = JSON.parse(d.pagesJson) as SiteConfig['pages'];
      } catch {
        parsedPages = undefined;
      }
    }
    return mergeSiteConfig({
      accentColor: d.accentColor,
      logoUrl: d.logoUrl,
      siteName: d.siteName,
      siteSubtitle: d.siteSubtitle,
      siteVersion: d.siteVersion,
      creatorName: d.creatorName,
      publicHost: d.publicHost,
      supportEmail: d.supportEmail,
      footerTagline: d.footerTagline,
      showFloatingSupport: d.showFloatingSupport,
      pages: parsedPages,
    });
  } catch (error) {
    console.warn('fetchSiteConfig fallback:', error);
    return null;
  }
}

export async function saveSiteConfig(config: SiteConfig, updatedBy: string): Promise<void> {
  const path = 'siteConfig/main';
  const safeAccent = /^#[0-9a-fA-F]{6}$/.test(config.accentColor)
    ? config.accentColor
    : DEFAULT_ACCENT_COLOR;
  const pagesJson = JSON.stringify(config.pages).slice(0, 30000);
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), {
      accentColor: safeAccent,
      logoUrl: (config.logoUrl || '').slice(0, 200000),
      siteName: (config.siteName || 'ProEDT 2027').trim().slice(0, 100),
      siteSubtitle: (config.siteSubtitle || '').trim().slice(0, 120),
      siteVersion: (config.siteVersion || '').trim().slice(0, 30),
      creatorName: (config.creatorName || '').trim().slice(0, 100),
      publicHost: (config.publicHost || '').trim().slice(0, 120),
      supportEmail: (config.supportEmail || '').trim().slice(0, 200),
      footerTagline: (config.footerTagline || '').trim().slice(0, 160),
      showFloatingSupport: Boolean(config.showFloatingSupport),
      pagesJson,
      updatedBy,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
