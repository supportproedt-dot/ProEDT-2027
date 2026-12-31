import React, { useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Download,
  ExternalLink,
  FolderOpen,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  CommAttachment,
  CommItem,
  CommKind,
  CommMeta,
  EstablishmentSettings,
  PollOption,
  RosterItem,
  WeeklyCanteenMenu,
} from '../../types/proedt';
import {
  SCHOOL_DAYS,
  generateWeeklyCanteenSuggestion,
  parseCommMeta,
  safeUrl,
} from '../../lib/portalUtils';
import { useListManager } from './ManagedSelect';

export function CommsSection({
  comms,
  roster,
  settings,
  canEdit,
  currentUserId,
  onSaveComm,
  onDeleteComm,
}: {
  comms: CommItem[];
  roster: RosterItem[];
  settings: EstablishmentSettings;
  canEdit: boolean;
  currentUserId: string;
  onSaveComm: (
    item: Omit<CommItem, 'id' | 'estId' | 'ownerId' | 'authorName'> & {
      id?: string;
      authorName?: string;
    },
    isUpdate: boolean
  ) => Promise<void>;
  onDeleteComm: (id: string) => Promise<void>;
}) {
  const availableTabs = useMemo(
    () =>
      [
        { id: 'news' as const, label: 'Actualités / Infos', show: true },
        { id: 'message' as const, label: 'Messages', show: true },
        { id: 'canteen' as const, label: 'Menu cantine', show: settings.modulesEnabled.cantine },
        { id: 'poll' as const, label: 'Sondages', show: settings.modulesEnabled.sondages },
      ].filter((t) => t.show),
    [settings.modulesEnabled.cantine, settings.modulesEnabled.sondages]
  );

  const [kind, setKind] = useState<'news' | 'message' | 'canteen' | 'poll'>('news');
  const { getOptions, canEditLists, openEditor } = useListManager();
  const publishTargetOptions = getOptions('publishTargets');
  const recipientGroupOptions = getOptions('recipientGroups');
  const classes = useMemo(() => roster.filter((r) => r.kind === 'class'), [roster]);

  // News state
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [publishTargets, setPublishTargets] = useState<string[]>([
    'Site établissement',
    'Espace établissement',
  ]);
  const [attachments, setAttachments] = useState<CommAttachment[]>([]);
  const [attLabel, setAttLabel] = useState('');
  const [attUrl, setAttUrl] = useState('');
  const [attNotice, setAttNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sessionBlobMapRef = useRef<Map<string, string>>(new Map());

  // Messages recipients state
  const [recipientGroups, setRecipientGroups] = useState<string[]>(['Tous']);
  const [recipientSearch, setRecipientSearch] = useState('');
  const [recipientNames, setRecipientNames] = useState<string[]>([]);

  // Canteen weekly menu state
  const [menu, setMenu] = useState<WeeklyCanteenMenu>(() =>
    generateWeeklyCanteenSuggestion()
  );

  // Poll builder state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollMultiple, setPollMultiple] = useState(false);
  const [pollClosesAt, setPollClosesAt] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Oui', 'Non']);

  const items = useMemo(() => comms.filter((c) => c.kind === kind), [comms, kind]);

  const people = useMemo(
    () =>
      roster
        .filter((r) => r.kind === 'student' || r.kind === 'teacher' || r.kind === 'staff')
        .filter((r) => {
          const q = recipientSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            r.name.toLowerCase().includes(q) ||
            (r.className || '').toLowerCase().includes(q) ||
            r.kind.includes(q)
          );
        }),
    [roster, recipientSearch]
  );

  const toggleTarget = (t: string) => {
    setPublishTargets((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));
  };

  const toggleGroup = (g: string) => {
    if (g === 'Tous') {
      setRecipientGroups(['Tous']);
      return;
    }
    setRecipientGroups((prev) => {
      const clean = prev.filter((x) => x !== 'Tous');
      const next = clean.includes(g) ? clean.filter((x) => x !== g) : [...clean, g];
      return next.length === 0 ? ['Tous'] : next;
    });
  };

  const toggleRecipientName = (name: string) => {
    setRecipientNames((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const addAttachment = () => {
    if (!attLabel.trim() || !attUrl.trim()) return;
    setAttachments((prev) => [...prev, { label: attLabel.trim(), url: attUrl.trim() }]);
    setAttLabel('');
    setAttUrl('');
  };

  const handleSubmitNewsOrMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    const meta: CommMeta =
      kind === 'news'
        ? { publishTargets, attachments }
        : { recipientGroups, recipientNames, attachments };
    const targetSummary =
      kind === 'news'
        ? publishTargets.join(', ')
        : [...recipientGroups, ...recipientNames.slice(0, 3)].join(', ');
    await onSaveComm(
      {
        kind,
        title: title.trim(),
        body: body.trim(),
        target: targetSummary.slice(0, 120),
        dateLabel: new Date().toLocaleDateString('fr-FR'),
        metaJson: JSON.stringify(meta),
      },
      false
    );
    setTitle('');
    setBody('');
    setAttachments([]);
    setRecipientNames([]);
  };

  const handleSaveMenu = async (e: React.FormEvent) => {
    e.preventDefault();
    const summary = menu.days
      .map((d) => `${d.day} : ${d.main || 'À définir'}`)
      .join(' · ');
    const meta: CommMeta = { menu };
    await onSaveComm(
      {
        kind: 'canteen',
        title: `Menu cantine — ${menu.weekLabel}`,
        body: summary.slice(0, 2000),
        target: 'Tout l’établissement',
        dateLabel: menu.weekLabel.slice(0, 60),
        metaJson: JSON.stringify(meta),
      },
      false
    );
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleanOpts.length < 2) return;
    const options: PollOption[] = cleanOpts.map((label, i) => ({
      id: `opt-${i}-${Date.now()}`,
      label,
      votes: 0,
    }));
    const meta: CommMeta = {
      publishTargets,
      poll: {
        question: pollQuestion.trim(),
        multiple: pollMultiple,
        closesAt: pollClosesAt || undefined,
        options,
        votedBy: [],
      },
    };
    await onSaveComm(
      {
        kind: 'poll',
        title: pollQuestion.trim().slice(0, 160),
        body: body.trim() || 'Sondage ouvert à la communauté éducative.',
        target: publishTargets.join(', ').slice(0, 120),
        dateLabel: pollClosesAt ? `Clôture ${pollClosesAt}` : new Date().toLocaleDateString('fr-FR'),
        metaJson: JSON.stringify(meta),
      },
      false
    );
    setPollQuestion('');
    setBody('');
    setPollOptions(['Oui', 'Non']);
  };

  const handleVote = async (item: CommItem, optionId: string) => {
    const meta = parseCommMeta(item);
    if (!meta.poll) return;
    const voterKey = currentUserId || 'anon';
    const votedBy = meta.poll.votedBy || [];
    if (!meta.poll.multiple && votedBy.includes(voterKey)) return;
    const nextOptions = meta.poll.options.map((o) =>
      o.id === optionId ? { ...o, votes: o.votes + 1 } : o
    );
    const nextMeta: CommMeta = {
      ...meta,
      poll: {
        ...meta.poll,
        options: nextOptions,
        votedBy: votedBy.includes(voterKey) ? votedBy : [...votedBy, voterKey],
      },
    };
    await onSaveComm(
      {
        id: item.id,
        kind: item.kind as CommKind,
        title: item.title,
        body: item.body,
        authorName: item.authorName,
        target: item.target,
        dateLabel: item.dateLabel,
        metaJson: JSON.stringify(nextMeta),
      },
      true
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            Communication, Cantine &amp; Sondages
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Diffusion ciblée, pièces jointes/liens, messagerie filtrée, menus hebdomadaires et
            sondages interactifs
          </p>
        </div>
        <div className="inline-flex flex-wrap p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 gap-1 no-print">
          {availableTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setKind(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                kind === t.id
                  ? 'bg-[var(--accent)] text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Form: News or Messages */}
      {canEdit && (kind === 'news' || kind === 'message') && (
        <form
          onSubmit={handleSubmitNewsOrMessage}
          className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 no-print"
        >
          {kind === 'news' ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span>Où publier cette information ?</span>
                {canEditLists && (
                  <button
                    type="button"
                    onClick={() => openEditor('publishTargets')}
                    title="Modifier la liste (admin)"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" /> Modifier la liste
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {publishTargetOptions.map((t) => (
                  <label
                    key={t}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                      publishTargets.includes(t)
                        ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--accent-text)] font-semibold'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={publishTargets.includes(t)}
                      onChange={() => toggleTarget(t)}
                    />
                    {t}
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Destinataires par catégorie / classe</span>
                  {canEditLists && (
                    <button
                      type="button"
                      onClick={() => openEditor('recipientGroups')}
                      title="Modifier la liste (admin)"
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-text)] hover:underline cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" /> Modifier la liste
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[...recipientGroupOptions, ...classes.map((c) => c.name)].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleGroup(g)}
                      className={`px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                        recipientGroups.includes(g)
                          ? 'bg-[var(--accent)] text-white border-[var(--accent)] font-semibold'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Sélection individuelle ({recipientNames.length} sélectionné
                    {recipientNames.length > 1 ? 's' : ''})
                  </span>
                  <div className="relative w-56">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={recipientSearch}
                      onChange={(e) => setRecipientSearch(e.target.value)}
                      placeholder="Filtrer élève / prof…"
                      className="w-full pl-8 pr-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                    />
                  </div>
                </div>
                <div className="max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-2 flex flex-wrap gap-1.5">
                  {people.length === 0 ? (
                    <span className="text-xs text-slate-400">Aucun contact correspondant.</span>
                  ) : (
                    people.slice(0, 60).map((p) => {
                      const active = recipientNames.includes(p.name);
                      return (
                        <label
                          key={p.id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-soft)] border-[var(--accent)] font-semibold'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleRecipientName(p.name)}
                          />
                          {p.name}
                          {p.className ? ` (${p.className})` : ''}
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === 'news' ? 'Titre de l’actualité *' : 'Objet du message *'}
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          />
          <textarea
            required
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Contenu…"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          />

          {/* Attachments & Links (File Explorer + optional web link) */}
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-semibold flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5" /> Documents &amp; pièces jointes
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,.zip"
                  className="hidden"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    e.target.value = '';
                    if (files.length === 0) return;
                    setAttNotice(null);
                    const added: CommAttachment[] = [];
                    let largeCount = 0;
                    for (const file of files) {
                      const extSafe = /\.(pdf|png|jpe?g|webp|txt|csv|doc|docx|odt|xls|xlsx|ods|ppt|pptx|zip)$/i.test(file.name);
                      if (!extSafe) continue;
                      if (file.size <= 10 * 1024) {
                        const dataUrl = await new Promise<string>((resolve) => {
                          const r = new FileReader();
                          r.onload = () => resolve(String(r.result || ''));
                          r.onerror = () => resolve('');
                          r.readAsDataURL(file);
                        });
                        added.push({
                          label: file.name,
                          url: '',
                          fileName: file.name,
                          fileSize: file.size,
                          mimeType: file.type,
                          dataUrl: dataUrl || undefined,
                        });
                      } else {
                        const blobUrl = URL.createObjectURL(file);
                        const key = `local://${file.name}#${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                        sessionBlobMapRef.current.set(key, blobUrl);
                        added.push({
                          label: file.name,
                          url: key,
                          fileName: file.name,
                          fileSize: file.size,
                          mimeType: file.type,
                        });
                        largeCount++;
                      }
                    }
                    if (added.length > 0) {
                      setAttachments((prev) => [...prev, ...added]);
                    }
                    if (largeCount > 0) {
                      setAttNotice(
                        `${largeCount} fichier(s) volumineux sélectionné(s) : nom conservé et téléchargeable pendant la session (ou ajoutez un lien Drive ci-dessous pour le partage permanent).`
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0F161E] border border-[var(--accent)]/60 text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-soft)] cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" />
                  Parcourir un fichier…
                </button>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="text-[10.5px] text-slate-400 flex items-center gap-1 sm:hidden">
                <Link2 className="w-3 h-3" /> Ou lien externe :
              </div>
              <input
                value={attLabel}
                onChange={(e) => setAttLabel(e.target.value)}
                placeholder="Ou nom d’un lien externe (Drive, web…)"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
              />
              <input
                value={attUrl}
                onChange={(e) => setAttUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-mono"
              />
              <button
                type="button"
                onClick={addAttachment}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                Ajouter lien
              </button>
            </div>
            {attNotice && (
              <p className="text-[10.5px] text-amber-700 dark:text-amber-300">{attNotice}</p>
            )}
            {attachments.length > 0 && (
              <ul className="space-y-1 text-xs">
                {attachments.map((a, i) => (
                  <li key={`${a.label}-${i}`} className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white dark:bg-[#0F161E] border border-slate-200 dark:border-slate-700">
                    <span className="truncate font-medium inline-flex items-center gap-1.5">
                      <Download className="w-3 h-3 text-[var(--accent-text)] shrink-0" />
                      <span className="truncate">{a.label}</span>
                      {a.fileSize ? (
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          ({Math.max(1, Math.round(a.fileSize / 1024))} Ko)
                        </span>
                      ) : a.url ? (
                        <span className="font-mono text-[10px] text-slate-400 truncate">
                          {a.url}
                        </span>
                      ) : null}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((_, idx) => idx !== i))}
                      className="text-red-500 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {kind === 'news' ? 'Publier l’information' : 'Envoyer le message'}
          </button>
        </form>
      )}

      {/* Form: Structured Weekly Canteen Menu */}
      {canEdit && kind === 'canteen' && (
        <form
          onSubmit={handleSaveMenu}
          className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 no-print"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="w-4 h-4 text-[var(--accent-text)]" />
              <input
                value={menu.weekLabel}
                onChange={(e) => setMenu({ ...menu, weekLabel: e.target.value })}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs font-semibold w-64"
              />
            </div>
            <button
              type="button"
              onClick={() => setMenu(generateWeeklyCanteenSuggestion(menu.weekLabel))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent)] text-[var(--accent-text)] text-xs font-semibold cursor-pointer hover:bg-[var(--accent-soft)]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Suggestion automatique
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                  <th className="py-2 px-2 w-24">Jour</th>
                  <th className="py-2 px-2">Entrée</th>
                  <th className="py-2 px-2">Plat principal</th>
                  <th className="py-2 px-2">Accompagnement</th>
                  <th className="py-2 px-2">Laitage / Fromage</th>
                  <th className="py-2 px-2">Dessert</th>
                  <th className="py-2 px-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {menu.days.map((d, idx) => {
                  const updateDay = (patch: Partial<typeof d>) =>
                    setMenu((prev) => ({
                      ...prev,
                      days: prev.days.map((x, i) => (i === idx ? { ...x, ...patch } : x)),
                    }));
                  return (
                    <tr key={d.day}>
                      <td className="py-1.5 px-2 font-bold">{d.day}</td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.starter}
                          onChange={(e) => updateDay({ starter: e.target.value })}
                          className="w-full min-w-[120px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.main}
                          onChange={(e) => updateDay({ main: e.target.value })}
                          className="w-full min-w-[130px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-medium"
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.side}
                          onChange={(e) => updateDay({ side: e.target.value })}
                          className="w-full min-w-[120px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.dairy}
                          onChange={(e) => updateDay({ dairy: e.target.value })}
                          className="w-full min-w-[110px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.dessert}
                          onChange={(e) => updateDay({ dessert: e.target.value })}
                          className="w-full min-w-[120px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                        />
                      </td>
                      <td className="py-1.5 px-1">
                        <input
                          value={d.note || ''}
                          onChange={(e) => updateDay({ note: e.target.value })}
                          placeholder="Bio / Végé"
                          className="w-full min-w-[90px] px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F161E]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Publier le menu de la semaine
          </button>
        </form>
      )}

      {/* Form: Poll builder */}
      {canEdit && kind === 'poll' && (
        <form
          onSubmit={handleCreatePoll}
          className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 no-print"
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            <BarChart3 className="w-4 h-4 text-[var(--accent-text)]" />
            Créer un sondage
          </div>
          <input
            required
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Question du sondage * (ex. Souhaitez-vous une sortie à Annecy en juin ?)"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          />
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Précisions / contexte (optionnel)"
            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
          />
          <div className="space-y-2">
            <div className="text-xs font-semibold">Propositions de réponse</div>
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((p) => p.map((x, i) => (i === idx ? e.target.value : x)))
                  }
                  placeholder={`Choix ${idx + 1}`}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((p) => p.filter((_, i) => i !== idx))}
                    className="px-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setPollOptions((p) => [...p, ''])}
              className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
            >
              + Ajouter une proposition
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={pollMultiple}
                onChange={(e) => setPollMultiple(e.target.checked)}
              />
              Autoriser plusieurs choix
            </label>
            <label className="inline-flex items-center gap-2">
              <span>Clôture :</span>
              <input
                type="date"
                value={pollClosesAt}
                onChange={(e) => setPollClosesAt(e.target.value)}
                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono"
              />
            </label>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Publier le sondage
          </button>
        </form>
      )}

      {/* Feed Display */}
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-sm text-slate-500">
            Aucun contenu publié dans cette rubrique.
          </div>
        ) : (
          items.map((item) => {
            const meta = parseCommMeta(item);
            const totalVotes = meta.poll
              ? meta.poll.options.reduce((s, o) => s + o.votes, 0)
              : 0;
            const hasVoted = meta.poll?.votedBy?.includes(currentUserId || 'anon') || false;

            return (
              <article
                key={item.id}
                className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-slate-500 font-mono">
                      {item.authorName} · {item.dateLabel || 'Récent'}
                      {item.target ? ` · Cible : ${item.target}` : ''}
                    </div>
                    <h3 className="font-display text-base font-bold mt-0.5">{item.title}</h3>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onDeleteComm(item.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Canteen Structured Menu Card */}
                {item.kind === 'canteen' && meta.menu?.days ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse border border-slate-200 dark:border-slate-700">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/60">
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Jour
                          </th>
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Entrée
                          </th>
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Plat
                          </th>
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Accomp.
                          </th>
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Laitage
                          </th>
                          <th className="p-2 border border-slate-200 dark:border-slate-700 text-left">
                            Dessert
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {SCHOOL_DAYS.map((dayName) => {
                          const d = meta.menu?.days.find((x) => x.day === dayName);
                          if (!d) return null;
                          return (
                            <tr key={dayName}>
                              <td className="p-2 border border-slate-200 dark:border-slate-700 font-bold">
                                {d.day}
                                {d.note && (
                                  <div className="text-[10px] font-normal text-emerald-700 dark:text-emerald-400">
                                    {d.note}
                                  </div>
                                )}
                              </td>
                              <td className="p-2 border border-slate-200 dark:border-slate-700">
                                {d.starter || '—'}
                              </td>
                              <td className="p-2 border border-slate-200 dark:border-slate-700 font-medium">
                                {d.main || '—'}
                              </td>
                              <td className="p-2 border border-slate-200 dark:border-slate-700">
                                {d.side || '—'}
                              </td>
                              <td className="p-2 border border-slate-200 dark:border-slate-700">
                                {d.dairy || '—'}
                              </td>
                              <td className="p-2 border border-slate-200 dark:border-slate-700">
                                {d.dessert || '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : item.kind === 'poll' && meta.poll ? (
                  <div className="space-y-2.5">
                    {item.body && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">{item.body}</p>
                    )}
                    <div className="space-y-2">
                      {meta.poll.options.map((opt) => {
                        const pct =
                          totalVotes > 0 ? Math.round((opt.votes / totalVotes) * 100) : 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleVote(item, opt.id)}
                            disabled={!meta.poll?.multiple && hasVoted}
                            className="w-full text-left space-y-1 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[var(--accent)] cursor-pointer disabled:cursor-default"
                          >
                            <div className="flex items-center justify-between text-xs font-medium">
                              <span>{opt.label}</span>
                              <span className="font-mono tabular-nums text-slate-500">
                                {opt.votes} vote{opt.votes > 1 ? 's' : ''} ({pct}%)
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full bg-[var(--accent)] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Total : {totalVotes} vote{totalVotes > 1 ? 's' : ''}
                      {meta.poll.multiple ? ' · Choix multiples autorisés' : ''}
                      {hasVoted && !meta.poll.multiple ? ' · Vous avez voté' : ''}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                    {item.body}
                  </p>
                )}

                {/* Attachments */}
                {meta.attachments && meta.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {meta.attachments.map((att, idx) => {
                      const localBlobUrl = att.url?.startsWith('local://')
                        ? sessionBlobMapRef.current.get(att.url)
                        : undefined;
                      const rawHref = att.dataUrl || localBlobUrl || (att.url?.startsWith('local://') ? '' : att.url);
                      const href = safeUrl(rawHref);
                      const isDownloadable = Boolean(att.dataUrl || localBlobUrl);
                      const sizeLabel = att.fileSize
                        ? ` (${Math.max(1, Math.round(att.fileSize / 1024))} Ko)`
                        : '';
                      if (href === '#') {
                        return (
                          <span
                            key={`${att.label}-${idx}`}
                            title="Fichier joint lors d’une session précédente (non stocké dans le cloud)"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 dark:text-slate-400"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>
                              {att.label}
                              {sizeLabel}
                            </span>
                          </span>
                        );
                      }
                      return (
                        <a
                          key={`${att.url || att.label}-${idx}`}
                          href={href}
                          download={isDownloadable ? att.fileName || att.label : undefined}
                          target={isDownloadable ? undefined : '_blank'}
                          rel={isDownloadable ? undefined : 'noopener noreferrer'}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-[var(--accent-text)] hover:bg-[var(--accent-soft)]"
                        >
                          {isDownloadable ? (
                            <Download className="w-3 h-3" />
                          ) : (
                            <ExternalLink className="w-3 h-3" />
                          )}
                          <span>
                            {att.label}
                            {sizeLabel}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                )}

                {/* Individual Recipients */}
                {meta.recipientNames && meta.recipientNames.length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    Destinataires individuels : {meta.recipientNames.join(', ')}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
