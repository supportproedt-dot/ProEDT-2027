import { useEffect, useRef, useState } from 'react';
import { Plus, StickyNote as StickyIcon, Trash2 } from 'lucide-react';
import type { NoteColor, StickyNote } from '../../types/proedt';

const COLOR_STYLES: Record<
  NoteColor,
  {
    label: string;
    swatch: string;
    wrap: string;
    text: string;
  }
> = {
  yellow: {
    label: 'Jaune',
    swatch: '#F7DF7B',
    wrap: 'bg-[#FEF6CC] dark:bg-[#463A14] border-[#F2DE8A] dark:border-[#6F5C21]',
    text: 'text-[#4F3B07] dark:text-[#FCEEB5]',
  },
  blue: {
    label: 'Bleu',
    swatch: '#A7CCF2',
    wrap: 'bg-[#E6F1FC] dark:bg-[#172B40] border-[#BBD6F2] dark:border-[#2C4E70]',
    text: 'text-[#153A5E] dark:text-[#CBE3FA]',
  },
  green: {
    label: 'Vert',
    swatch: '#A3DEB4',
    wrap: 'bg-[#E6F6EB] dark:bg-[#163423] border-[#B5E2C3] dark:border-[#2A5D40]',
    text: 'text-[#164228] dark:text-[#C5F0D2]',
  },
  pink: {
    label: 'Rose',
    swatch: '#F5AEB9',
    wrap: 'bg-[#FDECEF] dark:bg-[#401A22] border-[#F4C4CC] dark:border-[#6B2D39]',
    text: 'text-[#5C1A28] dark:text-[#FAD0D7]',
  },
  white: {
    label: 'Blanc',
    swatch: '#FFFFFF',
    wrap: 'bg-white dark:bg-[#131B24] border-slate-200 dark:border-slate-700',
    text: 'text-slate-800 dark:text-slate-100',
  },
};

export function StickyNotesWidget({
  notes,
  onChangeNote,
  onAddNote,
  onDeleteNote,
}: {
  notes: StickyNote[];
  onChangeNote: (note: StickyNote) => void;
  onAddNote: () => void;
  onDeleteNote: (noteId: string) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const current = notes[activeIndex] || notes[0];
  const [draftTitle, setDraftTitle] = useState(current?.title || '');
  const [draftContent, setDraftContent] = useState(current?.content || '');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeIndex >= notes.length) setActiveIndex(Math.max(0, notes.length - 1));
  }, [notes.length, activeIndex]);

  useEffect(() => {
    setDraftTitle(current?.title || '');
    setDraftContent(current?.content || '');
  }, [current?.id]);

  if (!current) return null;
  const style = COLOR_STYLES[current.color] || COLOR_STYLES.yellow;

  const scheduleSave = (title: string, content: string, color: NoteColor) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onChangeNote({ ...current, title, content, color });
    }, 1200);
  };

  const handleColor = (color: NoteColor) => {
    onChangeNote({ ...current, title: draftTitle, content: draftContent, color });
  };

  const handleClear = () => {
    if (notes.length > 1) {
      onDeleteNote(current.id);
      setActiveIndex((i) => Math.max(0, i - 1));
    } else {
      setDraftTitle('');
      setDraftContent('');
      onChangeNote({ ...current, title: '', content: '' });
    }
  };

  return (
    <div
      className={`rounded-xl border p-4 shadow-xs transition-colors flex flex-col gap-3 no-print ${style.wrap}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <StickyIcon className={`w-4 h-4 shrink-0 ${style.text}`} />
          <h3 className={`text-[14px] font-bold font-display truncate ${style.text}`}>
            Pense-bête
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {(Object.keys(COLOR_STYLES) as NoteColor[]).map((c) => {
            const active = current.color === c;
            return (
              <button
                key={c}
                type="button"
                onClick={() => handleColor(c)}
                title={`Couleur ${COLOR_STYLES[c].label}`}
                aria-label={`Couleur ${COLOR_STYLES[c].label}`}
                style={{ backgroundColor: COLOR_STYLES[c].swatch }}
                className={`w-4 h-4 rounded-full border cursor-pointer transition-transform ${
                  active
                    ? 'border-slate-800 dark:border-white scale-115 ring-1 ring-slate-400/50'
                    : 'border-slate-400/50 hover:scale-110'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {notes.map((n, idx) => (
          <button
            key={n.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className={`px-2.5 py-1 rounded-md text-[11.5px] whitespace-nowrap transition-colors cursor-pointer ${style.text} ${
              idx === activeIndex
                ? 'bg-slate-900/12 dark:bg-white/15 font-semibold'
                : 'font-medium opacity-75 hover:opacity-100 hover:bg-slate-900/5 dark:hover:bg-white/10'
            }`}
          >
            {n.title.trim() ? n.title.trim().slice(0, 18) : `Note ${idx + 1}`}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            onAddNote();
            setActiveIndex(notes.length);
          }}
          title="Ajouter un pense-bête"
          aria-label="Ajouter un pense-bête"
          className={`inline-flex items-center justify-center w-6 h-6 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer shrink-0 ${style.text}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <input
          type="text"
          maxLength={80}
          value={draftTitle}
          onChange={(e) => {
            setDraftTitle(e.target.value);
            scheduleSave(e.target.value, draftContent, current.color);
          }}
          placeholder="Titre du pense-bête (optionnel)…"
          className={`w-full bg-transparent border-b border-current/15 pb-1 text-[13px] font-semibold placeholder:opacity-50 focus:outline-none focus:border-current/40 ${style.text}`}
        />
        <textarea
          rows={5}
          maxLength={2000}
          value={draftContent}
          onChange={(e) => {
            setDraftContent(e.target.value);
            scheduleSave(draftTitle, e.target.value, current.color);
          }}
          placeholder="Écrivez vos rappels, listes ou notes personnelles ici… (sauts de ligne acceptés)"
          className={`w-full bg-transparent resize-y min-h-[104px] text-[13px] leading-relaxed placeholder:opacity-50 focus:outline-none ${style.text}`}
        />
      </div>

      <div className="flex items-center justify-between pt-1 border-t border-current/10 text-[11.5px]">
        <span className={`opacity-65 ${style.text}`}>Personnel · Sauvegarde auto</span>
        <button
          type="button"
          onClick={handleClear}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-red-500/15 hover:text-red-700 dark:hover:text-red-300 transition-colors cursor-pointer opacity-80 ${style.text}`}
        >
          <Trash2 className="w-3 h-3" />
          <span>{notes.length > 1 ? 'Supprimer' : 'Effacer'}</span>
        </button>
      </div>
    </div>
  );
}
