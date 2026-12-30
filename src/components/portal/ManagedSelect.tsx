import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomListKey, EstablishmentSettings, RosterItem } from '../../types/proedt';
import {
  CUSTOM_LIST_META,
  DEFAULT_CUSTOM_LISTS,
  getDropdownOptions,
} from '../../lib/portalUtils';
import {
  exportCsv,
  exportPdfTable,
  exportTxtLines,
  parseListFile,
  slugifyFilename,
} from '../../lib/importExport';
import { ImportExportBar } from './ImportExportBar';

interface ListManagerContextValue {
  settings: EstablishmentSettings;
  roster: RosterItem[];
  canEditLists: boolean;
  getOptions: (key: CustomListKey) => string[];
  getEditableCustomList: (key: CustomListKey) => string[];
  saveCustomList: (key: CustomListKey, items: string[]) => Promise<void>;
  openEditor: (key: CustomListKey) => void;
}

const ListManagerContext = createContext<ListManagerContextValue | null>(null);

export function ListManagerProvider({
  settings,
  roster,
  canEditLists,
  onSaveSettings,
  children,
}: {
  settings: EstablishmentSettings;
  roster: RosterItem[];
  canEditLists: boolean;
  onSaveSettings: (next: EstablishmentSettings) => Promise<void>;
  children: React.ReactNode;
}) {
  const [editingKey, setEditingKey] = useState<CustomListKey | null>(null);

  const getOptions = (key: CustomListKey) => getDropdownOptions(key, settings, roster);

  const getEditableCustomList = (key: CustomListKey) => {
    const raw = settings.customLists?.[key];
    return Array.isArray(raw) ? raw : DEFAULT_CUSTOM_LISTS[key];
  };

  const saveCustomList = async (key: CustomListKey, items: string[]) => {
    const cleaned: string[] = [];
    const seen = new Set<string>();
    for (const it of items) {
      const s = it.trim();
      if (!s) continue;
      const norm = s.toLowerCase();
      if (!seen.has(norm)) {
        seen.add(norm);
        cleaned.push(s);
      }
    }
    const nextSettings: EstablishmentSettings = {
      ...settings,
      customLists: {
        ...DEFAULT_CUSTOM_LISTS,
        ...(settings.customLists || {}),
        [key]: cleaned,
      },
    };
    await onSaveSettings(nextSettings);
  };

  const value = useMemo<ListManagerContextValue>(
    () => ({
      settings,
      roster,
      canEditLists,
      getOptions,
      getEditableCustomList,
      saveCustomList,
      openEditor: (key) => {
        if (canEditLists) setEditingKey(key);
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [settings, roster, canEditLists]
  );

  return (
    <ListManagerContext.Provider value={value}>
      {children}
      {canEditLists && editingKey && (
        <ListEditorModal
          listKey={editingKey}
          initialItems={getEditableCustomList(editingKey)}
          rosterItems={
            CUSTOM_LIST_META[editingKey].mergesRoster
              ? roster
                  .filter((r) => r.kind === CUSTOM_LIST_META[editingKey].mergesRoster)
                  .map((r) => r.name)
              : []
          }
          onClose={() => setEditingKey(null)}
          onSave={async (items) => {
            await saveCustomList(editingKey, items);
            setEditingKey(null);
          }}
        />
      )}
    </ListManagerContext.Provider>
  );
}

export function useListManager() {
  const ctx = useContext(ListManagerContext);
  if (!ctx) {
    throw new Error('useListManager must be used inside ListManagerProvider');
  }
  return ctx;
}

export function ManagedSelect({
  listKey,
  value,
  onChange,
  disabled = false,
  required = false,
  emptyLabel,
  className = '',
  wrapperClassName = '',
  extraOptions = [],
  ariaLabel,
}: {
  listKey: CustomListKey;
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  required?: boolean;
  emptyLabel?: string;
  className?: string;
  wrapperClassName?: string;
  extraOptions?: string[];
  ariaLabel?: string;
}) {
  const { getOptions, canEditLists, openEditor } = useListManager();

  const mergedOptions = useMemo(() => {
    const base = getOptions(listKey);
    const seen = new Set(base.map((x) => x.toLowerCase()));
    const out = [...base];
    for (const ex of extraOptions) {
      const clean = ex.trim();
      if (clean && !seen.has(clean.toLowerCase())) {
        seen.add(clean.toLowerCase());
        out.push(clean);
      }
    }
    if (value && value.trim() && !seen.has(value.trim().toLowerCase())) {
      out.push(value.trim());
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, value, extraOptions.join('|'), getOptions]);

  return (
    <div className={`flex items-center gap-1 min-w-0 ${wrapperClassName}`}>
      <select
        translate="no"
        aria-label={ariaLabel || CUSTOM_LIST_META[listKey].label}
        disabled={disabled}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`notranslate min-w-0 flex-1 ${className}`}
      >
        {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
        {mergedOptions.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
      {canEditLists && !disabled && (
        <button
          type="button"
          onClick={() => openEditor(listKey)}
          title={`Modifier la liste « ${CUSTOM_LIST_META[listKey].label} » (admin)`}
          aria-label={`Modifier la liste ${CUSTOM_LIST_META[listKey].label}`}
          className="shrink-0 p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-500 hover:text-[var(--accent-text)] hover:border-[var(--accent)] cursor-pointer transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function ListEditorInline({
  listKey,
  items,
  rosterItems = [],
  onChange,
}: {
  listKey: CustomListKey;
  items: string[];
  rosterItems?: string[];
  onChange: (next: string[]) => void;
}) {
  const meta = CUSTOM_LIST_META[listKey];
  const [newVal, setNewVal] = useState('');

  const addItem = () => {
    const clean = newVal.trim();
    if (!clean) return;
    if (items.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setNewVal('');
      return;
    }
    onChange([...items, clean]);
    setNewVal('');
  };

  const move = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [removed] = next.splice(idx, 1);
    next.splice(target, 0, removed);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">{meta.label}</h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">{meta.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ImportExportBar
            compact
            canImport
            importAccept=".csv,.txt"
            onExportCsv={() =>
              exportCsv(
                `liste-${slugifyFilename(meta.label)}`,
                ['Valeur'],
                [...rosterItems, ...items].map((v) => [v])
              )
            }
            onExportPdf={() =>
              exportPdfTable({
                title: `Liste — ${meta.label}`,
                subtitle: meta.description,
                headers: ['Valeur'],
                rows: [...rosterItems, ...items].map((v) => [v]),
              })
            }
            onDownloadTemplate={() =>
              exportTxtLines(`modele-${slugifyFilename(meta.label)}.txt`, [meta.placeholder.replace(/^Ex\.\s*/i, '')])
            }
            onImportFile={async (text) => {
              const parsed = parseListFile(text);
              if (parsed.length === 0) throw new Error('Aucune entrée trouvée dans le fichier.');
              const seen = new Set(items.map((x) => x.toLowerCase()));
              const merged = [...items];
              let added = 0;
              for (const p of parsed) {
                if (!seen.has(p.toLowerCase())) {
                  seen.add(p.toLowerCase());
                  merged.push(p);
                  added++;
                }
              }
              onChange(merged);
              return `${added} entrée${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}.`;
            }}
          />
          {DEFAULT_CUSTOM_LISTS[listKey].length > 0 && (
            <button
              type="button"
              onClick={() => onChange([...DEFAULT_CUSTOM_LISTS[listKey]])}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[var(--accent-text)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Défaut
            </button>
          )}
        </div>
      </div>

      {rosterItems.length > 0 && (
        <div className="rounded-lg bg-slate-50 dark:bg-[#0F161E] border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
          <span className="font-semibold">Déjà présents dans Ressources ({rosterItems.length}) :</span>{' '}
          {rosterItems.slice(0, 12).join(', ')}
          {rosterItems.length > 12 ? '…' : ''}
        </div>
      )}

      <div className="flex gap-2">
        <input
          value={newVal}
          onChange={(e) => setNewVal(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addItem();
            }
          }}
          placeholder={meta.placeholder}
          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
        />
        <button
          type="button"
          onClick={addItem}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Ajouter
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 italic py-2">
          {rosterItems.length > 0
            ? 'Aucune entrée personnalisée supplémentaire.'
            : 'Liste vide — ajoutez une première entrée ci-dessus.'}
        </p>
      ) : (
        <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
          {items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                value={item}
                onChange={(e) => {
                  const next = [...items];
                  next[idx] = e.target.value;
                  onChange(next);
                }}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
              />
              <button
                type="button"
                onClick={() => move(idx, -1)}
                disabled={idx === 0}
                title="Monter"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => move(idx, 1)}
                disabled={idx === items.length - 1}
                title="Descendre"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                title="Supprimer"
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ListEditorModal({
  listKey,
  initialItems,
  rosterItems,
  onClose,
  onSave,
}: {
  listKey: CustomListKey;
  initialItems: string[];
  rosterItems: string[];
  onClose: () => void;
  onSave: (items: string[]) => Promise<void>;
}) {
  const [items, setItems] = useState<string[]>([...initialItems]);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(items);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4 no-print"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-2 font-display font-bold text-base">
            <ListChecks className="w-4 h-4 text-[var(--accent-text)]" />
            <span>Modifier la liste (admin)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ListEditorInline
          listKey={listKey}
          items={items}
          rosterItems={rosterItems}
          onChange={setItems}
        />

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Enregistrement…' : 'Enregistrer la liste'}
          </button>
        </div>
      </div>
    </div>
  );
}
