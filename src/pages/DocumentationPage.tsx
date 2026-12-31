import React, { useEffect, useRef, useState } from 'react';
import { Download, FileText, FolderOpen, Plus, Search, X } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';
import { INITIAL_DOCS } from '../data/seedData';
import { fetchPublicDocs, savePublicDoc } from '../services/firestoreService';
import type { PublicDoc } from '../types/proedt';

export function DocumentationPage() {
  const { isSuperAdmin, user, pushToast, siteConfig } = useApp();
  const docCfg = siteConfig.pages.documentation;
  const [docs, setDocs] = useState<PublicDoc[]>(INITIAL_DOCS);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Toutes');
  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [docCategory, setDocCategory] = useState('Documentation');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<PublicDoc['fileType']>('PDF');
  const [contentText, setContentText] = useState('');
  const docFileInputRef = useRef<HTMLInputElement>(null);

  const handlePickDocFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileName(file.name);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (ext === 'pdf') setFileType('PDF');
    else if (ext === 'doc' || ext === 'docx' || ext === 'odt') setFileType('DOCX');
    else if (ext === 'md') setFileType('MD');
    else setFileType('TXT');
    if (ext === 'txt' || ext === 'md' || ext === 'csv') {
      try {
        const text = await file.text();
        setContentText(text.slice(0, 15000));
      } catch {
        // ignore read error
      }
    }
    pushToast(`Fichier « ${file.name} » sélectionné.`, 'success');
  };

  useEffect(() => {
    fetchPublicDocs()
      .then((rows) => {
        if (rows.length > 0) setDocs(rows);
      })
      .catch(() => {
        // fallback to INITIAL_DOCS
      });
  }, []);

  const categories = ['Toutes', ...Array.from(new Set(docs.map((d) => d.category)))];

  const filtered = docs.filter((d) => {
    if (category !== 'Toutes' && d.category !== category) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      d.fileName.toLowerCase().includes(q) ||
      d.fileType.toLowerCase().includes(q)
    );
  });

  const handleDownload = (d: PublicDoc) => {
    const blob = new Blob([d.contentText || d.description], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = d.fileName.endsWith('.docx') || d.fileName.endsWith('.pdf') ? `${d.fileName}.txt` : d.fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast(`Téléchargement de ${d.fileName} lancé.`, 'success');
  };

  const handleCreateDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !title.trim()) return;
    const today = new Date().toLocaleDateString('fr-FR');
    try {
      const saved = await savePublicDoc({
        title: title.trim(),
        description: description.trim() || 'Guide officiel ProEDT',
        category: docCategory.trim() || 'Documentation',
        fileName: fileName.trim() || `${title.trim().replace(/\s+/g, '_')}.${fileType.toLowerCase()}`,
        fileType,
        fileSizeLabel: `${Math.max(1, Math.round(contentText.length / 1024))} Ko`,
        publishedDate: today,
        contentText: contentText.trim() || description.trim(),
        ownerId: user.uid,
      });
      setDocs((prev) => [saved, ...prev]);
      setAddOpen(false);
      setTitle('');
      setDescription('');
      setFileName('');
      setContentText('');
      pushToast('Document publié dans le centre documentaire.', 'success');
    } catch {
      pushToast('Impossible de publier ce document.', 'error');
    }
  };

  return (
    <PublicLayout>
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-[13px] font-semibold tracking-wide mb-3 text-[var(--accent-text)]">
              {docCfg.eyebrow}
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
              {docCfg.title}
            </h1>
            <p className="mt-4 text-[16.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {docCfg.subtitle}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un guide, PDF, Word…"
                className="w-full pl-10 pr-4 py-2.5 text-[14px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
              />
            </div>
            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setAddOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white text-[13.5px] font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-8 border-b border-slate-200 dark:border-slate-800 pb-4">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-[13.5px] font-medium transition-colors cursor-pointer ${
                category === cat
                  ? 'text-white bg-[var(--accent)]'
                  : 'bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((d) => (
            <article
              key={d.id}
              className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-[var(--accent-soft)] text-[var(--accent-text)]">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="text-right">
                    <div className="text-[11.5px] font-mono font-bold text-slate-600 dark:text-slate-300">
                      {d.fileType}
                    </div>
                    <div className="text-[12px] text-slate-400 font-mono mt-0.5 tabular-nums">
                      {d.fileSizeLabel}
                    </div>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="text-[12px] font-medium mb-1 text-[var(--accent-text)]">
                    {d.category}
                  </div>
                  <h2 className="text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
                    {d.title}
                  </h2>
                  <p className="text-[14px] text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                    {d.description}
                  </p>
                  <p className="text-[12px] font-mono text-slate-400 mt-2 truncate">
                    {d.fileName}
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleDownload(d)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[13.5px] font-semibold hover:opacity-90 cursor-pointer bg-[var(--accent)]"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger</span>
                </button>
                <span className="text-[12px] text-slate-400 tabular-nums">{d.publishedDate}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleCreateDoc}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Publier un document</h2>
              <button type="button" onClick={() => setAddOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Titre (ex. Guide de rentrée 2027)"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value)}
                placeholder="Catégorie"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
              />
              <select
                value={fileType}
                onChange={(e) => setFileType(e.target.value as PublicDoc['fileType'])}
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
              >
                <option value="PDF">PDF</option>
                <option value="DOCX">DOCX</option>
                <option value="MD">MD</option>
                <option value="TXT">TXT</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                ref={docFileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.odt,.md,.txt,.csv"
                onChange={handlePickDocFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => docFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--accent)]/60 bg-white dark:bg-[#0F161E] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-soft)] cursor-pointer shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Parcourir…
              </button>
              <input
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="Nom du fichier sélectionné…"
                className="flex-1 min-w-0 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
              />
            </div>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Courte description"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
            />
            <textarea
              rows={4}
              value={contentText}
              onChange={(e) => setContentText(e.target.value)}
              placeholder="Contenu du guide…"
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">
                Publier
              </button>
            </div>
          </form>
        </div>
      )}
    </PublicLayout>
  );
}
