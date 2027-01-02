import React, { useMemo, useState } from 'react';
import { Search, Users, X } from 'lucide-react';
import type { RosterItem } from '../../types/proedt';

export function StudentPicker({
  students,
  selectedIds,
  onChange,
  label,
  classOptions,
  maxSelected = 60,
  maxHeightClass = 'max-h-44',
  disabled = false,
  emptyText = 'Aucun élève disponible.',
  extraContacts,
}: {
  students: RosterItem[];
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  label?: string;
  classOptions?: string[];
  maxSelected?: number;
  maxHeightClass?: string;
  disabled?: boolean;
  emptyText?: string;
  /** Optional extra contacts (e.g. teachers/staff in Messages) with their kind badge */
  extraContacts?: RosterItem[];
}) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'student' | 'teacher' | 'staff'>('all');

  const pool = useMemo(() => {
    const base = extraContacts ? [...students, ...extraContacts] : students;
    const seen = new Set<string>();
    return base
      .filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [students, extraContacts]);

  const byId = useMemo(() => {
    const map = new Map<string, RosterItem>();
    for (const item of pool) map.set(item.id, item);
    return map;
  }, [pool]);

  const derivedClasses = useMemo(() => {
    const set = new Set<string>(classOptions || []);
    for (const s of students) {
      if (s.className && s.className.trim()) set.add(s.className.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [classOptions, students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cf = classFilter.trim().toLowerCase();
    return pool.filter((item) => {
      if (extraContacts && kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (cf && (item.className || '').trim().toLowerCase() !== cf) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.firstName || '').toLowerCase().includes(q) ||
        (item.lastName || '').toLowerCase().includes(q) ||
        (item.className || '').toLowerCase().includes(q) ||
        (item.detail || '').toLowerCase().includes(q)
      );
    });
  }, [pool, extraContacts, kindFilter, classFilter, search]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const limitReached = selectedIds.length >= maxSelected;

  const toggleId = (id: string) => {
    if (disabled) return;
    if (selectedSet.has(id)) {
      onChange(selectedIds.filter((x) => x !== id));
    } else if (selectedIds.length < maxSelected) {
      onChange([...selectedIds, id]);
    }
  };

  const selectAllFiltered = () => {
    if (disabled) return;
    const next = [...selectedIds];
    for (const item of filtered) {
      if (next.length >= maxSelected) break;
      if (!selectedSet.has(item.id)) next.push(item.id);
    }
    onChange(next);
  };

  const clearAll = () => {
    if (disabled) return;
    onChange([]);
  };

  const kindLabel = (kind: RosterItem['kind']) => {
    if (kind === 'teacher') return 'Prof';
    if (kind === 'staff') return 'Pers.';
    return '';
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
          <Users className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>{label || 'Élèves sélectionnés individuellement'}</span>
          <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
            ({selectedIds.length}/{maxSelected})
          </span>
        </span>
        <div className="flex items-center gap-2 text-[10.5px]">
          {filtered.length > 0 && !limitReached && (
            <button
              type="button"
              disabled={disabled}
              onClick={selectAllFiltered}
              className="font-medium text-[var(--accent-text)] hover:underline cursor-pointer disabled:opacity-40"
            >
              Tout cocher ({filtered.length})
            </button>
          )}
          {selectedIds.length > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={clearAll}
              className="font-medium text-slate-500 hover:text-red-600 cursor-pointer disabled:opacity-40"
            >
              Tout retirer
            </button>
          )}
        </div>
      </div>

      {/* Selected chips */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto p-1.5 rounded-lg bg-[var(--accent-soft)]/50 border border-[var(--accent)]/25">
          {selectedIds.map((id) => {
            const item = byId.get(id);
            const display = item ? item.name : id;
            const meta = item?.className || (item ? kindLabel(item.kind) : '');
            return (
              <span
                key={id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-[#0F161E] border border-[var(--accent)]/40 text-[10.5px] font-medium text-slate-800 dark:text-slate-100"
              >
                <span className="truncate max-w-[160px]">{display}</span>
                {meta && (
                  <span className="text-[9.5px] text-slate-500 dark:text-slate-400">({meta})</span>
                )}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => toggleId(id)}
                    aria-label={`Retirer ${display}`}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        <div className="relative flex-1 min-w-[150px]">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              extraContacts
                ? 'Rechercher élève, prof, personnel, classe…'
                : 'Rechercher un élève (nom, prénom, classe)…'
            }
            disabled={disabled}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          />
        </div>
        {extraContacts && (
          <div className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700 overflow-hidden text-[11px] bg-white dark:bg-[#0F161E]">
            {(
              [
                ['all', 'Tous'],
                ['student', 'Élèves'],
                ['teacher', 'Profs'],
                ['staff', 'Pers.'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setKindFilter(val)}
                className={`px-2 py-1 cursor-pointer ${
                  kindFilter === val
                    ? 'bg-[var(--accent)] text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
        {derivedClasses.length > 0 && (
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            disabled={disabled}
            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          >
            <option value="">Toutes les classes</option>
            {derivedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Checklist */}
      <div
        className={`${maxHeightClass} overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0F161E] p-1.5`}
      >
        {filtered.length === 0 ? (
          <div className="py-4 px-2 text-center text-xs text-slate-400">{emptyText}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
            {filtered.map((item) => {
              const checked = selectedSet.has(item.id);
              const blocked = !checked && limitReached;
              const kBadge = kindLabel(item.kind);
              return (
                <label
                  key={item.id}
                  className={`flex items-center justify-between gap-2 px-2 py-1 rounded-md border text-[11.5px] transition-colors ${
                    checked
                      ? 'bg-[var(--accent-soft)] border-[var(--accent)]/60 font-semibold text-slate-900 dark:text-slate-100'
                      : blocked
                        ? 'border-transparent text-slate-400 opacity-60 cursor-not-allowed'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-200 cursor-pointer'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={disabled || blocked}
                      onChange={() => toggleId(item.id)}
                      className="shrink-0"
                    />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="shrink-0 text-[10px] font-mono text-slate-400">
                    {item.className || kBadge || ''}
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </div>
      {limitReached && (
        <p className="text-[10.5px] text-amber-700 dark:text-amber-300">
          Limite atteinte ({maxSelected} personnes maximum).
        </p>
      )}
    </div>
  );
}
