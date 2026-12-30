import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';

export function PrintMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const triggerPrint = (orientation: 'portrait' | 'landscape' | 'auto') => {
    setOpen(false);
    const styleId = 'proedt-print-orientation';
    const existing = document.getElementById(styleId);
    if (existing) existing.remove();
    if (orientation !== 'auto') {
      const style = document.createElement('style');
      style.id = styleId;
      style.textContent = `@media print { @page { size: A4 ${orientation}; margin: 10mm; } }`;
      document.head.appendChild(style);
    }
    window.setTimeout(() => window.print(), 60);
  };

  return (
    <div ref={ref} className="relative inline-block no-print">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Imprimer ou enregistrer en PDF (Portrait, Paysage ou choix libre)"
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Printer className="w-3.5 h-3.5" />
        <span>Imprimer / PDF</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-1.5 w-48 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-50"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => triggerPrint('portrait')}
            className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Format Portrait (A4)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => triggerPrint('landscape')}
            className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Format Paysage (A4)
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => triggerPrint('auto')}
            className="w-full text-left px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Choix libre du navigateur
          </button>
        </div>
      )}
    </div>
  );
}
