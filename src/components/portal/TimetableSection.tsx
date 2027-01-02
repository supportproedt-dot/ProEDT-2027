import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCopy,
  ClipboardPaste,
  Copy,
  Info,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  Establishment,
  EstablishmentSettings,
  RosterItem,
  ScheduleSlot,
  SchoolDay,
  SlotStatus,
  UserSpaceRole,
  WeekType,
} from '../../types/proedt';
import {
  DEFAULT_BREAK_LINES,
  DURATION_PRESETS,
  autoPickRoomSmart,
  buildSelectableWeeks,
  computeDurationMinutes,
  formatSchoolWeekCode,
  formatTeacherInitials,
  getActiveSchoolDays,
  getDefaultSchoolYearStart,
  getIsoWeekRange,
  getSchoolDayFromIsoDate,
  getSchoolWeekNumber,
  getSchoolWeekParity,
  getSuggestedTeachersForSlot,
  getTodayIso,
  isSlotCancelledOnDate,
  isTeacherBusyAtSlot,
  isWednesdayAfternoon,
  minutesToTime,
  shiftIsoDate,
  timeToMinutes,
} from '../../lib/portalUtils';
import { ManagedSelect } from './ManagedSelect';
import { ImportExportBar } from './ImportExportBar';
import { StudentPicker } from './StudentPicker';
import {
  exportCsv,
  exportJson,
  parseCsvRecords,
  pickField,
} from '../../lib/importExport';

type FilterMode = 'class' | 'teacher' | 'room' | 'staff' | 'student';

interface ContextMenuState {
  x: number;
  y: number;
  slot?: ScheduleSlot;
  day: SchoolDay;
  startTime: string;
  endTime: string;
  weekType?: WeekType;
}

interface PrintOptions {
  title: string;
  orientation: 'landscape' | 'portrait';
  format: 'A4' | 'A3';
  weekMode: 'AB' | 'A' | 'B';
  showRooms: boolean;
  showInitials: boolean;
  showLegend: boolean;
  colorMode: 'color' | 'bw';
}

const STATUS_LABELS: Record<SlotStatus, string> = {
  normal: 'Maintenu',
  cancelled: 'Annulé',
  replaced: 'Remplacé',
  room_changed: 'Salle modifiée',
};

const SUBJECT_COLOR_FALLBACK = '#152858';

function isLightHex(hex: string): boolean {
  const clean = (hex || '').trim().replace(/^#/, '');
  let r = 21;
  let g = 40;
  let b = 88;
  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16) || 0;
    g = parseInt(clean[1] + clean[1], 16) || 0;
    b = parseInt(clean[2] + clean[2], 16) || 0;
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16) || 0;
    g = parseInt(clean.slice(2, 4), 16) || 0;
    b = parseInt(clean.slice(4, 6), 16) || 0;
  }
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.62;
}

function isLunchSlot(ts: { label?: string; start: string; end: string }): boolean {
  const lbl = (ts.label || '').toLowerCase();
  return /pause|midi|repas|m[eé]ridienne|d[eé]jeuner|cantine/.test(lbl);
}

function getSlotKey(day: SchoolDay, start: string) {
  return `${day}__${start}`;
}

export function TimetableSection({
  est,
  roster,
  schedule,
  settings,
  activeRole,
  currentTeacherName,
  canEditEdt,
  canEditOwnOnly,
  onSaveSlot,
  onDeleteSlot,
  onOpenImportTab,
}: {
  est: Establishment;
  roster: RosterItem[];
  schedule: ScheduleSlot[];
  settings: EstablishmentSettings;
  activeRole: UserSpaceRole;
  currentTeacherName: string;
  canEditEdt: boolean;
  canEditOwnOnly: boolean;
  onSaveSlot: (
    slot: Omit<ScheduleSlot, 'id' | 'estId' | 'ownerId'> & { id?: string },
    isUpdate: boolean
  ) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
  onOpenImportTab?: (text: string, file: File) => void;
}) {
  const classes = useMemo(() => roster.filter((r) => r.kind === 'class'), [roster]);
  const groups = useMemo(
    () =>
      roster
        .filter((r) => r.kind === 'group')
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [roster]
  );
  const teachers = useMemo(() => roster.filter((r) => r.kind === 'teacher'), [roster]);
  const staffMembers = useMemo(
    () =>
      roster
        .filter((r) => r.kind === 'staff')
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [roster]
  );
  const students = useMemo(
    () =>
      roster
        .filter((r) => r.kind === 'student')
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [roster]
  );
  const studentById = useMemo(() => {
    const map = new Map<string, RosterItem>();
    for (const s of students) map.set(s.id, s);
    return map;
  }, [students]);
  const groupByName = useMemo(() => {
    const map = new Map<string, RosterItem>();
    for (const g of groups) {
      const k = (g.name || '').trim().toLowerCase();
      if (k) map.set(k, g);
    }
    return map;
  }, [groups]);
  const rooms = useMemo(() => roster.filter((r) => r.kind === 'room'), [roster]);
  const subjects = useMemo(() => roster.filter((r) => r.kind === 'subject'), [roster]);

  const studentClassFilterOptions = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      const c = (s.className || '').trim();
      if (c) set.add(c);
    });
    classes.forEach((c) => {
      const n = c.name.trim();
      if (n) set.add(n);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [students, classes]);

  const subjectColorMap = useMemo(() => {
    const map = new Map<string, string>();
    subjects.forEach((s) => {
      if (s.subjectColor) map.set(s.name.toLowerCase(), s.subjectColor);
    });
    return map;
  }, [subjects]);

  const todayIso = useMemo(() => getTodayIso(), []);
  const schoolYearStart = useMemo(
    () => settings.schoolYearStartDate || getDefaultSchoolYearStart(est.academicYear),
    [settings.schoolYearStartDate, est.academicYear]
  );
  const currentSchoolParity = useMemo(
    () => getSchoolWeekParity(todayIso, schoolYearStart, est.academicYear),
    [todayIso, schoolYearStart, est.academicYear]
  );
  const userPickedModeRef = useRef(false);
  const [filterMode, setFilterMode] = useState<FilterMode>('class');
  const [filterValue, setFilterValue] = useState<string>(classes[0]?.name || '');
  const [studentClassFilter, setStudentClassFilter] = useState<string>('');

  const filteredStudentsList = useMemo(() => {
    if (!studentClassFilter) return students;
    const target = studentClassFilter.trim().toLowerCase();
    return students.filter((s) => (s.className || '').trim().toLowerCase() === target);
  }, [students, studentClassFilter]);

  const selectedStudent = useMemo(
    () =>
      filterMode === 'student'
        ? students.find((s) => s.id === filterValue || s.name === filterValue) || null
        : null,
    [filterMode, filterValue, students]
  );

  const selectedStaff = useMemo(
    () =>
      filterMode === 'staff'
        ? staffMembers.find((s) => s.id === filterValue || s.name === filterValue) || null
        : null,
    [filterMode, filterValue, staffMembers]
  );
  const [weekMode, setWeekMode] = useState<'AB' | 'A' | 'B'>(() =>
    getSchoolWeekParity(
      getTodayIso(),
      settings.schoolYearStartDate || getDefaultSchoolYearStart(est.academicYear),
      est.academicYear
    )
  );
  const [refDateIso, setRefDateIso] = useState<string>(() => getTodayIso());
  const [showInitials, setShowInitials] = useState<boolean>(settings.showTeacherInitials);
  const [showRooms, setShowRooms] = useState<boolean>(true);

  const [selectedSlot, setSelectedSlot] = useState<ScheduleSlot | null>(null);
  const [selectedEmptyCell, setSelectedEmptyCell] = useState<{
    day: SchoolDay;
    startTime: string;
    endTime: string;
    weekType: WeekType;
  } | null>(null);

  const [infoSlot, setInfoSlot] = useState<ScheduleSlot | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [clipboardSlot, setClipboardSlot] = useState<ScheduleSlot | null>(null);

  // Edit / Create modal
  const [slotModal, setSlotModal] = useState<Partial<ScheduleSlot> | null>(null);
  const [slotIsEdit, setSlotIsEdit] = useState(false);
  const [showDetachedPicker, setShowDetachedPicker] = useState(false);
  const [cancelDateInput, setCancelDateInput] = useState<string>(getTodayIso());
  const [autoRoomHint, setAutoRoomHint] = useState<{
    text: string;
    isFallback: boolean;
  } | null>(null);

  // Interactive mouse resize state
  const [resizing, setResizing] = useState<{
    slot: ScheduleSlot;
    startY: number;
    origDuration: number;
    previewEnd: string;
    previewMinutes: number;
  } | null>(null);
  const resizingRef = useRef<typeof resizing>(null);
  resizingRef.current = resizing;

  const activeDays = useMemo(() => getActiveSchoolDays(settings), [settings]);

  const activeBreakLines = useMemo(() => {
    const raw = Array.isArray(settings.breakLines) ? settings.breakLines : DEFAULT_BREAK_LINES;
    return raw
      .filter((b) => b.enabled && /^\d{2}:\d{2}$/.test(b.time))
      .slice()
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [settings.breakLines]);

  const formatDurationCompact = (minutes: number): string => {
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (!resizing) return;
    const onMove = (e: MouseEvent) => {
      const cur = resizingRef.current;
      if (!cur) return;
      const dy = e.clientY - cur.startY;
      // 72px = locked course row height ≈ 55 minutes
      const deltaMinutes = Math.round(((dy / 72) * 55) / 15) * 15;
      let nextDur = Math.max(30, Math.min(240, cur.origDuration + deltaMinutes));
      const startMin = timeToMinutes(cur.slot.startTime);
      let candidateEnd = startMin + nextDur;
      // Snap cleanly to any slot end within 10 min
      const snapTarget = timeSlots.find(
        (ts) => Math.abs(timeToMinutes(ts.end) - candidateEnd) <= 10 && timeToMinutes(ts.end) - startMin >= 30
      );
      if (snapTarget) {
        candidateEnd = timeToMinutes(snapTarget.end);
        nextDur = candidateEnd - startMin;
      }
      setResizing({
        ...cur,
        previewEnd: minutesToTime(candidateEnd),
        previewMinutes: nextDur,
      });
    };
    const onUp = async () => {
      const cur = resizingRef.current;
      setResizing(null);
      if (!cur) return;
      if (cur.previewEnd && cur.previewEnd !== cur.slot.endTime) {
        await onSaveSlot(
          {
            day: cur.slot.day,
            startTime: cur.slot.startTime,
            endTime: cur.previewEnd,
            subject: cur.slot.subject,
            className: cur.slot.className,
            teacherName: cur.slot.teacherName,
            roomName: cur.slot.roomName,
            status: cur.slot.status,
            weekType: cur.slot.weekType || 'AB',
            isExceptional: Boolean(cur.slot.isExceptional),
            exceptionDate: cur.slot.exceptionDate,
            cancelledDates: cur.slot.cancelledDates || [],
            color: cur.slot.color || '',
            note: cur.slot.note || '',
            replacementTeacher: cur.slot.replacementTeacher || '',
            replacementRoom: cur.slot.replacementRoom || '',
            studentIds: cur.slot.studentIds || [],
            id: cur.slot.id,
          },
          true
        );
      }
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [Boolean(resizing)]);

  const handleQuickWeekType = async (slot: ScheduleSlot, nextType: WeekType) => {
    if ((slot.weekType || 'AB') === nextType) return;
    await onSaveSlot(
      {
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subject: slot.subject,
        className: slot.className,
        teacherName: slot.teacherName,
        roomName: slot.roomName,
        status: slot.status,
        weekType: nextType,
        isExceptional: Boolean(slot.isExceptional),
        exceptionDate: slot.exceptionDate,
        cancelledDates: slot.cancelledDates || [],
        color: slot.color || '',
        note: slot.note || '',
        replacementTeacher: slot.replacementTeacher || '',
        replacementRoom: slot.replacementRoom || '',
        studentIds: slot.studentIds || [],
        id: slot.id,
      },
      true
    );
  };

  // Print modal
  const [printOpen, setPrintOpen] = useState(false);
  const [printActive, setPrintActive] = useState(false);
  const [printOpts, setPrintOpts] = useState<PrintOptions>({
    title: '',
    orientation: 'landscape',
    format: 'A4',
    weekMode: 'AB',
    showRooms: true,
    showInitials: settings.showTeacherInitials,
    showLegend: false,
    colorMode: 'color',
  });

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowInitials(settings.showTeacherInitials);
  }, [settings.showTeacherInitials]);

  // Automatically stay on the current school week's parity (Semaine 1 rentrée = A)
  // after page load/refresh until the user explicitly selects another week or annual mode.
  useEffect(() => {
    if (!userPickedModeRef.current) {
      setWeekMode(currentSchoolParity);
    }
  }, [currentSchoolParity]);

  const currentWeekRange = useMemo(() => getIsoWeekRange(todayIso), [todayIso]);
  const activeWeekRange = useMemo(() => getIsoWeekRange(refDateIso), [refDateIso]);
  const isOnCurrentWeek = Boolean(
    currentWeekRange && activeWeekRange && currentWeekRange.startIso === activeWeekRange.startIso
  );

  const selectableWeeks = useMemo(() => {
    const base = buildSelectableWeeks(
      todayIso,
      currentSchoolParity,
      36,
      40,
      schoolYearStart,
      est.academicYear
    );
    if (activeWeekRange && !base.some((w) => w.mondayIso === activeWeekRange.startIso)) {
      const wn = getSchoolWeekNumber(activeWeekRange.startIso, schoolYearStart, est.academicYear);
      const parity = getSchoolWeekParity(activeWeekRange.startIso, schoolYearStart, est.academicYear);
      const dMon = new Date(`${activeWeekRange.startIso}T12:00:00`);
      const dFri = new Date(`${activeWeekRange.endIso}T12:00:00`);
      const fmtShort = (d: Date) =>
        d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
      const custom = {
        mondayIso: activeWeekRange.startIso,
        fridayIso: activeWeekRange.endIso,
        weekNumber: wn,
        parity,
        label: `${formatSchoolWeekCode(wn)} · ${fmtShort(dMon)} – ${fmtShort(dFri)} ${dMon.getFullYear()} (${parity})`,
        isCurrent: false,
      };
      return [...base, custom].sort((a, b) => a.mondayIso.localeCompare(b.mondayIso));
    }
    return base;
  }, [todayIso, currentSchoolParity, schoolYearStart, est.academicYear, activeWeekRange]);

  const goToWeek = (targetIso: string) => {
    userPickedModeRef.current = true;
    setRefDateIso(targetIso);
    const parity = getSchoolWeekParity(targetIso, schoolYearStart, est.academicYear);
    setWeekMode(parity);
  };

  const goToPreviousWeek = () => {
    const base = activeWeekRange?.startIso || refDateIso;
    goToWeek(shiftIsoDate(base, -7));
  };

  const goToNextWeek = () => {
    const base = activeWeekRange?.startIso || refDateIso;
    goToWeek(shiftIsoDate(base, 7));
  };

  const goToCurrentWeek = () => {
    userPickedModeRef.current = true;
    setRefDateIso(todayIso);
    setWeekMode(currentSchoolParity);
  };

  useEffect(() => {
    if (filterMode === 'class' && !filterValue && classes.length > 0) {
      setFilterValue(classes[0].name);
    } else if (filterMode === 'teacher' && !filterValue && teachers.length > 0) {
      setFilterValue(teachers[0].name);
    } else if (filterMode === 'room' && !filterValue && rooms.length > 0) {
      setFilterValue(rooms[0].name);
    } else if (filterMode === 'staff' && !filterValue && staffMembers.length > 0) {
      setFilterValue(staffMembers[0].name);
    } else if (filterMode === 'student' && !filterValue && filteredStudentsList.length > 0) {
      setFilterValue(filteredStudentsList[0].id);
    }
  }, [filterMode, filterValue, classes, teachers, rooms, staffMembers, filteredStudentsList]);

  // Close context menu on outside click / Esc
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setContextMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
        setInfoSlot(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const canModifySlot = (slot?: ScheduleSlot) => {
    if (!canEditEdt) return false;
    if (!canEditOwnOnly) return true;
    if (!slot) return true;
    return (
      !currentTeacherName ||
      slot.teacherName.toLowerCase() === currentTeacherName.toLowerCase()
    );
  };

  // Filtered slots based on mode & value
  const activeWeekFilter = printActive ? printOpts.weekMode : weekMode;

  const filteredSlots = useMemo(() => {
    const weekRange = getIsoWeekRange(refDateIso);
    const norm = (v?: string) => (v || '').trim().toLowerCase();
    const targetClassNorm = filterMode === 'class' ? norm(filterValue) : '';
    const classGroupNames =
      filterMode === 'class' && targetClassNorm
        ? new Set(
            groups
              .filter((g) => {
                if (norm(g.className) === targetClassNorm) return true;
                return (g.memberIds || []).some(
                  (sid) => norm(studentById.get(sid)?.className) === targetClassNorm
                );
              })
              .map((g) => norm(g.name))
          )
        : null;
    const studentGroupNames =
      filterMode === 'student' && selectedStudent
        ? new Set(
            groups
              .filter((g) => (g.memberIds || []).includes(selectedStudent.id))
              .map((g) => norm(g.name))
          )
        : null;
    return schedule.filter((s) => {
      if (filterMode === 'class' && targetClassNorm) {
        const sClassNorm = norm(s.className);
        const matchesClass = sClassNorm === targetClassNorm;
        const matchesGroup = Boolean(classGroupNames && classGroupNames.has(sClassNorm));
        const matchesDetached = (s.studentIds || []).some(
          (sid) => norm(studentById.get(sid)?.className) === targetClassNorm
        );
        if (!matchesClass && !matchesGroup && !matchesDetached) return false;
      }
      if (filterMode === 'teacher' && filterValue && norm(s.teacherName) !== norm(filterValue)) {
        return false;
      }
      if (filterMode === 'room' && filterValue && norm(s.roomName) !== norm(filterValue)) {
        return false;
      }
      if (filterMode === 'staff') {
        const targetName = selectedStaff?.name || filterValue;
        if (!targetName || norm(s.teacherName) !== norm(targetName)) return false;
      }
      if (filterMode === 'student') {
        if (!selectedStudent) return false;
        const stClass = norm(selectedStudent.className);
        const matchesClass = Boolean(stClass && norm(s.className) === stClass);
        const matchesDetached = Boolean((s.studentIds || []).includes(selectedStudent.id));
        const matchesGroup = Boolean(studentGroupNames && studentGroupNames.has(norm(s.className)));
        if (!matchesClass && !matchesDetached && !matchesGroup) return false;
      }

      const wt = s.weekType || 'AB';
      if (activeWeekFilter === 'AB') {
        // Annual mode: ONLY recurring annual courses (NO exceptional courses)
        if (s.isExceptional) return false;
        return true;
      }

      // Week mode (A or B): ONLY selected week + matching exceptional courses
      if (s.isExceptional) {
        if (s.exceptionDate && weekRange) {
          return s.exceptionDate >= weekRange.startIso && s.exceptionDate <= weekRange.endIso;
        }
        return wt === 'AB' || wt === activeWeekFilter;
      }
      if (activeWeekFilter === 'A' && wt === 'B') return false;
      if (activeWeekFilter === 'B' && wt === 'A') return false;
      return true;
    });
  }, [schedule, groups, studentById, filterMode, filterValue, selectedStaff, selectedStudent, activeWeekFilter, refDateIso]);

  const timeSlots = useMemo(() => {
    return [...settings.timeSlots].sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
    );
  }, [settings.timeSlots]);

  // Index slots into grid cells
  const cellSlotsMap = useMemo(() => {
    const map = new Map<string, ScheduleSlot[]>();
    for (const s of filteredSlots) {
      // Match to closest configured time slot by start time
      const sMin = timeToMinutes(s.startTime);
      let targetStart = s.startTime;
      const exact = timeSlots.find((ts) => ts.start === s.startTime);
      if (exact) {
        targetStart = exact.start;
      } else {
        const inside = timeSlots.find(
          (ts) => sMin >= timeToMinutes(ts.start) && sMin < timeToMinutes(ts.end)
        );
        if (inside) targetStart = inside.start;
      }
      const key = getSlotKey(s.day, targetStart);
      const list = map.get(key) || [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [filteredSlots, timeSlots]);

  const applySmartRoom = (draft: Partial<ScheduleSlot>) => {
    const res = autoPickRoomSmart({
      subjectName: draft.subject || '',
      teacherName: draft.teacherName || '',
      day: (draft.day as SchoolDay) || 'Lundi',
      startTime: draft.startTime || '08:00',
      endTime: draft.endTime || '08:55',
      weekType: (draft.weekType as WeekType) || 'AB',
      roster,
      schedule,
      excludeSlotId: draft.id,
      exceptionDate: draft.isExceptional ? draft.exceptionDate : undefined,
    });
    if (res.conflictLabel) {
      setAutoRoomHint({ text: res.conflictLabel, isFallback: true });
    } else if (res.source === 'subject') {
      setAutoRoomHint({
        text: `Salle associée à la matière : ${res.room}`,
        isFallback: false,
      });
    } else if (res.source === 'teacher') {
      setAutoRoomHint({
        text: `Salle habituelle du professeur : ${res.room}`,
        isFallback: false,
      });
    } else if (res.source === 'fallback') {
      setAutoRoomHint({
        text: `Salle libre sélectionnée : ${res.room}`,
        isFallback: false,
      });
    } else {
      setAutoRoomHint(null);
    }
    return res.room;
  };

  const slotTeacherSuggestions = useMemo(() => {
    if (!slotModal || !slotModal.subject?.trim()) return [];
    return getSuggestedTeachersForSlot({
      subjectName: slotModal.subject.trim(),
      day: (slotModal.day as SchoolDay) || 'Lundi',
      startTime: slotModal.startTime || '08:00',
      endTime: slotModal.endTime || '08:55',
      weekType: (slotModal.weekType as WeekType) || 'AB',
      roster,
      schedule,
      excludeSlotId: slotModal.id,
      exceptionDate: slotModal.isExceptional ? slotModal.exceptionDate : undefined,
    });
  }, [slotModal, roster, schedule]);

  const selectedTeacherBusy = useMemo(() => {
    if (!slotModal || !slotModal.teacherName?.trim()) return null;
    return isTeacherBusyAtSlot(
      slotModal.teacherName.trim(),
      (slotModal.day as SchoolDay) || 'Lundi',
      slotModal.startTime || '08:00',
      slotModal.endTime || '08:55',
      (slotModal.weekType as WeekType) || 'AB',
      schedule,
      slotModal.id,
      slotModal.isExceptional ? slotModal.exceptionDate : undefined
    );
  }, [slotModal, schedule]);

  const pickAvailableTeacherForSubject = (draft: Partial<ScheduleSlot>): string | null => {
    const subj = (draft.subject || '').trim();
    if (!subj) return null;
    const list = getSuggestedTeachersForSlot({
      subjectName: subj,
      day: (draft.day as SchoolDay) || 'Lundi',
      startTime: draft.startTime || '08:00',
      endTime: draft.endTime || '08:55',
      weekType: (draft.weekType as WeekType) || 'AB',
      roster,
      schedule,
      excludeSlotId: draft.id,
      exceptionDate: draft.isExceptional ? draft.exceptionDate : undefined,
    });
    const best = list.find((item) => item.matchesSubject && !item.busySlot);
    return best ? best.teacher.name : null;
  };

  const openCreateModal = (
    day: SchoolDay,
    startTime: string,
    endTime: string,
    wt: WeekType = 'AB'
  ) => {
    if (!canEditEdt) return;
    const defaultSubject = subjects[0]?.name || 'Mathématiques';
    const suggestedForDefault =
      !canEditOwnOnly && filterMode !== 'teacher' && filterMode !== 'staff'
        ? pickAvailableTeacherForSubject({
            subject: defaultSubject,
            day,
            startTime,
            endTime,
            weekType: wt,
          })
        : null;
    const defaultTeacher =
      filterMode === 'teacher' && filterValue
        ? filterValue
        : filterMode === 'staff' && (selectedStaff?.name || filterValue)
          ? selectedStaff?.name || filterValue
          : canEditOwnOnly && currentTeacherName
            ? currentTeacherName
            : suggestedForDefault || teachers[0]?.name || 'À définir';
    const initialDraft: Partial<ScheduleSlot> = {
      day,
      startTime,
      endTime,
      className:
        filterMode === 'class' && filterValue
          ? filterValue
          : filterMode === 'student' && selectedStudent?.className
            ? selectedStudent.className
            : classes[0]?.name || '6ème A',
      subject: defaultSubject,
      teacherName: defaultTeacher,
      status: 'normal',
      weekType: wt,
      isExceptional: false,
      exceptionDate: refDateIso,
      cancelledDates: [],
      color: subjectColorMap.get(defaultSubject.toLowerCase()) || '',
      note: '',
      replacementTeacher: '',
      replacementRoom: '',
      studentIds: filterMode === 'student' && selectedStudent ? [selectedStudent.id] : [],
    };
    const pickedRoom =
      filterMode === 'room' && filterValue ? filterValue : applySmartRoom(initialDraft);
    setSlotIsEdit(false);
    setShowDetachedPicker(filterMode === 'student' && Boolean(selectedStudent));
    setSlotModal({
      ...initialDraft,
      roomName: pickedRoom,
    });
    setCancelDateInput(refDateIso);
  };

  const openEditModal = (slot: ScheduleSlot) => {
    if (!canModifySlot(slot)) {
      setInfoSlot(slot);
      return;
    }
    setSlotIsEdit(true);
    setAutoRoomHint(null);
    const existingStudentIds = slot.studentIds ? [...slot.studentIds] : [];
    setShowDetachedPicker(existingStudentIds.length > 0);
    setSlotModal({
      ...slot,
      weekType: slot.weekType || 'AB',
      isExceptional: Boolean(slot.isExceptional),
      exceptionDate: slot.exceptionDate || refDateIso,
      cancelledDates: slot.cancelledDates ? [...slot.cancelledDates] : [],
      studentIds: existingStudentIds,
    });
    setCancelDateInput(refDateIso);
  };

  const handleDuplicate = async (slot: ScheduleSlot) => {
    if (!canModifySlot(slot)) return;
    const nextTsIndex = timeSlots.findIndex((ts) => ts.start === slot.startTime) + 1;
    const nextTs = timeSlots[nextTsIndex];
    const targetStart = nextTs?.start || slot.startTime;
    const targetEnd = nextTs?.end || slot.endTime;
    const copy: Omit<ScheduleSlot, 'id' | 'estId' | 'ownerId'> = {
      day: slot.day,
      startTime: targetStart,
      endTime: targetEnd,
      subject: slot.subject,
      className: slot.className,
      teacherName: slot.teacherName,
      roomName: slot.roomName,
      status: 'normal',
      weekType: slot.weekType || 'AB',
      cancelledDates: [],
      color: slot.color || '',
      note: slot.note || '',
      replacementTeacher: '',
      replacementRoom: '',
      studentIds: slot.studentIds ? [...slot.studentIds] : [],
    };
    await onSaveSlot(copy, false);
  };

  const handlePaste = async (
    day: SchoolDay,
    startTime: string,
    endTime: string,
    wt: WeekType = 'AB'
  ) => {
    if (!clipboardSlot || !canEditEdt) return;
    await onSaveSlot(
      {
        day,
        startTime,
        endTime,
        subject: clipboardSlot.subject,
        className: clipboardSlot.className,
        teacherName: clipboardSlot.teacherName,
        roomName:
          clipboardSlot.roomName ||
          autoPickRoomSmart({
            subjectName: clipboardSlot.subject,
            teacherName: clipboardSlot.teacherName,
            day,
            startTime,
            endTime,
            weekType: wt === 'AB' ? clipboardSlot.weekType || 'AB' : wt,
            roster,
            schedule,
          }).room,
        status: 'normal',
        weekType: wt === 'AB' ? clipboardSlot.weekType || 'AB' : wt,
        isExceptional: Boolean(clipboardSlot.isExceptional),
        exceptionDate: clipboardSlot.isExceptional ? clipboardSlot.exceptionDate || refDateIso : undefined,
        cancelledDates: [],
        color: clipboardSlot.color || '',
        note: clipboardSlot.note || '',
        replacementTeacher: '',
        replacementRoom: '',
        studentIds: clipboardSlot.studentIds ? [...clipboardSlot.studentIds] : [],
      },
      false
    );
  };

  // Toggle exceptional cancellation on refDateIso (NO auto-replacement!)
  const handleToggleCancelForDate = async (slot: ScheduleSlot, dateIso: string) => {
    if (!canModifySlot(slot) || !dateIso) return;
    const existing = slot.cancelledDates || [];
    const isAlready = existing.includes(dateIso);
    const nextDates = isAlready
      ? existing.filter((d) => d !== dateIso)
      : [...existing, dateIso].sort();
    await onSaveSlot(
      {
        id: slot.id,
        day: slot.day,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subject: slot.subject,
        className: slot.className,
        teacherName: slot.teacherName,
        roomName: slot.roomName,
        // Keep course active on other dates; clear any replacement strictly
        status: slot.status === 'cancelled' && nextDates.length > 0 ? 'normal' : slot.status,
        weekType: slot.weekType || 'AB',
        cancelledDates: nextDates,
        color: slot.color || '',
        note: slot.note || '',
        replacementTeacher: '',
        replacementRoom: '',
        studentIds: slot.studentIds || [],
      },
      true
    );
    if (infoSlot?.id === slot.id) {
      setInfoSlot({
        ...slot,
        cancelledDates: nextDates,
        replacementTeacher: '',
        replacementRoom: '',
      });
    }
  };

  // Keyboard shortcuts: Ctrl+C copy selected course, Ctrl+V paste into selected empty cell
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedSlot) {
        e.preventDefault();
        setClipboardSlot(selectedSlot);
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === 'v' &&
        clipboardSlot &&
        selectedEmptyCell &&
        canEditEdt
      ) {
        e.preventDefault();
        handlePaste(
          selectedEmptyCell.day,
          selectedEmptyCell.startTime,
          selectedEmptyCell.endTime,
          selectedEmptyCell.weekType
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const submitSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const detachedIds = slotModal?.studentIds || [];
    const resolvedClass =
      slotModal?.className?.trim() ||
      (detachedIds.length > 0
        ? detachedIds.length === 1
          ? studentById.get(detachedIds[0])?.name || 'Élève détaché'
          : `Élèves détachés (${detachedIds.length})`
        : '');
    if (!slotModal || !slotModal.subject?.trim() || !resolvedClass) return;
    const isCancelledStatus = slotModal.status === 'cancelled';
    await onSaveSlot(
      {
        id: slotModal.id,
        day: (slotModal.day as SchoolDay) || 'Lundi',
        startTime: slotModal.startTime || '08:00',
        endTime: slotModal.endTime || '08:55',
        subject: slotModal.subject.trim(),
        className: resolvedClass,
        teacherName: slotModal.teacherName?.trim() || 'À définir',
        roomName:
          slotModal.roomName?.trim() ||
          autoPickRoomSmart({
            subjectName: slotModal.subject || '',
            teacherName: slotModal.teacherName || '',
            day: (slotModal.day as SchoolDay) || 'Lundi',
            startTime: slotModal.startTime || '08:00',
            endTime: slotModal.endTime || '08:55',
            weekType: (slotModal.weekType as WeekType) || 'AB',
            roster,
            schedule,
            excludeSlotId: slotModal.id,
            exceptionDate: slotModal.isExceptional ? slotModal.exceptionDate : undefined,
          }).room,
        status: (slotModal.status as SlotStatus) || 'normal',
        weekType: (slotModal.weekType as WeekType) || 'AB',
        isExceptional: Boolean(slotModal.isExceptional),
        exceptionDate: slotModal.isExceptional ? slotModal.exceptionDate || refDateIso : '',
        cancelledDates: slotModal.cancelledDates || [],
        color: slotModal.color || subjectColorMap.get(slotModal.subject.trim().toLowerCase()) || '',
        note: slotModal.note || '',
        // Strictly NO auto-replacement when cancelled
        replacementTeacher: isCancelledStatus ? '' : slotModal.replacementTeacher || '',
        replacementRoom: isCancelledStatus ? '' : slotModal.replacementRoom || '',
        studentIds: detachedIds,
      },
      slotIsEdit
    );
    setSlotModal(null);
    setShowDetachedPicker(false);
    setAutoRoomHint(null);
  };

  const triggerPrint = () => {
    setPrintActive(true);
    setPrintOpen(false);
    const existing = document.getElementById('proedt-print-page');
    if (existing) existing.remove();
    const style = document.createElement('style');
    style.id = 'proedt-print-page';
    style.textContent = `@media print { @page { size: ${printOpts.format} ${printOpts.orientation}; margin: 6mm; } }`;
    document.head.appendChild(style);

    const cleanup = () => {
      setPrintActive(false);
      document.getElementById('proedt-print-page')?.remove();
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 120);
  };

  const renderTitle = () => {
    if (printOpts.title.trim()) return printOpts.title.trim();
    if (filterMode === 'class' && filterValue) {
      if (activeRole === 'eleve') return `Élève — Classe ${filterValue}`;
      return `Classe — ${filterValue}`;
    }
    if (filterMode === 'teacher' && filterValue) {
      const cat = activeRole === 'personnel' ? 'Personnel' : 'Professeur';
      return `${cat} — ${filterValue}`;
    }
    if (filterMode === 'staff' && (selectedStaff?.name || filterValue)) {
      const label = selectedStaff?.name || filterValue;
      return `Personnel — ${label}${selectedStaff?.detail ? ` (${selectedStaff.detail})` : ''}`;
    }
    if (filterMode === 'student' && selectedStudent) {
      return `Élève — ${selectedStudent.name}${selectedStudent.className ? ` (${selectedStudent.className})` : ''}`;
    }
    if (filterMode === 'room' && filterValue) {
      const cleanRoom = filterValue.replace(/^salle\s+/i, '').trim() || filterValue;
      return `Salle — ${cleanRoom}`;
    }
    if (activeRole === 'personnel') return 'Personnel — Tous les cours';
    if (activeRole === 'prof') return 'Professeur — Tous les cours';
    if (activeRole === 'vs') return 'Vie scolaire — Tous les cours';
    if (activeRole === 'eleve') return 'Élève — Tous les cours';
    if (activeRole === 'parent') return 'Parent — Tous les cours';
    return 'Vue générale — Tous les cours';
  };

  const computeSlotSpanUnits = (
    startTime: string,
    endTime: string,
    rowIdx: number
  ): { courseUnits: number; lunchUnits: number } => {
    const eMin = timeToMinutes(endTime);
    const sMin = timeToMinutes(startTime);
    if (rowIdx < 0 || rowIdx >= timeSlots.length || eMin <= sMin) {
      return timeSlots[rowIdx] && isLunchSlot(timeSlots[rowIdx])
        ? { courseUnits: 0, lunchUnits: 1 }
        : { courseUnits: 1, lunchUnits: 0 };
    }
    let courseUnits = 0;
    let lunchUnits = 0;
    for (let k = rowIdx; k < timeSlots.length; k++) {
      const rs = timeToMinutes(timeSlots[k].start);
      const re = timeToMinutes(timeSlots[k].end);
      const dur = Math.max(1, re - rs);
      const isLunch = isLunchSlot(timeSlots[k]);
      let fraction = 0;
      if (eMin >= re) {
        fraction = 1;
      } else if (eMin > rs) {
        fraction = (eMin - rs) / dur;
      } else {
        break;
      }
      if (isLunch) lunchUnits += fraction;
      else courseUnits += fraction;
      if (eMin < re) break;
    }
    if (courseUnits + lunchUnits <= 0) {
      const baseDur = Math.max(
        1,
        timeToMinutes(timeSlots[rowIdx].end) - timeToMinutes(timeSlots[rowIdx].start)
      );
      const frac = (eMin - sMin) / baseDur;
      return isLunchSlot(timeSlots[rowIdx])
        ? { courseUnits: 0, lunchUnits: frac }
        : { courseUnits: frac, lunchUnits: 0 };
    }
    return { courseUnits, lunchUnits };
  };

  const renderSlotCard = (
    slot: ScheduleSlot,
    compact = false,
    badgeOverride?: 'A' | 'B',
    rowIdx?: number,
    allowSpanOverlay = true
  ) => {
    const isAnnual = activeWeekFilter === 'AB';
    // In Annual view, hide temporary cancellations/replacements — clean recurring structure only
    const cancelledOnDate = !isAnnual && isSlotCancelledOnDate(slot, refDateIso);
    const cancelledWholeYear =
      !isAnnual &&
      slot.status === 'cancelled' &&
      (!slot.cancelledDates || slot.cancelledDates.length === 0);
    const isCancelled = cancelledOnDate || cancelledWholeYear;
    const isReplaced = !isAnnual && slot.status === 'replaced' && !isCancelled;
    const isRoomChanged = !isAnnual && slot.status === 'room_changed' && !isCancelled;

    const accentHex =
      slot.color ||
      subjectColorMap.get(slot.subject.toLowerCase()) ||
      est.accentColor ||
      SUBJECT_COLOR_FALLBACK;

    const useInitials = printActive ? printOpts.showInitials : showInitials;
    const displayRooms = printActive ? printOpts.showRooms : showRooms;
    const teacherNameShown = isAnnual
      ? slot.teacherName
      : slot.replacementTeacher || slot.teacherName;
    const matchedTeacher = teachers.find(
      (t) => t.name.trim().toLowerCase() === teacherNameShown.trim().toLowerCase()
    );
    const teacherDisplay = useInitials
      ? formatTeacherInitials(teacherNameShown, matchedTeacher)
      : teacherNameShown;
    const roomDisplay = isAnnual ? slot.roomName : slot.replacementRoom || slot.roomName;
    const isSelected = selectedSlot?.id === slot.id;
    const cornerBadge = isAnnual
      ? badgeOverride || (slot.weekType === 'A' || slot.weekType === 'B' ? slot.weekType : undefined)
      : undefined;
    const editable = canModifySlot(slot);
    const isResizingThis = resizing?.slot.id === slot.id;
    const actualDuration = isResizingThis
      ? resizing.previewMinutes
      : computeDurationMinutes(slot.startTime, slot.endTime);
    const endShown = isResizingThis ? resizing.previewEnd : slot.endTime;
    const rowDef =
      typeof rowIdx === 'number' && rowIdx >= 0
        ? timeSlots[rowIdx]
        : timeSlots.find((t) => t.start === slot.startTime);
    const resolvedRowIdx =
      typeof rowIdx === 'number' && rowIdx >= 0
        ? rowIdx
        : timeSlots.findIndex((t) => t.start === slot.startTime);
    const rowDuration = rowDef ? computeDurationMinutes(rowDef.start, rowDef.end) : 55;
    const rowIsLunch = Boolean(rowDef && isLunchSlot(rowDef));
    const spanUnits =
      allowSpanOverlay && resolvedRowIdx >= 0
        ? computeSlotSpanUnits(slot.startTime, endShown, resolvedRowIdx)
        : rowIsLunch
          ? { courseUnits: 0, lunchUnits: 1 }
          : { courseUnits: 1, lunchUnits: 0 };
    const spanHeightExpr = `max(20px, calc(var(--edt-course-h) * ${spanUnits.courseUnits.toFixed(4)} + var(--edt-lunch-h) * ${spanUnits.lunchUnits.toFixed(4)} - var(--edt-cell-pad)))`;
    const spanDeltaUnits = Math.abs(spanUnits.courseUnits + spanUnits.lunchUnits - 1);
    const needsCustomHeight =
      allowSpanOverlay &&
      resolvedRowIdx >= 0 &&
      (isResizingThis || spanDeltaUnits >= 0.08);
    const showDurationBadge = isResizingThis || Math.abs(actualDuration - rowDuration) >= 10;
    const isNormalSolid = !isCancelled && !isReplaced && !isRoomChanged;
    const lightSolid = isNormalSolid && isLightHex(accentHex);
    const primaryTextCls = isNormalSolid
      ? lightSolid
        ? 'text-slate-950'
        : 'text-white'
      : isCancelled
        ? 'text-red-900 dark:text-red-100'
        : isReplaced
          ? 'text-amber-950 dark:text-amber-100'
          : 'text-sky-950 dark:text-sky-100';
    const secondaryTextCls = isNormalSolid
      ? lightSolid
        ? 'text-slate-900/80'
        : 'text-white/90'
      : isCancelled
        ? 'text-red-800/80 dark:text-red-200/80'
        : isReplaced
          ? 'text-amber-900/80 dark:text-amber-200/80'
          : 'text-sky-900/80 dark:text-sky-200/80';
    const tertiaryTextCls = isNormalSolid
      ? lightSolid
        ? 'text-slate-900/75'
        : 'text-white/80'
      : isCancelled
        ? 'text-red-800/75 dark:text-red-200/75'
        : isReplaced
          ? 'text-amber-900/75 dark:text-amber-200/75'
          : 'text-sky-900/75 dark:text-sky-200/75';

    const slotClassNorm = (slot.className || '').trim().toLowerCase();
    const isGroupSlot =
      groupByName.has(slotClassNorm) || Boolean(slot.studentIds && slot.studentIds.length > 0);
    const showSlotClassName =
      filterMode !== 'class' ||
      (isGroupSlot && slotClassNorm !== (filterValue || '').trim().toLowerCase());

    return (
      <div
        key={slot.id}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          if (resizingRef.current) return;
          e.stopPropagation();
          setSelectedSlot(slot);
          setSelectedEmptyCell(null);
          setInfoSlot(slot);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          openEditModal(slot);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setSelectedSlot(slot);
          setContextMenu({
            x: Math.min(e.clientX, window.innerWidth - 230),
            y: Math.min(e.clientY, window.innerHeight - 280),
            slot,
            day: slot.day,
            startTime: slot.startTime,
            endTime: slot.endTime,
            weekType: slot.weekType || 'AB',
          });
        }}
        style={{
          ...(isNormalSolid
            ? { backgroundColor: accentHex, borderColor: accentHex }
              : isCancelled
                ? {
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, rgba(239,68,68,0.16), rgba(239,68,68,0.16) 5px, rgba(254,242,242,1) 5px, rgba(254,242,242,1) 10px)',
                  }
                : {}),
            ...(needsCustomHeight
              ? {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: spanHeightExpr,
                  zIndex: isResizingThis ? 45 : 25,
                }
              : {}),
          }}
          className={`edt-slot-card group w-full text-left rounded-md border transition-colors cursor-pointer select-none ${
            needsCustomHeight ? '' : 'relative z-[10] h-full min-h-0 flex-1'
          } ${
            isResizingThis ? 'overflow-visible' : 'overflow-hidden'
          } ${compact ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-1 text-[11px]'} ${
            isCancelled
              ? 'edt-slot-cancelled bg-red-50 dark:bg-[#2a1215] border-red-400 dark:border-red-700 border-dashed'
              : isReplaced
                ? 'bg-amber-100 dark:bg-[#2c1a08] border-amber-500 dark:border-amber-600'
                : isRoomChanged
                  ? 'bg-sky-100 dark:bg-[#082032] border-sky-500 dark:border-sky-600'
                  : 'shadow-2xs hover:brightness-95'
          } ${isSelected ? 'ring-2 ring-offset-1 ring-[var(--accent)]' : ''} ${
            isResizingThis ? 'ring-2 ring-[var(--accent)] shadow-lg' : ''
          }`}
      >
        {/* Quick inline frequency switcher (hover / selected, hidden in print) */}
        {editable && !printActive && !isResizingThis && (
          <div
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            className="no-print opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute top-0.5 right-0.5 z-20 inline-flex rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0F161E] shadow-xs overflow-hidden text-[8px] font-mono font-bold"
            translate="no"
          >
            {(['AB', 'A', 'B'] as WeekType[]).map((wt) => (
              <button
                key={wt}
                type="button"
                title={`Fréquence : ${wt === 'AB' ? 'Toutes semaines (AB)' : `Semaine ${wt}`}`}
                onClick={() => handleQuickWeekType(slot, wt)}
                className={`px-1 py-0.5 cursor-pointer leading-none ${
                  (slot.weekType || 'AB') === wt
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {wt}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-start justify-between gap-1 leading-tight">
          <span
            className={`font-bold truncate ${primaryTextCls} ${
              isCancelled ? 'line-through' : ''
            }`}
          >
            {slot.subject}
          </span>
          <div className="shrink-0 flex items-center gap-0.5">
            {isGroupSlot && (
              <span
                className={`text-[8px] font-bold uppercase tracking-wide px-1 rounded leading-tight ${
                  isNormalSolid
                    ? lightSolid
                      ? 'bg-black/15 text-slate-950'
                      : 'bg-white/25 text-white'
                    : 'bg-slate-200/90 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}
                title="Cours de groupe"
              >
                Groupe
              </span>
            )}
            {showDurationBadge && (
              <span
                className={`font-mono text-[8.5px] font-bold px-1 rounded leading-tight ${
                  isNormalSolid
                    ? lightSolid
                      ? 'bg-black/10 text-slate-950'
                      : 'bg-black/25 text-white'
                    : 'bg-slate-200/90 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {formatDurationCompact(actualDuration)}
              </span>
            )}
          </div>
        </div>
        <div className={`${secondaryTextCls} truncate leading-tight mt-0.5`}>
          {showSlotClassName && <span className="font-semibold">{slot.className}</span>}
          {showSlotClassName && displayRooms && ' · '}
          {displayRooms && <span className="font-mono">{roomDisplay}</span>}
        </div>
        <div className={`${tertiaryTextCls} flex items-center justify-between gap-1 leading-tight mt-0.5 pr-5`}>
          <span className="truncate">{teacherDisplay}</span>
          {slot.studentIds && slot.studentIds.length > 0 && (
            <span
              className={`shrink-0 inline-flex items-center gap-0.5 text-[8.5px] font-mono font-bold px-1 rounded ${
                isNormalSolid
                  ? lightSolid
                    ? 'bg-black/10 text-slate-950'
                    : 'bg-black/25 text-white'
                  : 'bg-slate-200/90 dark:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
              title={`${slot.studentIds.length} élève${slot.studentIds.length > 1 ? 's' : ''} détaché${slot.studentIds.length > 1 ? 's' : ''}`}
            >
              +{slot.studentIds.length} él.
            </span>
          )}
        </div>
        {!isAnnual && slot.isExceptional && (
          <div className={`mt-0.5 text-[9px] font-bold truncate ${primaryTextCls}`}>
            Exceptionnel{slot.exceptionDate ? ` · ${slot.exceptionDate}` : ''}
          </div>
        )}
        {isCancelled && (
          <div className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wide text-red-700 dark:text-red-300 truncate">
            {cancelledWholeYear ? 'Annulé' : `Annulé · ${refDateIso}`}
          </div>
        )}
        {!isAnnual && !isCancelled && slot.cancelledDates && slot.cancelledDates.length > 0 && (
          <div className={`mt-0.5 text-[9px] font-semibold truncate ${primaryTextCls}`}>
            {slot.cancelledDates.length} date{slot.cancelledDates.length > 1 ? 's' : ''} annulée
            {slot.cancelledDates.length > 1 ? 's' : ''}
          </div>
        )}
        {isReplaced && (
          <div className="mt-0.5 text-[9px] font-bold uppercase text-amber-800 dark:text-amber-200 truncate">
            Remplacé
          </div>
        )}
        {isRoomChanged && (
          <div className="mt-0.5 text-[9px] font-bold uppercase text-sky-800 dark:text-sky-200 truncate">
            Chgt. salle
          </div>
        )}
        {/* Live resize tooltip */}
        {isResizingThis && (
          <div className="no-print absolute -bottom-6 left-1/2 -translate-x-1/2 z-40 whitespace-nowrap rounded-md bg-slate-900 text-white px-2 py-0.5 font-mono text-[10px] font-bold shadow-lg">
            {slot.startTime} – {endShown} · {formatDurationCompact(actualDuration)}
          </div>
        )}
        {/* Bottom-right A / B badge for superimposed/alternating courses in annual view */}
        {cornerBadge && (
          <span
            translate="no"
            className={`notranslate absolute bottom-0.5 right-0.5 font-mono text-[8.5px] font-extrabold leading-none px-1 py-0.5 rounded shadow-2xs ${
              isNormalSolid
                ? lightSolid
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-900'
                : cornerBadge === 'A'
                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                  : 'bg-[var(--accent)] text-white'
            }`}
          >
            {cornerBadge}
          </span>
        )}
        {/* Interactive bottom resize handle (mouse drag for duration) */}
        {editable && !printActive && (
          <div
            title="Glisser verticalement pour redimensionner la durée"
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const origDur = computeDurationMinutes(slot.startTime, slot.endTime);
              setResizing({
                slot,
                startY: e.clientY,
                origDuration: origDur,
                previewEnd: slot.endTime,
                previewMinutes: origDur,
              });
            }}
            onClick={(e) => e.stopPropagation()}
            className="no-print absolute left-1 right-6 bottom-0 h-2 cursor-ns-resize flex items-end justify-center pb-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <span
              className={`w-7 h-1 rounded-full ${
                isNormalSolid && !lightSolid ? 'bg-white/75' : 'bg-slate-500/80'
              }`}
            />
          </div>
        )}
      </div>
    );
  };

  const refDay = getSchoolDayFromIsoDate(refDateIso);

  return (
    <div translate="no" className="notranslate space-y-4 print:space-y-0">
      {/* Toolbar */}
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
            <select
              value={filterMode}
              onChange={(e) => {
                const next = e.target.value as FilterMode;
                setFilterMode(next);
                setStudentClassFilter('');
                if (next === 'class') setFilterValue(classes[0]?.name || '');
                else if (next === 'teacher') setFilterValue(teachers[0]?.name || '');
                else if (next === 'room') setFilterValue(rooms[0]?.name || '');
                else if (next === 'staff') setFilterValue(staffMembers[0]?.name || '');
                else if (next === 'student') setFilterValue(students[0]?.id || '');
              }}
              aria-label="Catégorie d’affichage EDT"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium"
            >
              <option value="class">Par classe</option>
              <option value="teacher">Par professeur</option>
              <option value="room">Par salle</option>
              <option value="staff">Par personnel</option>
              <option value="student">Par élève</option>
            </select>

            {filterMode === 'student' && (
              <select
                value={studentClassFilter}
                onChange={(e) => {
                  const nextCls = e.target.value;
                  setStudentClassFilter(nextCls);
                  const matching = nextCls
                    ? students.filter(
                        (s) =>
                          (s.className || '').trim().toLowerCase() ===
                          nextCls.trim().toLowerCase()
                      )
                    : students;
                  setFilterValue(matching[0]?.id || '');
                }}
                aria-label="Filtrer les élèves par classe"
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium min-w-[130px]"
              >
                <option value="">Toutes les classes</option>
                {studentClassFilterOptions.map((clsName) => (
                  <option key={clsName} value={clsName}>
                    {clsName}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterValue}
              onChange={(e) => setFilterValue(e.target.value)}
              aria-label="Sélectionner l’élément à afficher"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-medium min-w-[150px]"
            >
                {filterMode === 'class' &&
                  (classes.length > 0 ? (
                    classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))
                  ) : (
                    <option value="">Aucune classe</option>
                  ))}
                {filterMode === 'teacher' &&
                  (teachers.length > 0 ? (
                    teachers.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))
                  ) : (
                    <option value="">Aucun professeur</option>
                  ))}
                {filterMode === 'room' &&
                  (rooms.length > 0 ? (
                    rooms.map((r) => (
                      <option key={r.id} value={r.name}>
                        {r.name}
                      </option>
                    ))
                  ) : (
                    <option value="">Aucune salle</option>
                  ))}
                {filterMode === 'staff' &&
                  (staffMembers.length > 0 ? (
                    staffMembers.map((st) => (
                      <option key={st.id} value={st.name}>
                        {st.name}
                        {st.detail ? ` — ${st.detail}` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="">Aucun personnel</option>
                  ))}
                {filterMode === 'student' &&
                  (filteredStudentsList.length > 0 ? (
                    filteredStudentsList.map((el) => (
                      <option key={el.id} value={el.id}>
                        {el.name}
                        {!studentClassFilter && el.className ? ` (${el.className})` : ''}
                      </option>
                    ))
                  ) : (
                    <option value="">Aucun élève</option>
                  ))}
            </select>

            {filterMode === 'student' && selectedStudent && !selectedStudent.className && (
              <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                Aucune classe attribuée à cet élève
              </span>
            )}

            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
              {(
                [
                  { id: 'AB', label: 'Annuel A+B' },
                  { id: 'A', label: 'Sem. A' },
                  { id: 'B', label: 'Sem. B' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  translate="no"
                  onClick={() => {
                    userPickedModeRef.current = true;
                    setWeekMode(m.id);
                  }}
                  className={`notranslate px-2.5 py-1.5 font-medium cursor-pointer ${
                    weekMode === m.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'bg-white dark:bg-[#0F161E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Full week navigation (previous / dropdown of all weeks / next / current week) */}
            <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] overflow-hidden">
              <button
                type="button"
                onClick={goToPreviousWeek}
                title="Semaine précédente"
                aria-label="Semaine précédente"
                className="px-2 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer border-r border-slate-200 dark:border-slate-700"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                translate="no"
                value={activeWeekRange?.startIso || ''}
                onChange={(e) => goToWeek(e.target.value)}
                aria-label="Sélectionner une semaine"
                className="notranslate px-2 py-1.5 bg-transparent text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none max-w-[230px] cursor-pointer"
              >
                {selectableWeeks.map((w) => (
                  <option key={w.mondayIso} value={w.mondayIso}>
                    {w.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={goToNextWeek}
                title="Semaine suivante"
                aria-label="Semaine suivante"
                className="px-2 py-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer border-l border-slate-200 dark:border-slate-700"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={goToCurrentWeek}
              title="Revenir à la semaine en cours"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                isOnCurrentWeek && weekMode === currentSchoolParity
                  ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F161E] text-slate-400 dark:text-slate-500'
                  : 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] hover:opacity-90'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Semaine en cours</span>
            </button>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
              <span>Date</span>
              <input
                type="date"
                value={refDateIso}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  setRefDateIso(val);
                  if (weekMode !== 'AB') {
                    userPickedModeRef.current = true;
                    setWeekMode(getSchoolWeekParity(val, schoolYearStart, est.academicYear));
                  }
                }}
                className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setPrintOpts((p) => ({
                  ...p,
                  weekMode,
                  showInitials,
                  showRooms,
                }));
                setPrintOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimer / PDF
            </button>

            <ImportExportBar
              compact
              canImport={canEditEdt}
              importAccept=".csv,.json"
              onExportCsv={() =>
                exportCsv(
                  `edt-${est.slug}`,
                  ['Jour', 'Début', 'Fin', 'Fréquence', 'Matière', 'Classe', 'Professeur', 'Salle', 'Exceptionnel', 'Date exceptionnelle', 'Note'],
                  filteredSlots.map((s) => [
                    s.day,
                    s.startTime,
                    s.endTime,
                    s.weekType || 'AB',
                    s.subject,
                    s.className,
                    s.teacherName,
                    s.roomName,
                    s.isExceptional ? 'oui' : 'non',
                    s.exceptionDate || '',
                    s.note || '',
                  ])
                )
              }
              onExportJson={() => exportJson(`edt-${est.slug}`, filteredSlots)}
              onDownloadTemplate={() =>
                exportCsv(
                  'modele-edt',
                  ['Jour', 'Début', 'Fin', 'Fréquence', 'Matière', 'Classe', 'Professeur', 'Salle', 'Exceptionnel', 'Date exceptionnelle', 'Note'],
                  [['Lundi', '08:00', '08:55', 'AB', 'Mathématiques', '6ème A', 'Jean-Luc Martin', 'Salle 101', 'non', '', '']]
                )
              }
              onImportFile={async (text, file) => {
                if (onOpenImportTab) {
                  onOpenImportTab(text, file);
                  return 'Ouvert dans l’onglet Importation.';
                }
                let count = 0;
                const validDays: SchoolDay[] = activeDays;
                if (file.name.toLowerCase().endsWith('.json')) {
                  const arr = JSON.parse(text) as Array<Partial<ScheduleSlot>>;
                  if (!Array.isArray(arr)) throw new Error('Le JSON doit être un tableau de cours.');
                  for (const s of arr) {
                    if (!s.subject || !s.className) continue;
                    await onSaveSlot(
                      {
                        day: validDays.includes(s.day as SchoolDay) ? (s.day as SchoolDay) : 'Lundi',
                        startTime: s.startTime || '08:00',
                        endTime: s.endTime || '08:55',
                        subject: s.subject,
                        className: s.className,
                        teacherName: s.teacherName || 'À définir',
                        roomName: s.roomName || '',
                        status: 'normal',
                        weekType: (s.weekType as WeekType) || 'AB',
                        isExceptional: Boolean(s.isExceptional),
                        exceptionDate: s.exceptionDate,
                        cancelledDates: [],
                        color: s.color || '',
                        note: s.note || '',
                        replacementTeacher: '',
                        replacementRoom: '',
                      },
                      false
                    );
                    count++;
                  }
                } else {
                  const { records } = parseCsvRecords(text);
                  for (const r of records) {
                    const subject = pickField(r, ['matiere', 'subject']);
                    const className = pickField(r, ['classe', 'class', 'classname']);
                    if (!subject || !className) continue;
                    const dayRaw = pickField(r, ['jour', 'day']);
                    const day = validDays.find((d) => d.toLowerCase() === dayRaw.toLowerCase()) || 'Lundi';
                    const wtRaw = pickField(r, ['frequence', 'semaine', 'weektype']).toUpperCase();
                    const wt: WeekType = wtRaw === 'A' || wtRaw === 'B' ? wtRaw : 'AB';
                    const excRaw = pickField(r, ['exceptionnel', 'isexceptional']).toLowerCase();
                    await onSaveSlot(
                      {
                        day,
                        startTime: pickField(r, ['debut', 'start', 'starttime']) || '08:00',
                        endTime: pickField(r, ['fin', 'end', 'endtime']) || '08:55',
                        subject,
                        className,
                        teacherName: pickField(r, ['professeur', 'prof', 'teacher', 'teachername']) || 'À définir',
                        roomName: pickField(r, ['salle', 'room', 'roomname']),
                        status: 'normal',
                        weekType: wt,
                        isExceptional: excRaw === 'oui' || excRaw === 'true' || excRaw === '1',
                        exceptionDate: pickField(r, ['dateexceptionnelle', 'exceptiondate']) || undefined,
                        cancelledDates: [],
                        color: subjectColorMap.get(subject.toLowerCase()) || '',
                        note: pickField(r, ['note', 'commentaire']),
                        replacementTeacher: '',
                        replacementRoom: '',
                      },
                      false
                    );
                    count++;
                  }
                }
                if (count === 0) throw new Error('Aucun cours valide trouvé.');
                return `${count} cours importé${count > 1 ? 's' : ''}.`;
              }}
            />

            {canEditEdt && (
              <button
                type="button"
                onClick={() => {
                  const first = timeSlots[0] || { start: '08:00', end: '08:55' };
                  openCreateModal('Lundi', first.start, first.end, weekMode === 'AB' ? 'AB' : weekMode);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter un cours
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-2.5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showInitials}
                onChange={(e) => setShowInitials(e.target.checked)}
              />
              <span>Initiales profs (ex. J.-L. Martin)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={showRooms}
                onChange={(e) => setShowRooms(e.target.checked)}
              />
              <span>Afficher les salles</span>
            </label>
            <span className="hidden md:inline">
              Clic gauche : infos · Clic droit : actions · Double-clic : modifier / ajouter
            </span>
          </div>

          {clipboardSlot && (
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs">
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>
                Copié : <strong>{clipboardSlot.subject}</strong> ({clipboardSlot.className}) —
                double-clic ou clic droit → Coller
              </span>
              <button
                type="button"
                onClick={() => setClipboardSlot(null)}
                className="hover:text-red-600 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Printable Timetable Grid */}
      <div
        className={`edt-print-root bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-3 sm:p-4 overflow-x-auto ${
          printActive && printOpts.colorMode === 'bw' ? 'edt-print-bw' : ''
        }`}
      >
        {/* Print Header */}
        <div className="print-only-flex mb-2.5 pb-2 border-b-2 border-slate-800 items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="text-sm font-extrabold tracking-tight text-slate-900">
              ProEDT 2027 - {est.name}{' '}
              <span className="font-semibold text-slate-600">· {est.academicYear}</span>
            </div>
            <h2 className="text-xs font-semibold text-slate-700 mt-0.5">{renderTitle()}</h2>
          </div>
          {activeWeekFilter !== 'AB' && (
            <div className="text-right text-[10px] font-semibold text-slate-800 shrink-0" translate="no">
              {(() => {
                const wn = getSchoolWeekNumber(refDateIso, schoolYearStart, est.academicYear);
                return wn >= 1
                  ? `Semaine ${wn} (${activeWeekFilter})`
                  : `Pré-rentrée (${activeWeekFilter})`;
              })()}
            </div>
          )}
        </div>

        <table className="edt-print-table w-full min-w-[780px] table-fixed border-separate border-spacing-0 border-t border-l border-slate-300 dark:border-slate-600 text-xs">
          <thead>
            <tr>
              <th className="w-[84px] p-2 border-r border-b border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800/80 text-center font-semibold text-slate-600 dark:text-slate-300">
                Horaire
              </th>
              {activeDays.map((day) => (
                <th
                  key={day}
                  className={`p-2 border-r border-b border-slate-300 dark:border-slate-600 text-center font-bold ${
                    refDay === day
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {timeSlots.map((ts, rowIdx) => {
              const prevTs = rowIdx > 0 ? timeSlots[rowIdx - 1] : null;
              const nextTs = rowIdx < timeSlots.length - 1 ? timeSlots[rowIdx + 1] : null;
              const tsStartMin = timeToMinutes(ts.start);
              const tsEndMin = timeToMinutes(ts.end);

              const topBoundaryLines = activeBreakLines.filter((b) => {
                const m = timeToMinutes(b.time);
                if (!prevTs) return m <= tsStartMin;
                const prevEndMin = timeToMinutes(prevTs.end);
                // If gap contains a break line, attach it to the top of this row (unless strictly closer to prevEnd with another line also in gap)
                return m > prevEndMin && m <= tsStartMin;
              });
              const bottomBoundaryLines = activeBreakLines.filter((b) => {
                const m = timeToMinutes(b.time);
                if (!nextTs) return m >= tsEndMin;
                return m === tsEndMin;
              });
              const inSlotLines = activeBreakLines.filter((b) => {
                const m = timeToMinutes(b.time);
                return m > tsStartMin && m < tsEndMin;
              });

              const isBreakHiddenForDay = (day: SchoolDay | undefined, breakTime: string): boolean => {
                if (!day) return false;
                const bMin = timeToMinutes(breakTime);
                for (const s of filteredSlots) {
                  if (s.day !== day) continue;
                  // In annual AB view, only suppress the full-width break line when a full-width AB course crosses it;
                  // single-week A/B cards sit at z-[25] above the z-[5] break bar so the free half still shows the line.
                  if (activeWeekFilter === 'AB' && (s.weekType === 'A' || s.weekType === 'B')) {
                    continue;
                  }
                  const sMin = timeToMinutes(s.startTime);
                  const endStr = resizing?.slot.id === s.id ? resizing.previewEnd : s.endTime;
                  const eMin = timeToMinutes(endStr);
                  if (sMin < bMin && eMin > bMin) return true;
                }
                return false;
              };

              const renderBreakBars = (isTimeCol: boolean, day?: SchoolDay) => (
                <>
                  {topBoundaryLines.map((b, idx) => {
                    if (isBreakHiddenForDay(day, b.time)) return null;
                    const isLunch = b.kind === 'lunch';
                    const topOffset = idx === 0 ? -1 : idx * 3 - 1;
                    return (
                      <div
                        key={`top-${b.id}`}
                        title={`${b.label || (isLunch ? 'Pause repas' : 'Récréation')} — ${b.time}`}
                        data-kind={b.kind}
                        style={{
                          top: `${topOffset}px`,
                          height: '2px',
                          backgroundColor: isLunch ? '#ef4444' : '#facc15',
                        }}
                        className={`edt-break-line-bar absolute inset-x-0 pointer-events-none ${
                          isTimeCol ? 'z-20' : 'z-[5]'
                        }`}
                      />
                    );
                  })}
                  {inSlotLines.map((b) => {
                    if (isBreakHiddenForDay(day, b.time)) return null;
                    const pct =
                      ((timeToMinutes(b.time) - tsStartMin) /
                        Math.max(1, tsEndMin - tsStartMin)) *
                      100;
                    const isLunch = b.kind === 'lunch';
                    return (
                      <div
                        key={`in-${b.id}`}
                        title={`${b.label || (isLunch ? 'Pause repas' : 'Récréation')} — ${b.time}`}
                        data-kind={b.kind}
                        style={{
                          top: `${pct}%`,
                          height: '2px',
                          backgroundColor: isLunch ? '#ef4444' : '#facc15',
                        }}
                        className={`edt-break-line-bar absolute inset-x-0 pointer-events-none ${
                          isTimeCol ? 'z-20' : 'z-[5]'
                        }`}
                      />
                    );
                  })}
                  {bottomBoundaryLines.map((b, idx) => {
                    if (isBreakHiddenForDay(day, b.time)) return null;
                    const isLunch = b.kind === 'lunch';
                    const bottomOffset = idx === 0 ? -1 : idx * 3 - 1;
                    return (
                      <div
                        key={`bot-${b.id}`}
                        title={`${b.label || (isLunch ? 'Pause repas' : 'Récréation')} — ${b.time}`}
                        data-kind={b.kind}
                        style={{
                          bottom: `${bottomOffset}px`,
                          height: '2px',
                          backgroundColor: isLunch ? '#ef4444' : '#facc15',
                        }}
                        className={`edt-break-line-bar absolute inset-x-0 pointer-events-none ${
                          isTimeCol ? 'z-20' : 'z-[5]'
                        }`}
                      />
                    );
                  })}
                </>
              );

              const lunchRow = isLunchSlot(ts);
              const cellHeightCls = lunchRow ? 'h-[38px] max-h-[38px]' : 'h-[72px] max-h-[72px]';
              const innerHeightCls = lunchRow ? 'h-[30px]' : 'h-[64px]';

              return (
                <tr key={ts.id} className={lunchRow ? 'edt-lunch-row' : 'edt-course-row'}>
                  <td
                    className={`relative border-r border-b border-slate-300 dark:border-slate-600 text-center align-middle font-mono tabular-nums leading-tight text-slate-600 dark:text-slate-400 ${
                      lunchRow
                        ? 'h-[38px] px-1 py-0.5 bg-slate-100/80 dark:bg-slate-800/50 text-[9px]'
                        : 'h-[72px] px-1.5 py-1 bg-slate-50 dark:bg-slate-900/50 text-[10.5px]'
                    }`}
                  >
                    {renderBreakBars(true)}
                    {lunchRow ? (
                      <>
                        <div className="font-bold text-slate-700 dark:text-slate-300 leading-none">
                          {ts.start}–{ts.end}
                        </div>
                        {ts.label && (
                          <div className="text-[7.5px] leading-tight text-slate-400 mt-0.5 truncate">
                            {ts.label}
                          </div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="font-bold text-slate-800 dark:text-slate-200">{ts.start}</div>
                        <div>{ts.end}</div>
                        {ts.label && (
                          <div className="text-[8px] leading-tight text-slate-400 mt-0.5 truncate">
                            {ts.label}
                          </div>
                        )}
                      </>
                    )}
                  </td>

                  {activeDays.map((day) => {
                    const wedFree = isWednesdayAfternoon(day, ts.start, settings);
                    const key = getSlotKey(day, ts.start);
                    const slots = cellSlotsMap.get(key) || [];

                    if (wedFree && slots.length === 0) {
                      return (
                        <td
                          key={day}
                          className={`relative edt-wed-free ${cellHeightCls} p-1 border-r border-b border-slate-300 dark:border-slate-600 bg-slate-200/75 dark:bg-slate-800/60 text-center align-middle select-none`}
                          onDoubleClick={() => canEditEdt && openCreateModal(day, ts.start, ts.end)}
                        >
                          {renderBreakBars(false, day)}
                        </td>
                      );
                    }

                      const abSplit =
                        activeWeekFilter === 'AB' &&
                        slots.some((s) => s.weekType === 'A' || s.weekType === 'B') &&
                        !slots.every((s) => !s.weekType || s.weekType === 'AB');

                      const isEmptySelected =
                        selectedEmptyCell?.day === day && selectedEmptyCell?.startTime === ts.start;

                      return (
                        <td
                          key={day}
                          onClick={() => {
                            setSelectedSlot(null);
                            setSelectedEmptyCell({
                              day,
                              startTime: ts.start,
                              endTime: ts.end,
                              weekType: activeWeekFilter === 'AB' ? 'AB' : activeWeekFilter,
                            });
                          }}
                          onDoubleClick={() => {
                            if (canEditEdt) {
                              openCreateModal(
                                day,
                                ts.start,
                                ts.end,
                                activeWeekFilter === 'AB' ? 'AB' : activeWeekFilter
                              );
                            }
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            setSelectedEmptyCell({
                              day,
                              startTime: ts.start,
                              endTime: ts.end,
                              weekType: activeWeekFilter === 'AB' ? 'AB' : activeWeekFilter,
                            });
                            setContextMenu({
                              x: Math.min(e.clientX, window.innerWidth - 230),
                              y: Math.min(e.clientY, window.innerHeight - 240),
                              day,
                              startTime: ts.start,
                              endTime: ts.end,
                              weekType: activeWeekFilter === 'AB' ? 'AB' : activeWeekFilter,
                            });
                          }}
                          className={`relative overflow-visible ${cellHeightCls} p-1 border-r border-b border-slate-300 dark:border-slate-600 align-top transition-colors ${
                            wedFree
                              ? 'bg-slate-200/50 dark:bg-slate-800/40'
                              : lunchRow
                                ? 'bg-slate-50/75 dark:bg-slate-900/35'
                                : 'bg-white dark:bg-[#131B24]'
                          } ${isEmptySelected ? 'ring-2 ring-inset ring-[var(--accent)]/50' : ''}`}
                        >
                          {renderBreakBars(false, day)}
                          {slots.length === 0 ? (
                            <div
                              className={`edt-cell-inner ${innerHeightCls} w-full overflow-hidden flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity no-print`}
                            >
                              {canEditEdt && (
                                <span className="text-[10px] text-slate-400">+ double-clic</span>
                              )}
                            </div>
                          ) : abSplit ? (
                            <div className={`edt-cell-inner relative grid grid-cols-2 gap-1 ${innerHeightCls} w-full overflow-visible`}>
                              <div className="relative flex flex-col gap-1 h-full min-h-0 min-w-0">
                                {(() => {
                                  const aSlots = slots.filter(
                                    (s) => !s.weekType || s.weekType === 'AB' || s.weekType === 'A'
                                  );
                                  return aSlots.map((s) =>
                                    renderSlotCard(s, true, 'A', rowIdx, aSlots.length === 1)
                                  );
                                })()}
                                {slots.filter((s) => s.weekType === 'A' || s.weekType === 'AB' || !s.weekType).length === 0 && (
                                  <div className="relative h-full rounded border border-dashed border-slate-200 dark:border-slate-700">
                                    <span
                                      translate="no"
                                      className="notranslate absolute bottom-0.5 right-1 font-mono text-[9px] font-bold text-slate-400"
                                    >
                                      A
                                    </span>
                                  </div>
                                )}
                              </div>
                              <div className="relative flex flex-col gap-1 h-full min-h-0 min-w-0">
                                {(() => {
                                  const bSlots = slots.filter(
                                    (s) => !s.weekType || s.weekType === 'AB' || s.weekType === 'B'
                                  );
                                  return bSlots.map((s) =>
                                    renderSlotCard(s, true, 'B', rowIdx, bSlots.length === 1)
                                  );
                                })()}
                                {slots.filter((s) => s.weekType === 'B' || s.weekType === 'AB' || !s.weekType).length === 0 && (
                                  <div className="relative h-full rounded border border-dashed border-slate-200 dark:border-slate-700">
                                    <span
                                      translate="no"
                                      className="notranslate absolute bottom-0.5 right-1 font-mono text-[9px] font-bold text-slate-400"
                                    >
                                      B
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className={`edt-cell-inner relative flex flex-col gap-1 ${innerHeightCls} w-full overflow-visible`}>
                              {slots.map((s) =>
                                renderSlotCard(s, slots.length > 1, undefined, rowIdx, slots.length === 1)
                              )}
                            </div>
                          )}
                        </td>
                      );
                    })}
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Legend (print opt-in only) */}
        {printActive && printOpts.showLegend && (
          <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[10.5px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-100 border-l-4 border-[var(--accent)]" />
              Cours maintenu
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-red-100 border-l-4 border-red-500" />
              Cours annulé (date exceptionnelle)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-100 border border-amber-300" />
              Remplacé
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-200 border border-slate-300" />
              Mercredi après-midi libre
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                translate="no"
                className="notranslate font-mono text-[9.5px] font-bold px-1 rounded bg-slate-200 text-slate-700"
              >
                A / B
              </span>
              Demi-case semaine A / B en mode annuel
            </span>
          </div>
        )}

        {/* Print Footer */}
        <div className="print-only-flex mt-3 pt-1.5 border-t border-slate-400 items-center justify-between gap-4 text-[9px] text-slate-600">
          <div className="font-semibold text-slate-800 shrink-0">© ProEDT 2027</div>
          <div className="flex items-center gap-3 text-right truncate">
            <span className="font-mono truncate">
              {settings.branding.websiteUrl?.trim() ||
                `${typeof window !== 'undefined' ? window.location.origin : ''}/${est.slug}`}
            </span>
            <span className="text-slate-400">·</span>
            <span className="shrink-0">
              Imprimé le{' '}
              {new Date().toLocaleDateString('fr-FR')} à{' '}
              {new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="text-slate-400">·</span>
            <span className="font-semibold shrink-0">Page 1 / 1</span>
          </div>
        </div>
      </div>

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          ref={menuRef}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-56 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs no-print"
        >
          {contextMenu.slot ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setInfoSlot(contextMenu.slot!);
                  setContextMenu(null);
                }}
                className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" /> Voir les informations
              </button>
              {canModifySlot(contextMenu.slot) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      openEditModal(contextMenu.slot!);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Modifier ce cours
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClipboardSlot(contextMenu.slot!);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" /> Copier (Ctrl+C)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleDuplicate(contextMenu.slot!);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Dupliquer sur le créneau suivant
                  </button>
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={async () => {
                      await handleToggleCancelForDate(contextMenu.slot!, refDateIso);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
                  >
                    {isSlotCancelledOnDate(contextMenu.slot, refDateIso) ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" /> Rétablir le {refDateIso}
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Annuler le {refDateIso}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await onDeleteSlot(contextMenu.slot!.id);
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Supprimer définitivement
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {canEditEdt ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      openCreateModal(
                        contextMenu.day,
                        contextMenu.startTime,
                        contextMenu.endTime,
                        contextMenu.weekType
                      );
                      setContextMenu(null);
                    }}
                    className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter un cours ici
                  </button>
                  {clipboardSlot && (
                    <button
                      type="button"
                      onClick={async () => {
                        await handlePaste(
                          contextMenu.day,
                          contextMenu.startTime,
                          contextMenu.endTime,
                          contextMenu.weekType
                        );
                        setContextMenu(null);
                      }}
                      className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" /> Coller « {clipboardSlot.subject} »
                    </button>
                  )}
                </>
              ) : (
                <div className="px-3 py-2 text-slate-400">Lecture seule ({activeRole})</div>
              )}
            </>
          )}
        </div>
      )}

      {/* Left-click Info Modal */}
      {infoSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 no-print"
          onClick={() => setInfoSlot(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div translate="no" className="notranslate text-xs font-mono text-slate-500">
                  {infoSlot.day} · {infoSlot.startTime}–{infoSlot.endTime} · Semaine{' '}
                  {infoSlot.weekType || 'AB'}
                </div>
                <h2 className="font-display text-xl font-bold mt-0.5">{infoSlot.subject}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInfoSlot(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 dark:border-slate-800 py-3">
              <div>
                <dt className="text-slate-400">
                  {groupByName.has((infoSlot.className || '').trim().toLowerCase()) ||
                  (infoSlot.studentIds && infoSlot.studentIds.length > 0)
                    ? 'Groupe / Classe'
                    : 'Classe'}
                </dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5 flex-wrap">
                  <span>{infoSlot.className}</span>
                  {(groupByName.has((infoSlot.className || '').trim().toLowerCase()) ||
                    (infoSlot.studentIds && infoSlot.studentIds.length > 0)) && (
                    <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      Groupe
                    </span>
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Salle</dt>
                <dd className="font-semibold font-mono text-slate-900 dark:text-slate-100">
                  {infoSlot.replacementRoom || infoSlot.roomName}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Professeur</dt>
                <dd className="font-semibold text-slate-900 dark:text-slate-100">
                  {infoSlot.replacementTeacher || infoSlot.teacherName} (
                  {(() => {
                    const shown = infoSlot.replacementTeacher || infoSlot.teacherName;
                    const match = teachers.find(
                      (t) => t.name.trim().toLowerCase() === shown.trim().toLowerCase()
                    );
                    return formatTeacherInitials(shown, match);
                  })()})
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">Statut général</dt>
                <dd className="font-semibold">{STATUS_LABELS[infoSlot.status]}</dd>
              </div>
            </dl>

            {infoSlot.cancelledDates && infoSlot.cancelledDates.length > 0 && (
              <div className="space-y-1">
                <div className="text-xs font-semibold text-red-700 dark:text-red-300">
                  Dates annulées exceptionnellement (sans remplacement automatique)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {infoSlot.cancelledDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-[11px] font-mono text-red-800 dark:text-red-200"
                    >
                      {d}
                      {canModifySlot(infoSlot) && (
                        <button
                          type="button"
                          onClick={() => handleToggleCancelForDate(infoSlot, d)}
                          className="hover:text-red-600 cursor-pointer"
                          aria-label={`Rétablir ${d}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {infoSlot.studentIds && infoSlot.studentIds.length > 0 && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Users className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>
                    Élèves détachés ({infoSlot.studentIds.length})
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                  {infoSlot.studentIds.map((sid) => {
                    const st = studentById.get(sid);
                    return (
                      <span
                        key={sid}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px]"
                      >
                        <span className="font-medium">{st ? st.name : sid}</span>
                        {st?.className && (
                          <span className="text-[10px] text-slate-500">({st.className})</span>
                        )}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {infoSlot.note && (
              <div className="text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
                <span className="font-semibold">Note : </span>
                {infoSlot.note}
              </div>
            )}

            {canModifySlot(infoSlot) && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleCancelForDate(infoSlot, refDateIso)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-medium cursor-pointer"
                  >
                    {isSlotCancelledOnDate(infoSlot, refDateIso) ? (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" /> Rétablir le {refDateIso}
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Annuler le {refDateIso}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setClipboardSlot(infoSlot);
                      setInfoSlot(null);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" /> Copier
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = infoSlot;
                    setInfoSlot(null);
                    openEditModal(target);
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Modifier
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slot Create / Edit Modal */}
      {slotModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 no-print"
          onClick={() => setSlotModal(null)}
        >
          <form
            onSubmit={submitSlot}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">
                {slotIsEdit ? 'Modifier le cours' : 'Ajouter un cours'}
              </h2>
              <button
                type="button"
                onClick={() => setSlotModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Type: Hebdomadaire (répétition) vs Exceptionnel */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => setSlotModal({ ...slotModal, isExceptional: false })}
                    className={`px-3 py-1.5 font-medium cursor-pointer ${
                      !slotModal.isExceptional
                        ? 'bg-[var(--accent)] text-white font-semibold'
                        : 'bg-white dark:bg-[#0F161E] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Hebdomadaire (répétition)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSlotModal({
                        ...slotModal,
                        isExceptional: true,
                        exceptionDate: slotModal.exceptionDate || refDateIso,
                      })
                    }
                    className={`px-3 py-1.5 font-medium cursor-pointer ${
                      slotModal.isExceptional
                        ? 'bg-[var(--accent)] text-white font-semibold'
                        : 'bg-white dark:bg-[#0F161E] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Exceptionnel (date unique)
                  </button>
                </div>

                {slotModal.isExceptional && (
                  <input
                    type="date"
                    required
                    value={slotModal.exceptionDate || refDateIso}
                    onChange={(e) => {
                      const dIso = e.target.value;
                      const dName = getSchoolDayFromIsoDate(dIso);
                      const next = {
                        ...slotModal,
                        exceptionDate: dIso,
                        ...(dName ? { day: dName } : {}),
                      };
                      const picked = applySmartRoom(next);
                      setSlotModal({ ...next, roomName: picked });
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {slotModal.isExceptional
                  ? 'Affiché uniquement dans la vue Semaine (jamais sur l’emploi du temps annuel).'
                  : 'Répété automatiquement sur l’année selon la fréquence choisie (A, B ou AB).'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">Jour</label>
                <select
                  value={slotModal.day || 'Lundi'}
                  onChange={(e) => {
                    const next = { ...slotModal, day: e.target.value as SchoolDay };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                >
                  {activeDays.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Début</label>
                <select
                  value={slotModal.startTime || ''}
                  onChange={(e) => {
                    const start = e.target.value;
                    const dur = computeDurationMinutes(
                      slotModal.startTime || '08:00',
                      slotModal.endTime || '08:55'
                    );
                    const next = {
                      ...slotModal,
                      startTime: start,
                      endTime: /^\d{2}:\d{2}$/.test(start)
                        ? minutesToTime(timeToMinutes(start) + dur)
                        : slotModal.endTime,
                    };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                >
                  {Array.from(
                    new Set([
                      ...timeSlots.map((ts) => ts.start),
                      ...(slotModal.startTime ? [slotModal.startTime] : []),
                    ])
                  )
                    .sort()
                    .map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Fin</label>
                <select
                  value={slotModal.endTime || ''}
                  onChange={(e) => {
                    const next = { ...slotModal, endTime: e.target.value };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                >
                  {Array.from(
                    new Set([
                      ...timeSlots.map((ts) => ts.end),
                      ...DURATION_PRESETS.map((p) =>
                        minutesToTime(timeToMinutes(slotModal.startTime || '08:00') + p.minutes)
                      ),
                      ...(slotModal.endTime ? [slotModal.endTime] : []),
                    ])
                  )
                    .sort()
                    .map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Fréquence</label>
                <select
                  value={slotModal.weekType || 'AB'}
                  onChange={(e) => {
                    const next = { ...slotModal, weekType: e.target.value as WeekType };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  className="notranslate w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                  translate="no"
                >
                  <option value="AB">AB (Toutes)</option>
                  <option value="A">Semaine A</option>
                  <option value="B">Semaine B</option>
                </select>
              </div>
            </div>

            {/* Custom Duration Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500 mr-1">Durée :</span>
              {DURATION_PRESETS.map((p) => {
                const currentDur = computeDurationMinutes(
                  slotModal.startTime || '08:00',
                  slotModal.endTime || '08:55'
                );
                const active = currentDur === p.minutes;
                return (
                  <button
                    key={p.minutes}
                    type="button"
                    onClick={() => {
                      const nextEnd = minutesToTime(
                        timeToMinutes(slotModal.startTime || '08:00') + p.minutes
                      );
                      const next = { ...slotModal, endTime: nextEnd };
                      const picked = applySmartRoom(next);
                      setSlotModal({ ...next, roomName: picked });
                    }}
                    className={`px-2 py-1 rounded-md border text-[11px] font-medium cursor-pointer ${
                      active
                        ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Matière * (attribue la salle associée)
                </label>
                <ManagedSelect
                  listKey="subjects"
                  required
                  value={slotModal.subject || ''}
                  onChange={(subj) => {
                    const c = subjectColorMap.get(subj.toLowerCase());
                    const baseNext = {
                      ...slotModal,
                      subject: subj,
                      color: c || slotModal.color || '',
                    };
                    let nextTeacher = baseNext.teacherName;
                    if (
                      !slotIsEdit &&
                      !canEditOwnOnly &&
                      filterMode !== 'teacher' &&
                      filterMode !== 'staff'
                    ) {
                      const candList = getSuggestedTeachersForSlot({
                        subjectName: subj,
                        day: (baseNext.day as SchoolDay) || 'Lundi',
                        startTime: baseNext.startTime || '08:00',
                        endTime: baseNext.endTime || '08:55',
                        weekType: (baseNext.weekType as WeekType) || 'AB',
                        roster,
                        schedule,
                        excludeSlotId: baseNext.id,
                        exceptionDate: baseNext.isExceptional ? baseNext.exceptionDate : undefined,
                      });
                      const currentOk = candList.some(
                        (item) =>
                          item.matchesSubject &&
                          !item.busySlot &&
                          item.teacher.name.toLowerCase() === (baseNext.teacherName || '').trim().toLowerCase()
                      );
                      if (!currentOk) {
                        const firstFree = candList.find((item) => item.matchesSubject && !item.busySlot);
                        if (firstFree) {
                          nextTeacher = firstFree.teacher.name;
                        }
                      }
                    }
                    const next = { ...baseNext, teacherName: nextTeacher };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  emptyLabel="— Sélectionner une matière —"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">
                  Classe / Groupe{' '}
                  {(slotModal.studentIds?.length || 0) > 0 ? '(optionnel si élèves détachés)' : '*'}
                </label>
                <ManagedSelect
                  listKey="classes"
                  required={(slotModal.studentIds?.length || 0) === 0}
                  value={slotModal.className || ''}
                  onChange={(val) => setSlotModal({ ...slotModal, className: val })}
                  emptyLabel="— Sélectionner une classe —"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
            </div>

            {/* Groupes rapides & Élèves détachés */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  <Users className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                  <span>
                    Élèves détachés / Groupe
                    {(slotModal.studentIds?.length || 0) > 0 && (
                      <span className="ml-1 font-mono text-[10.5px] text-[var(--accent-text)]">
                        ({slotModal.studentIds?.length})
                      </span>
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDetachedPicker((v) => !v)}
                  className="text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                >
                  {showDetachedPicker ? 'Masquer la sélection' : 'Choisir des élèves'}
                </button>
              </div>

              {groups.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10.5px] text-slate-500">Groupes :</span>
                  {groups.map((grp) => {
                    const isSelectedGroup =
                      (slotModal.className || '').trim().toLowerCase() ===
                      grp.name.trim().toLowerCase();
                    const count = grp.memberIds?.length || 0;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => {
                          const members = grp.memberIds ? [...grp.memberIds] : [];
                          setSlotModal({
                            ...slotModal,
                            className: grp.name,
                            studentIds: members,
                          });
                          if (members.length > 0) setShowDetachedPicker(true);
                        }}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-medium cursor-pointer transition-colors ${
                          isSelectedGroup
                            ? 'bg-[var(--accent)] border-[var(--accent)] text-white'
                            : 'bg-white dark:bg-[#0F161E] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[var(--accent)]/60'
                        }`}
                      >
                        <span>{grp.name}</span>
                        {count > 0 && (
                          <span className="font-mono text-[9.5px] opacity-80">({count})</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {showDetachedPicker && (
                <StudentPicker
                  students={students}
                  selectedIds={slotModal.studentIds || []}
                  onChange={(nextIds) => setSlotModal({ ...slotModal, studentIds: nextIds })}
                  label="Élèves inscrits individuellement à ce cours"
                  classOptions={classes.map((c) => c.name)}
                  maxSelected={60}
                  maxHeightClass="max-h-40"
                />
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="flex items-center justify-between text-[11px] font-medium mb-1">
                  <span>Professeur</span>
                  {slotModal.subject?.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        const autoTeacher = pickAvailableTeacherForSubject(slotModal);
                        if (!autoTeacher) return;
                        const next = { ...slotModal, teacherName: autoTeacher };
                        const picked = applySmartRoom(next);
                        setSlotModal({ ...next, roomName: picked });
                      }}
                      className="text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      Auto
                    </button>
                  )}
                </label>
                <ManagedSelect
                  listKey="teachers"
                  value={slotModal.teacherName || ''}
                  onChange={(tName) => {
                    const next = { ...slotModal, teacherName: tName };
                    const picked = applySmartRoom(next);
                    setSlotModal({ ...next, roomName: picked });
                  }}
                  emptyLabel="— Sélectionner un professeur —"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
                {selectedTeacherBusy && (
                  <p className="mt-1 text-[10.5px] leading-snug text-amber-700 dark:text-amber-300 font-medium">
                    Occupé(e) sur ce créneau : {selectedTeacherBusy.className} ·{' '}
                    {selectedTeacherBusy.subject} ({selectedTeacherBusy.startTime}–
                    {selectedTeacherBusy.endTime})
                  </p>
                )}
                {slotModal.subject?.trim() && (() => {
                  const matching = slotTeacherSuggestions.filter((item) => item.matchesSubject);
                  const freeMatching = matching.filter((item) => !item.busySlot);
                  const busyMatching = matching.filter((item) => Boolean(item.busySlot));
                  if (matching.length === 0) return null;
                  return (
                    <div className="mt-1.5 space-y-1">
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                        {freeMatching.length > 0
                          ? `Profs de « ${slotModal.subject.trim()} » disponibles :`
                          : `Aucun prof de « ${slotModal.subject.trim()} » libre sur ce créneau (${busyMatching.length} occupé${busyMatching.length > 1 ? 's' : ''})`}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {freeMatching.map(({ teacher }) => {
                          const isSelected =
                            (slotModal.teacherName || '').trim().toLowerCase() ===
                            teacher.name.trim().toLowerCase();
                          return (
                            <button
                              key={teacher.id}
                              type="button"
                              onClick={() => {
                                const next = { ...slotModal, teacherName: teacher.name };
                                const picked = applySmartRoom(next);
                                setSlotModal({ ...next, roomName: picked });
                              }}
                              title={
                                teacher.defaultRoom
                                  ? `Libre · Salle habituelle : ${teacher.defaultRoom}`
                                  : 'Disponible sur ce créneau'
                              }
                              className={`px-2 py-0.5 rounded-md border text-[10.5px] font-medium cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                              }`}
                            >
                              {teacher.name}
                            </button>
                          );
                        })}
                        {busyMatching.map(({ teacher, busySlot }) => (
                          <button
                            key={teacher.id}
                            type="button"
                            onClick={() => {
                              const next = { ...slotModal, teacherName: teacher.name };
                              const picked = applySmartRoom(next);
                              setSlotModal({ ...next, roomName: picked });
                            }}
                            title={
                              busySlot
                                ? `Occupé : ${busySlot.className} · ${busySlot.subject} (${busySlot.startTime}–${busySlot.endTime})`
                                : 'Occupé sur ce créneau'
                            }
                            className="px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-[10.5px] line-through cursor-pointer"
                          >
                            {teacher.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
              <div>
                <label className="flex items-center justify-between text-[11px] font-medium mb-1">
                  <span>Salle</span>
                  <button
                    type="button"
                    onClick={() => {
                      const picked = applySmartRoom(slotModal);
                      setSlotModal({ ...slotModal, roomName: picked });
                    }}
                    className="text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Auto
                  </button>
                </label>
                <ManagedSelect
                  listKey="rooms"
                  value={slotModal.roomName || ''}
                  onChange={(val) => {
                    setAutoRoomHint(null);
                    setSlotModal({ ...slotModal, roomName: val });
                  }}
                  emptyLabel="— Sélectionner une salle —"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
                {autoRoomHint && (
                  <p
                    className={`mt-1 text-[10.5px] leading-snug ${
                      autoRoomHint.isFallback
                        ? 'text-amber-700 dark:text-amber-300 font-medium'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {autoRoomHint.text}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium mb-1">Statut</label>
                <select
                  value={slotModal.status || 'normal'}
                  onChange={(e) => {
                    const nextStatus = e.target.value as SlotStatus;
                    setSlotModal({
                      ...slotModal,
                      status: nextStatus,
                      // Cancellation never triggers automatic replacement
                      replacementTeacher:
                        nextStatus === 'cancelled' ? '' : slotModal.replacementTeacher,
                      replacementRoom: nextStatus === 'cancelled' ? '' : slotModal.replacementRoom,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                >
                  <option value="normal">Maintenu</option>
                  <option value="cancelled">Annulé (sans remplacement)</option>
                  <option value="replaced">Remplacé (manuel)</option>
                  <option value="room_changed">Salle modifiée</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Couleur de la case</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={slotModal.color || est.accentColor || SUBJECT_COLOR_FALLBACK}
                    onChange={(e) => setSlotModal({ ...slotModal, color: e.target.value })}
                    className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
                  />
                  <input
                    value={slotModal.note || ''}
                    onChange={(e) => setSlotModal({ ...slotModal, note: e.target.value })}
                    placeholder="Observation / motif"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                  />
                </div>
              </div>
            </div>

            {slotModal.status === 'replaced' && (
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <input
                  value={slotModal.replacementTeacher || ''}
                  onChange={(e) =>
                    setSlotModal({ ...slotModal, replacementTeacher: e.target.value })
                  }
                  placeholder="Professeur remplaçant"
                  className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#0F161E] text-xs"
                />
                <input
                  value={slotModal.replacementRoom || ''}
                  onChange={(e) => setSlotModal({ ...slotModal, replacementRoom: e.target.value })}
                  placeholder="Salle de remplacement"
                  className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#0F161E] text-xs"
                />
              </div>
            )}

            {/* Exceptional date cancellations */}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                Annulations exceptionnelles (dates précises — pas toute l’année)
              </div>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={cancelDateInput}
                  onChange={(e) => setCancelDateInput(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!cancelDateInput) return;
                    const curr = slotModal.cancelledDates || [];
                    if (!curr.includes(cancelDateInput)) {
                      setSlotModal({
                        ...slotModal,
                        cancelledDates: [...curr, cancelDateInput].sort(),
                        replacementTeacher: '',
                        replacementRoom: '',
                      });
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-300 text-xs font-medium cursor-pointer"
                >
                  Ajouter cette date
                </button>
              </div>
              {(slotModal.cancelledDates || []).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(slotModal.cancelledDates || []).map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 dark:bg-red-950/50 text-[11px] font-mono text-red-800 dark:text-red-200"
                    >
                      {d}
                      <button
                        type="button"
                        onClick={() =>
                          setSlotModal({
                            ...slotModal,
                            cancelledDates: (slotModal.cancelledDates || []).filter((x) => x !== d),
                          })
                        }
                        className="cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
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
                <button
                  type="button"
                  onClick={() => setSlotModal(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  Enregistrer
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 1-Page Print Modal */}
      {printOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 no-print"
          onClick={() => setPrintOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Imprimer l’emploi du temps (1 page)</h2>
              <button
                type="button"
                onClick={() => setPrintOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Titre personnalisé (optionnel)</label>
              <input
                value={printOpts.title}
                onChange={(e) => setPrintOpts({ ...printOpts, title: e.target.value })}
                placeholder={renderTitle()}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-medium mb-1">Orientation</label>
                <select
                  value={printOpts.orientation}
                  onChange={(e) =>
                    setPrintOpts({
                      ...printOpts,
                      orientation: e.target.value as 'landscape' | 'portrait',
                    })
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                >
                  <option value="landscape">Paysage</option>
                  <option value="portrait">Portrait</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Format</label>
                <select
                  value={printOpts.format}
                  onChange={(e) =>
                    setPrintOpts({ ...printOpts, format: e.target.value as 'A4' | 'A3' })
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                >
                  <option value="A4">A4</option>
                  <option value="A3">A3</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Mode</label>
                <select
                  value={printOpts.weekMode}
                  onChange={(e) =>
                    setPrintOpts({ ...printOpts, weekMode: e.target.value as 'AB' | 'A' | 'B' })
                  }
                  className="w-full px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                >
                  <option value="AB">Annuel A+B</option>
                  <option value="A">Semaine A</option>
                  <option value="B">Semaine B</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.showRooms}
                  onChange={(e) => setPrintOpts({ ...printOpts, showRooms: e.target.checked })}
                />
                <span>Afficher les salles</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.showInitials}
                  onChange={(e) => setPrintOpts({ ...printOpts, showInitials: e.target.checked })}
                />
                <span>Initiales des professeurs</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.showLegend}
                  onChange={(e) => setPrintOpts({ ...printOpts, showLegend: e.target.checked })}
                />
                <span>Inclure la légende</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={printOpts.colorMode === 'bw'}
                  onChange={(e) =>
                    setPrintOpts({
                      ...printOpts,
                      colorMode: e.target.checked ? 'bw' : 'color',
                    })
                  }
                />
                <span>Noir &amp; blanc (impression économique)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPrintOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={triggerPrint}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Lancer l’impression
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
