import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen, LifeBuoy, Mail, MessageSquare, Paperclip, Send, Trash2 } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout';
import { useApp } from '../contexts/AppContext';
import {
  addTicketReply,
  createSupportTicket,
  fetchSupportTickets,
  fetchTicketReplies,
} from '../services/firestoreService';
import type { SupportTicket, TicketReply } from '../types/proedt';

const CATEGORIES = [
  'Assistance technique',
  'Compte & Connexion',
  'Gestion établissement',
  'Emploi du temps / Appel',
  'Import de fichiers',
  'Suggestion / Amélioration',
  'Autre demande',
];

const STATUS_LABELS: Record<SupportTicket['status'], string> = {
  open: 'Ouvert',
  answered: 'Répondu',
  closed: 'Fermé',
};

export function SupportPage() {
  const { user, isSuperAdmin, openAuthModal, pushToast, siteConfig } = useApp();
  const sup = siteConfig.pages.support;
  const contactEmail = sup.email || siteConfig.supportEmail;
  const [tab, setTab] = useState<'new' | 'track'>('new');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<TicketReply[]>([]);
  const [replyText, setReplyText] = useState('');
  const [searchCode, setSearchCode] = useState('');
  const [attachments, setAttachments] = useState<
    Array<{ filename: string; size: number; contentType: string; contentBase64: string }>
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    if (picked.length === 0) return;
    const safeExt = /\.(pdf|png|jpe?g|webp|txt|csv|doc|docx|odt|xls|xlsx|ods|ppt|pptx|zip)$/i;
    const currentTotal = attachments.reduce((sum, a) => sum + a.size, 0);
    let runningTotal = currentTotal;
    const next: typeof attachments = [];
    for (const file of picked) {
      if (attachments.length + next.length >= 5) {
        pushToast('Maximum 5 pièces jointes par ticket.', 'warning');
        break;
      }
      if (!safeExt.test(file.name)) {
        pushToast(`Format non autorisé : ${file.name}`, 'warning');
        continue;
      }
      if (runningTotal + file.size > 2 * 1024 * 1024) {
        pushToast('Taille totale des pièces jointes limitée à 2 Mo.', 'warning');
        continue;
      }
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      if (!dataUrl) continue;
      runningTotal += file.size;
      next.push({
        filename: file.name,
        size: file.size,
        contentType: file.type || 'application/octet-stream',
        contentBase64: dataUrl,
      });
    }
    if (next.length > 0) setAttachments((prev) => [...prev, ...next]);
  };

  useEffect(() => {
    if (tab !== 'track' || !user) return;
    fetchSupportTickets(user.uid, user.email)
      .then((rows) => setTickets(rows))
      .catch(() => {
        pushToast('Impossible de charger vos tickets pour le moment.', 'warning');
      });
  }, [tab, user]);

  useEffect(() => {
    if (!selectedTicket) {
      setReplies([]);
      return;
    }
    fetchTicketReplies(selectedTicket.id)
      .then(setReplies)
      .catch(() => setReplies([]));
  }, [selectedTicket]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      pushToast('Connectez-vous avec Google pour enregistrer et suivre votre ticket.', 'info');
      openAuthModal('superadmin');
      return;
    }
    setSubmitting(true);
    try {
      const attSummary =
        attachments.length > 0
          ? `\n\nPièces jointes : ${attachments
              .map((a) => `${a.filename} (${Math.max(1, Math.round(a.size / 1024))} Ko)`)
              .join(', ')}`
          : '';
      const fullMessage = `${message}${attSummary}`;
      const ticket = await createSupportTicket({
        firstName,
        lastName,
        email,
        category,
        subject,
        message: fullMessage,
        ownerId: user.uid,
      });
      setCreatedCode(ticket.ticketCode);
      setTickets((prev) => [ticket, ...prev]);

      // Notify customer support via server-side SMTP endpoint (best-effort)
      let mailSent = false;
      let smtpConfigured = true;
      let mailErr = '';
      try {
        const resp = await fetch('/api/support/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'new_ticket',
            ticketCode: ticket.ticketCode,
            firstName,
            lastName,
            email,
            category,
            subject,
            body: message,
            attachments: attachments.map((a) => ({
              filename: a.filename,
              contentType: a.contentType,
              contentBase64: a.contentBase64,
            })),
          }),
        });
        const ct = resp.headers.get('content-type') || '';
        if (resp.ok && ct.includes('application/json')) {
          mailSent = true;
        } else if (resp.status === 503) {
          smtpConfigured = false;
        } else if (ct.includes('application/json')) {
          const j = (await resp.json()) as { error?: string };
          mailErr = j.error || '';
        } else {
          mailErr = 'Route API e-mail non déployée sur cet hébergement.';
        }
      } catch {
        smtpConfigured = false;
      }

      setSubject('');
      setMessage('');
      setAttachments([]);
      if (mailSent) {
        pushToast(`Ticket ${ticket.ticketCode} créé et transmis par e-mail.`, 'success');
      } else if (!smtpConfigured) {
        pushToast(
          `Ticket ${ticket.ticketCode} enregistré dans ProEDT (SMTP non configuré pour l’envoi e-mail).`,
          'info'
        );
      } else {
        pushToast(
          `Ticket ${ticket.ticketCode} enregistré${mailErr ? ` (${mailErr})` : ' (notification e-mail indisponible)'}.`,
          'warning'
        );
      }
    } catch {
      pushToast('Erreur lors de l’envoi du ticket.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !user || !replyText.trim()) return;
    try {
      const rep = await addTicketReply(selectedTicket.id, {
        authorName: user.displayName || user.email || 'Utilisateur',
        authorId: user.uid,
        isSupport: isSuperAdmin,
        body: replyText.trim(),
      });
      setReplies((prev) => [...prev, rep]);
      setReplyText('');
      pushToast('Réponse ajoutée au ticket.', 'success');
    } catch {
      pushToast('Impossible d’envoyer la réponse.', 'error');
    }
  };

  const visibleTickets = tickets.filter((t) => {
    const q = searchCode.trim().toLowerCase();
    if (!q) return true;
    return (
      t.ticketCode.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q)
    );
  });

  return (
    <PublicLayout showFloatingSupport={false}>
      <section className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-14 lg:py-20 space-y-8">
        <div className="max-w-2xl">
          <p className="text-[13px] font-semibold tracking-wide mb-3 inline-flex items-center gap-1.5 text-[var(--accent-text)]">
            <LifeBuoy className="w-4 h-4" />
            <span>{sup.eyebrow}</span>
          </p>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.1] font-display">
            {sup.title}
          </h1>
          <p className="mt-4 text-[16px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {sup.subtitle}{' '}
            <span className="font-mono text-[14.5px] font-semibold text-slate-800 dark:text-slate-100">
              {contactEmail}
            </span>
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131B24] p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`px-4 py-2 rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              tab === 'new'
                ? 'text-white bg-[var(--accent)]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Nouvelle demande
          </button>
          <button
            type="button"
            onClick={() => setTab('track')}
            className={`px-4 py-2 rounded-lg text-[13.5px] font-semibold transition-colors cursor-pointer ${
              tab === 'track'
                ? 'text-white bg-[var(--accent)]'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Suivre un ticket existant
          </button>
        </div>

        {tab === 'new' ? (
          <div className="space-y-6">
            {createdCode && (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-3">
                <span>
                  Votre demande a été enregistrée sous le numéro <strong className="font-mono">{createdCode}</strong>.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchCode(createdCode);
                    setTab('track');
                  }}
                  className="font-semibold underline cursor-pointer"
                >
                  Suivre ce ticket
                </button>
              </div>
            )}
            <form
              onSubmit={handleSubmit}
              className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Prénom *
                  </label>
                  <input
                    required
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Prénom"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nom *
                  </label>
                  <input
                    required
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Nom"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Adresse e-mail *
                  </label>
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Votre e-mail"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Catégorie de la demande *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Motif / Objet de la demande *
                </label>
                <input
                  required
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Résumez en quelques mots votre besoin"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                    Message *
                  </label>
                  <span className="text-[11.5px] text-slate-400 tabular-nums">
                    Lignes et caractères illimités ({message.length} car.)
                  </span>
                </div>
                <textarea
                  required
                  rows={8}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Décrivez votre demande en détail, sans limite de longueur…"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-slate-900 dark:text-slate-100 text-[14px] focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700 resize-y min-h-[180px]"
                />
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" />
                    Pièces jointes (optionnel · max 5 fichiers / 2 Mo)
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".pdf,.doc,.docx,.odt,.xls,.xlsx,.ods,.ppt,.pptx,.csv,.txt,.png,.jpg,.jpeg,.webp,.zip"
                    onChange={handlePickFiles}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent)]/60 bg-white dark:bg-[#0F161E] text-[var(--accent-text)] text-xs font-semibold hover:bg-[var(--accent-soft)] cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Parcourir un fichier…
                  </button>
                </div>
                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {attachments.map((att, idx) => (
                      <span
                        key={`${att.filename}-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0F161E] border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <Paperclip className="w-3 h-3 text-slate-400" />
                        <span className="max-w-[200px] truncate">{att.filename}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          ({Math.max(1, Math.round(att.size / 1024))} Ko)
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label={`Retirer ${att.filename}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-1.5 text-[13px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  <Mail className="w-4 h-4" />
                  <span>Ou écrire directement à {contactEmail}</span>
                </a>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-white text-[14px] font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer bg-[var(--accent)]"
                >
                  <Send className="w-4 h-4" />
                  <span>{submitting ? 'Envoi…' : 'Envoyer ma demande'}</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {!user ? (
              <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Connectez-vous avec votre compte Google pour consulter et répondre à vos tickets en toute confidentialité.
                </p>
                <button
                  type="button"
                  onClick={() => openAuthModal('superadmin')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer"
                >
                  Se connecter
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 space-y-3">
                  <input
                    type="search"
                    value={searchCode}
                    onChange={(e) => setSearchCode(e.target.value)}
                    placeholder="Filtrer par code (EDT-…) ou objet"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-sm"
                  />
                  <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                    {visibleTickets.length === 0 ? (
                      <div className="p-6 text-sm text-slate-500 dark:text-slate-400 text-center">
                        Aucun ticket trouvé.
                      </div>
                    ) : (
                      visibleTickets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTicket(t)}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            selectedTicket?.id === t.id
                              ? 'bg-[var(--accent-soft)]'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-semibold">{t.ticketCode}</span>
                            <span>{STATUS_LABELS[t.status]}</span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-1 truncate">
                            {t.subject}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                            {t.category} · {t.firstName} {t.lastName}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7">
                  {selectedTicket ? (
                    <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-5">
                      <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {selectedTicket.ticketCode} · {selectedTicket.category} · {STATUS_LABELS[selectedTicket.status]}
                        </div>
                        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 mt-1">
                          {selectedTicket.subject}
                        </h2>
                        <p className="text-sm text-slate-700 dark:text-slate-300 mt-3 whitespace-pre-wrap">
                          {selectedTicket.message}
                        </p>
                      </div>

                      <div className="space-y-3">
                        {replies.length === 0 ? (
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Aucune réponse pour le moment.</span>
                          </div>
                        ) : (
                          replies.map((r) => (
                            <div
                              key={r.id}
                              className={`p-3.5 rounded-xl text-sm ${
                                r.isSupport
                                  ? 'bg-[var(--accent-soft)] text-slate-900 dark:text-slate-100'
                                  : 'bg-slate-50 dark:bg-[#0F161E] text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              <div className="text-xs font-semibold mb-1">
                                {r.authorName} {r.isSupport ? '· Support ProEDT' : ''}
                              </div>
                              <p className="whitespace-pre-wrap">{r.body}</p>
                            </div>
                          ))
                        )}
                      </div>

                      {selectedTicket.status !== 'closed' && (
                        <form onSubmit={handleSendReply} className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <textarea
                            required
                            rows={3}
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            placeholder="Ajouter une réponse…"
                            className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                          />
                          <button
                            type="submit"
                            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Envoyer la réponse</span>
                          </button>
                        </form>
                      )}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                      Sélectionnez un ticket à gauche pour afficher le fil de discussion.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </PublicLayout>
  );
}
