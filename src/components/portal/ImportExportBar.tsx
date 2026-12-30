import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Upload } from 'lucide-react';
import { readFileAsText } from '../../lib/importExport';

export function ImportExportBar({
  onExportCsv,
  onExportPdf,
  onExportJson,
  onDownloadTemplate,
  onImportFile,
  canImport = false,
  importAccept = '.csv,.txt,.json',
  compact = false,
}: {
  onExportCsv?: () => void;
  onExportPdf?: () => void;
  onExportJson?: () => void;
  onDownloadTemplate?: () => void;
  onImportFile?: (text: string, file: File) => Promise<string | void>;
  canImport?: boolean;
  importAccept?: string;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  const btnCls = compact
    ? 'inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer'
    : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportFile) return;
    setBusy(true);
    setFeedback(null);
    try {
      const text = await readFileAsText(file);
      const msg = await onImportFile(text, file);
      setFeedback({ text: msg || 'Importation terminée.' });
    } catch (err) {
      setFeedback({
        text: err instanceof Error ? err.message : 'Erreur lors de l’importation.',
        isError: true,
      });
    } finally {
      setBusy(false);
      setTimeout(() => setFeedback(null), 5000);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 no-print">
      {onExportCsv && (
        <button type="button" onClick={onExportCsv} className={btnCls} title="Exporter en CSV (Excel)">
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
          <span>CSV</span>
        </button>
      )}
      {onExportPdf && (
        <button type="button" onClick={onExportPdf} className={btnCls} title="Exporter en PDF">
          <FileText className="w-3.5 h-3.5 text-rose-600" />
          <span>PDF</span>
        </button>
      )}
      {onExportJson && (
        <button type="button" onClick={onExportJson} className={btnCls} title="Exporter en JSON">
          <Download className="w-3.5 h-3.5 text-slate-500" />
          <span>JSON</span>
        </button>
      )}
      {canImport && onDownloadTemplate && (
        <button
          type="button"
          onClick={onDownloadTemplate}
          className={btnCls}
          title="Télécharger un modèle CSV prêt à remplir"
        >
          <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
          <span>Modèle</span>
        </button>
      )}
      {canImport && onImportFile && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept={importAccept}
            onChange={handleFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className={`${btnCls} border-[var(--accent)]/50 text-[var(--accent-text)] disabled:opacity-60`}
            title="Importer un fichier CSV, TXT ou JSON"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{busy ? 'Import…' : 'Importer'}</span>
          </button>
        </>
      )}
      {feedback && (
        <span
          className={`text-[11px] font-medium px-2 py-0.5 rounded ${
            feedback.isError
              ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </span>
      )}
    </div>
  );
}
