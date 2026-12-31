import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  ExternalLink,
  KeyRound,
  LifeBuoy,
  Link2,
  LogOut,
  Moon,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  School,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { AdminAuthPanel } from '../components/AdminAuthPanel';
import { BrandImage } from '../components/PublicLayout';
import { PrintMenu } from '../components/PrintMenu';
import { SiteCustomizerTab } from '../components/console/SiteCustomizerTab';
import { useApp } from '../contexts/AppContext';
import { SITE_ADMIN_EMAILS } from '../lib/firebase';
import {
  addTicketReply,
  createEstablishment,
  deleteEstablishment,
  fetchEstablishmentById,
  fetchManagedEstablishments,
  fetchSupportTickets,
  fetchTicketReplies,
  sanitizeId,
  updateEstablishment,
  updateTicketStatus,
} from '../services/firestoreService';
import type {
  Establishment,
  EstablishmentMode,
  EstablishmentType,
  SupportTicket,
  TicketReply,
} from '../types/proedt';

export function ConsolePage() {
  const {
    user,
    emailVerified,
    authReady,
    isSuperAdmin,
    darkMode,
    toggleDarkMode,
    signInGoogle,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
    navigate,
    pushToast,
    siteConfig,
  } = useApp();

  const activeHost =
    typeof window !== 'undefined' && window.location.host
      ? window.location.host
      : siteConfig.publicHost;
  const [tab, setTab] = useState<'bases' | 'tickets' | 'personnalisation'>('bases');
  const [bases, setBases] = useState<Establishment[]>([]);
  const [loading, setLoading] = useState(false);
  const [purging, setPurging] = useState(false);

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Establishment | null>(null);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Establishment | null>(null);

  // Create form
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<EstablishmentType>('Collège');
  const [newCity, setNewCity] = useState('Albertville');
  const [newPostal, setNewPostal] = useState('73200');
  const [newYear, setNewYear] = useState('2026-2027');
  const [newSlug, setNewSlug] = useState('');
  const [newMode, setNewMode] = useState<EstablishmentMode>('vierge');
  const [newPublic, setNewPublic] = useState(true);

  // Edit form
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editPublic, setEditPublic] = useState(true);

  // Link form
  const [linkSlug, setLinkSlug] = useState('');

  // Backup file input
  const restoreInputRef = useRef<HTMLInputElement>(null);

  // Tickets admin state
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [activeTicket, setActiveTicket] = useState<SupportTicket | null>(null);
  const [replies, setReplies] = useState<TicketReply[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);
  const [smtpMissing, setSmtpMissing] = useState<string[]>([]);
  const [smtpError, setSmtpError] = useState<string | null>(null);
  const [smtpVerified, setSmtpVerified] = useState<boolean | null>(null);
  const [smtpTesting, setSmtpTesting] = useState(false);

  const checkSmtpStatus = useCallback(async (verify = false) => {
    if (verify) setSmtpTesting(true);
    try {
      const resp = await fetch(verify ? '/api/support/status?verify=1' : '/api/support/status');
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        setSmtpConfigured(false);
        setSmtpVerified(false);
        setSmtpMissing([]);
        setSmtpError(
          `Route /api/support indisponible (HTTP ${resp.status} · ${ct || 'format inconnu'}). Vérifiez que le déploiement inclut le dossier /api et le vercel.json à jour.`
        );
        return;
      }
      const d = (await resp.json()) as {
        configured?: boolean;
        missing?: string[];
        verified?: boolean;
        error?: string;
      };
      setSmtpConfigured(Boolean(d.configured));
      setSmtpMissing(Array.isArray(d.missing) ? d.missing : []);
      if (verify) {
        setSmtpVerified(Boolean(d.verified));
        setSmtpError(d.error || null);
      }
    } catch {
      setSmtpConfigured(false);
      setSmtpVerified(false);
      setSmtpError('Impossible de joindre le relais serveur /api/support/status.');
    } finally {
      if (verify) setSmtpTesting(false);
    }
  }, []);

  useEffect(() => {
    if (tab !== 'tickets') return;
    checkSmtpStatus(false);
  }, [tab, checkSmtpStatus]);

  const loadBases = useCallback(async () => {
    if (!user || !emailVerified) return;
    setLoading(true);
    try {
      const rows = await fetchManagedEstablishments(user.uid, user.email);
      setBases(rows);
    } catch {
      pushToast('Impossible de charger les bases Firestore.', 'error');
    } finally {
      setLoading(false);
    }
  }, [user, emailVerified, pushToast]);

  useEffect(() => {
    if (authReady && user && emailVerified) {
      loadBases();
    }
  }, [authReady, user, emailVerified, loadBases]);

  useEffect(() => {
    if (tab === 'tickets' && user && emailVerified) {
      fetchSupportTickets(user.uid, user.email)
        .then(setTickets)
        .catch(() => setTickets([]));
    }
  }, [tab, user, emailVerified]);

  useEffect(() => {
    if (!activeTicket) {
      setReplies([]);
      return;
    }
    fetchTicketReplies(activeTicket.id)
      .then(setReplies)
      .catch(() => setReplies([]));
  }, [activeTicket]);

  const legacyBases = bases.filter(
    (b) => b.id === 'college-la-sambuy' || b.id === 'developpement'
  );

  const handlePurgeLegacyBases = async () => {
    if (!user || legacyBases.length === 0) return;
    setPurging(true);
    try {
      for (const b of legacyBases) {
        await deleteEstablishment(b.id);
      }
      await loadBases();
      pushToast('Les bases Collège la Sambuy et Développement ont été supprimées de Firestore.', 'success');
    } catch {
      pushToast('Erreur lors de la suppression des bases.', 'error');
    } finally {
      setPurging(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newName.trim()) return;
    const slug = sanitizeId(newSlug.trim() || newName.trim());
    const stats =
      newMode === 'demo'
        ? {
            eleves: 240,
            responsables: 180,
            professeurs: 24,
            personnels: 6,
            classes: 12,
            groupes: 2,
            matieres: 14,
            salles: 10,
            reservations: 0,
            materiels: 5,
            bulletins: 0,
            documents: 1,
            comptes: 270,
          }
        : {
            eleves: 0,
            responsables: 0,
            professeurs: 0,
            personnels: 0,
            classes: 0,
            groupes: 0,
            matieres: 0,
            salles: 0,
            reservations: 0,
            materiels: 0,
            bulletins: 0,
            documents: 0,
            comptes: 1,
          };
    try {
      const created = await createEstablishment({
        id: slug,
        slug,
        name: newName.trim(),
        type: newType,
        city: newCity.trim(),
        postalCode: newPostal.trim(),
        academicYear: newYear.trim() || '2026-2027',
        accentColor: siteConfig.accentColor || '#152858',
        isPublic: newPublic,
        mode: newMode,
        ownerId: user.uid,
        ownerName: user.displayName || user.email || 'Admin',
        lat: 45.6754,
        lng: 6.3927,
        stats,
      });
      setBases((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
      setCreateOpen(false);
      setNewName('');
      setNewSlug('');
      pushToast(`Établissement « ${created.name} » créé.`, 'success');
    } catch {
      pushToast('Erreur lors de la création de l’établissement.', 'error');
    }
  };

  const handleLinkBase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkSlug.trim()) return;
    const found = await fetchEstablishmentById(linkSlug.trim());
    if (!found) {
      pushToast('Aucune base publique trouvée avec cet identifiant.', 'warning');
      return;
    }
    setBases((prev) => (prev.some((b) => b.id === found.id) ? prev : [found, ...prev]));
    setLinkOpen(false);
    setLinkSlug('');
    pushToast(`Base « ${found.name} » associée à la vue.`, 'success');
  };

  const openEdit = (est: Establishment) => {
    setEditTarget(est);
    setEditName(est.name);
    setEditSlug(est.slug);
    setEditPublic(est.isPublic);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const nextSlug = sanitizeId(editSlug || editTarget.slug);
    try {
      await updateEstablishment(editTarget.id, {
        name: editName.trim() || editTarget.name,
        slug: nextSlug,
        isPublic: editPublic,
      });
      setBases((prev) =>
        prev.map((b) =>
          b.id === editTarget.id
            ? { ...b, name: editName.trim() || b.name, slug: nextSlug, isPublic: editPublic }
            : b
        )
      );
      setEditTarget(null);
      pushToast('Paramètres de la base mis à jour.', 'success');
    } catch {
      pushToast('Erreur lors de la mise à jour.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteEstablishment(deleteTarget.id);
      setBases((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      setDeleteTarget(null);
      pushToast('Base supprimée.', 'success');
    } catch {
      pushToast('Suppression impossible (droits insuffisants).', 'error');
    }
  };

  const handleExportBackup = () => {
    const payload = {
      app: siteConfig.siteName,
      version: siteConfig.siteVersion,
      exportedAt: new Date().toISOString(),
      establishments: bases,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proedt-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast('Sauvegarde JSON téléchargée.', 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { establishments?: Establishment[] };
      if (!Array.isArray(parsed.establishments)) {
        pushToast('Fichier de sauvegarde invalide.', 'error');
        return;
      }
      for (const est of parsed.establishments) {
        await createEstablishment({
          ...est,
          ownerId: user.uid,
          ownerName: user.displayName || user.email || 'Admin',
        });
      }
      await loadBases();
      pushToast(`${parsed.establishments.length} base(s) restaurée(s) depuis la sauvegarde.`, 'success');
    } catch {
      pushToast('Erreur lors de la lecture du fichier de sauvegarde.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyLink = (slug: string) => {
    const url = `${window.location.origin}/${slug}`;
    navigator.clipboard
      ?.writeText(url)
      .then(() => pushToast('Lien copié dans le presse-papiers.', 'success'))
      .catch(() => pushToast(url, 'info'));
  };

  const handleTicketReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !user || !replyBody.trim()) return;
    const text = replyBody.trim();
    const authorName = user.displayName || 'Support ProEDT';
    try {
      const rep = await addTicketReply(activeTicket.id, {
        authorName,
        authorId: user.uid,
        isSupport: true,
        body: text,
      });
      if (activeTicket.status === 'open') {
        await updateTicketStatus(activeTicket.id, 'answered');
        setTickets((prev) =>
          prev.map((t) => (t.id === activeTicket.id ? { ...t, status: 'answered' } : t))
        );
        setActiveTicket({ ...activeTicket, status: 'answered' });
      }
      setReplies((prev) => [...prev, rep]);
      setReplyBody('');

      // Send email copy via server-side SMTP (best-effort)
      let mailSent = false;
      let mailErr = '';
      try {
        const resp = await fetch('/api/support/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'reply',
            ticketCode: activeTicket.ticketCode,
            email: activeTicket.email,
            subject: activeTicket.subject,
            authorName,
            body: text,
          }),
        });
        mailSent = resp.ok;
        if (!resp.ok) {
          const ct = resp.headers.get('content-type') || '';
          if (ct.includes('application/json')) {
            const j = (await resp.json()) as { error?: string };
            mailErr = j.error || '';
          } else {
            mailErr = 'Route API /api/support/send non déployée.';
          }
        }
      } catch {
        mailSent = false;
        mailErr = 'Serveur e-mail inaccessible.';
      }

      pushToast(
        mailSent
          ? 'Réponse support enregistrée et envoyée par e-mail au client.'
          : `Réponse enregistrée (e-mail non envoyé${mailErr ? ` : ${mailErr}` : ''}).`,
        mailSent ? 'success' : 'warning'
      );
    } catch {
      pushToast('Erreur lors de l’envoi de la réponse.', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] dark:bg-[#0B1017] text-slate-900 dark:text-slate-100 transition-colors flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F161E] no-print">
        <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 min-h-16 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
            >
              <BrandImage />
              <span className="text-[16px] font-bold tracking-tight font-display text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {siteConfig.siteName}
              </span>
            </button>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-[14px] font-medium text-slate-600 dark:text-slate-300 truncate">
              Console Super Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && (
              <div className="hidden sm:flex flex-col items-end leading-tight mr-1">
                <span className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">
                  {user.displayName || 'Administrateur'}
                </span>
                <span className="text-[12px] text-slate-500 dark:text-slate-400">
                  {user.email}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              title="Changer le thème de la console"
              aria-label="Changer le thème de la console"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <PrintMenu />
            {user && (
              <button
                type="button"
                onClick={() => setAccountsOpen(true)}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Comptes Google</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/documentation')}
              className="hidden xl:inline-flex px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Documentation
            </button>
            <button
              type="button"
              onClick={() => navigate('/telechargement')}
              className="hidden lg:inline-flex px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Téléchargement
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hidden md:inline-flex px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Accueil
            </button>
            {user ? (
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={signInGoogle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-white text-[13px] font-semibold cursor-pointer"
              >
                <span>Connexion Google</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 py-10 flex-1">
        {!authReady ? (
          <div className="py-16 text-center text-sm text-slate-500">Chargement…</div>
        ) : !user ? (
          <div className="max-w-lg mx-auto bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-8 space-y-5 mt-8">
            <div className="text-center">
              <div className="w-12 h-12 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-text)] flex items-center justify-center mx-auto mb-4">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
                Console Super Admin
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
                Connectez-vous avec Google ou par e-mail et mot de passe pour gérer vos bases établissements et personnaliser {siteConfig.siteName}.
              </p>
            </div>
            <AdminAuthPanel />
          </div>
        ) : (
          <>
            {!emailVerified && (
              <div className="mb-6 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                  <strong>Vérification d’e-mail requise :</strong> pour sécuriser la base et activer vos droits d’administrateur, cliquez sur le lien envoyé à <span className="font-mono">{user.email}</span>.
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => resendVerificationEmail().catch(() => pushToast('Envoi impossible pour le moment.', 'error'))}
                    className="px-3 py-1.5 rounded-lg border border-amber-400 dark:border-amber-700 bg-white dark:bg-[#0F161E] text-xs font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
                  >
                    Renvoyer l’e-mail
                  </button>
                  <button
                    type="button"
                    onClick={() => refreshAuthUser()}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold cursor-pointer hover:bg-amber-700"
                  >
                    J’ai vérifié
                  </button>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-[13px] font-semibold mb-1 text-[var(--accent-text)]">
                  Gestion des bases uniquement
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 font-display">
                  Vos sites établissements
                </h1>
                <p className="text-[14px] text-slate-600 dark:text-slate-300 mt-1.5">
                  Créez, associez, renommez et gérez vos bases établissements et vos liens web.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportBackup}
                />
                <button
                  type="button"
                  onClick={handleExportBackup}
                  title="Sauvegarder toutes vos bases en JSON"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>Sauvegarder</span>
                </button>
                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  title="Restaurer depuis un fichier JSON"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <CloudDownload className="w-4 h-4" />
                  <span>Restaurer</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLinkOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] hover:bg-slate-50 dark:hover:bg-slate-800 text-[13.5px] font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Associer une base</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-white text-[13.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer bg-[var(--accent)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Créer un établissement</span>
                </button>
              </div>
            </div>

            {/* Sub-navigation */}
            <div className="flex flex-wrap items-center justify-between gap-4 py-5 border-b border-slate-200 dark:border-slate-800 mb-6 no-print">
              <div className="inline-flex p-1 rounded-xl bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 gap-1">
                <button
                  type="button"
                  onClick={() => setTab('bases')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'bases' ? 'bg-[var(--accent)] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Bases établissements ({bases.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('tickets')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    tab === 'tickets' ? 'bg-[var(--accent)] text-white' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Tickets Support
                </button>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setTab('personnalisation')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      tab === 'personnalisation'
                        ? 'bg-[var(--accent)] text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>Personnalisation du site</span>
                  </button>
                )}
              </div>
              {legacyBases.length > 0 && (
                <button
                  type="button"
                  disabled={purging}
                  onClick={handlePurgeLegacyBases}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-xs font-semibold text-red-700 dark:text-red-300 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{purging ? 'Suppression…' : `Supprimer les bases obsolètes (${legacyBases.length})`}</span>
                </button>
              )}
            </div>

            {tab === 'bases' ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-4 border-b border-slate-200 dark:border-slate-800 mb-8">
                  <div>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Bases rattachées</p>
                    <p className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
                      {bases.length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12.5px] text-slate-500 dark:text-slate-400">Adresse active du serveur</p>
                    <p className="text-[14px] font-mono text-slate-800 dark:text-slate-200 mt-2 truncate" title={activeHost}>
                      {activeHost}
                    </p>
                  </div>
                  <div className="flex sm:justify-end items-center no-print">
                    <button
                      type="button"
                      onClick={loadBases}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                      <span>Actualiser la liste</span>
                    </button>
                  </div>
                </div>

                {bases.length === 0 ? (
                  <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-4">
                    <School className="w-8 h-8 text-slate-400 mx-auto" />
                    <div className="space-y-1">
                      <h2 className="font-display text-lg font-bold">Aucune base dans votre console</h2>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        Créez votre premier établissement ou restaurez une sauvegarde JSON pour commencer.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setCreateOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Créer un établissement</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => restoreInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
                      >
                        <CloudDownload className="w-4 h-4" />
                        <span>Importer une sauvegarde</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {bases.map((est) => (
                      <div
                        key={est.id}
                        className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-4"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                              <School className="w-4 h-4 text-[var(--accent-text)] self-center shrink-0" />
                              <h3 className="text-[18px] font-bold text-slate-900 dark:text-slate-100 font-display">
                                {est.name}
                              </h3>
                              <span className="text-[13px] text-slate-500 dark:text-slate-400">
                                {est.type} · {est.city} · {est.academicYear}
                              </span>
                            </div>
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
                              <span className="text-slate-500 dark:text-slate-400">
                                ID base : <span className="font-mono text-slate-800 dark:text-slate-200">{est.slug}</span>
                              </span>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <button
                                type="button"
                                onClick={() => navigate(`/${est.slug}`)}
                                className="font-mono text-[var(--accent-text)] hover:underline truncate max-w-full cursor-pointer"
                              >
                                https://{activeHost}/{est.slug}
                              </button>
                            </div>
                            <p className="mt-2.5 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {est.stats.eleves} élèves · {est.stats.professeurs} professeurs · {est.stats.classes} classes · {est.stats.salles} salles · {est.stats.comptes} comptes
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/${est.slug}`)}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-[13.5px] font-semibold transition-opacity hover:opacity-90 cursor-pointer bg-[var(--accent)]"
                            >
                              <span>Gérer l’établissement</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/${est.slug}`)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[13px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Ouvrir le site</span>
                            </button>
                          </div>
                        </div>

                        <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                          <div className="flex flex-wrap items-center gap-4 text-slate-500 dark:text-slate-400">
                            <span>Annuaire public : {est.isPublic ? 'Visible' : 'Masqué'}</span>
                            <span>
                              Mode :{' '}
                              {est.mode === 'vierge'
                                ? 'Base vierge'
                                : est.mode === 'demo'
                                  ? 'Base d’exemple'
                                  : 'Base vierge / personnalisée'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(est.slug)}
                              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copier le lien</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(est)}
                              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-medium cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Modifier ID / lien</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(est)}
                              className="inline-flex items-center gap-1.5 text-red-600 dark:text-red-400 hover:text-red-700 font-medium cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Supprimer</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : tab === 'personnalisation' && isSuperAdmin ? (
              <SiteCustomizerTab />
            ) : (
              <div className="space-y-4">
                {smtpConfigured !== null && (
                  <div
                    className={`rounded-xl border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                      smtpConfigured && smtpVerified !== false && !smtpError
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                    }`}
                  >
                    <span>
                      {smtpError
                        ? smtpError
                        : smtpConfigured
                          ? smtpVerified
                            ? 'Relais e-mail SMTP actif et connexion vérifiée avec succès.'
                            : 'Relais e-mail SMTP actif : les tickets et réponses sont transmis automatiquement par e-mail.'
                          : `Relais e-mail SMTP non configuré${
                              smtpMissing.length > 0 ? ` (manque : ${smtpMissing.join(', ')})` : ''
                            }. Ajoutez les variables SMTP_* dans les secrets serveur (.env / Vercel) puis redéployez.`}
                    </span>
                    <button
                      type="button"
                      disabled={smtpTesting}
                      onClick={() => checkSmtpStatus(true)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-current/30 font-semibold hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-50 cursor-pointer shrink-0"
                    >
                      <RefreshCw className={`w-3 h-3 ${smtpTesting ? 'animate-spin' : ''}`} />
                      <span>{smtpTesting ? 'Test…' : 'Tester la connexion'}</span>
                    </button>
                  </div>
                )}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                  {tickets.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">Aucun ticket support.</div>
                  ) : (
                    tickets.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveTicket(t)}
                        className={`w-full text-left p-4 cursor-pointer ${
                          activeTicket?.id === t.id
                            ? 'bg-[var(--accent-soft)]'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex justify-between text-xs text-slate-500">
                          <span className="font-mono font-semibold">{t.ticketCode}</span>
                          <span>{t.status}</span>
                        </div>
                        <div className="font-semibold text-sm mt-1 truncate">{t.subject}</div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {t.firstName} {t.lastName} · {t.email}
                        </div>
                      </button>
                    ))
                  )}
                </div>
                <div className="lg:col-span-7">
                  {activeTicket ? (
                    <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                        <div>
                          <div className="text-xs font-mono text-slate-500">{activeTicket.ticketCode} · {activeTicket.category}</div>
                          <h3 className="font-display text-lg font-bold mt-0.5">{activeTicket.subject}</h3>
                        </div>
                        {isSuperAdmin && (
                          <select
                            value={activeTicket.status}
                            onChange={async (e) => {
                              const st = e.target.value as SupportTicket['status'];
                              await updateTicketStatus(activeTicket.id, st);
                              setActiveTicket({ ...activeTicket, status: st });
                              setTickets((prev) => prev.map((t) => (t.id === activeTicket.id ? { ...t, status: st } : t)));
                            }}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-xs"
                          >
                            <option value="open">Ouvert</option>
                            <option value="answered">Répondu</option>
                            <option value="closed">Fermé</option>
                          </select>
                        )}
                      </div>
                      <p className="text-sm whitespace-pre-wrap text-slate-700 dark:text-slate-300">{activeTicket.message}</p>
                      <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                        {replies.map((r) => (
                          <div key={r.id} className="p-3 rounded-xl bg-slate-50 dark:bg-[#0F161E] text-sm">
                            <div className="text-xs font-semibold mb-1">{r.authorName}</div>
                            <p className="whitespace-pre-wrap">{r.body}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleTicketReply} className="space-y-2">
                        <textarea
                          rows={3}
                          required
                          value={replyBody}
                          onChange={(e) => setReplyBody(e.target.value)}
                          placeholder="Répondre à l’utilisateur…"
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm"
                        />
                        <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                          Envoyer la réponse
                        </button>
                      </form>
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
                      Sélectionnez un ticket pour le consulter.
                    </div>
                  )}
                </div>
              </div>
              </div>
            )}
          </>
        )}
      </main>

      <footer className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 xl:px-12 pb-8 pt-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-slate-500 dark:text-slate-400 no-print">
        <span>{siteConfig.siteName} — Console Super Administrateur</span>
        <span className="font-mono text-[12px] text-slate-400 dark:text-slate-500">{siteConfig.siteVersion}</span>
      </footer>

      <button
        type="button"
        onClick={() => navigate('/support')}
        aria-label="Ouvrir le Support Client"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-[13.5px] font-semibold shadow-lg hover:opacity-95 transition-all cursor-pointer no-print border border-white/15 bg-[var(--accent)]"
      >
        <LifeBuoy className="w-4 h-4 shrink-0" />
        <span>Support Client</span>
      </button>

      {/* Create Establishment Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setCreateOpen(false)}>
          <form onSubmit={handleCreate} onClick={(e) => e.stopPropagation()} className="w-full max-w-lg bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Créer un établissement</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nom de l’établissement *</label>
              <input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ex. Collège Jean Moulin" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Type</label>
                <select value={newType} onChange={(e) => setNewType(e.target.value as EstablishmentType)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm">
                  <option value="Collège">Collège</option>
                  <option value="Lycée">Lycée</option>
                  <option value="Cité scolaire">Cité scolaire</option>
                  <option value="Établissement privé">Établissement privé</option>
                  <option value="École">École</option>
                  <option value="Campus">Campus</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Année scolaire</label>
                <input value={newYear} onChange={(e) => setNewYear(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Ville</label>
                <input value={newCity} onChange={(e) => setNewCity(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Code postal</label>
                <input value={newPostal} onChange={(e) => setNewPostal(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">ID / lien personnalisé</label>
              <input value={newSlug} onChange={(e) => setNewSlug(e.target.value)} placeholder={sanitizeId(newName || 'mon-etablissement')} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Mode d’initialisation</label>
                <select value={newMode} onChange={(e) => setNewMode(e.target.value as EstablishmentMode)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm">
                  <option value="vierge">Base vierge</option>
                  <option value="demo">Base d’exemple</option>
                  <option value="personnalisee">Personnalisée</option>
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs pt-5 cursor-pointer">
                <input type="checkbox" checked={newPublic} onChange={(e) => setNewPublic(e.target.checked)} />
                <span>Visible dans l’annuaire public</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">Créer la base</button>
            </div>
          </form>
        </div>
      )}

      {/* Link existing base Modal */}
      {linkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setLinkOpen(false)}>
          <form onSubmit={handleLinkBase} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Associer une base existante</h2>
            <p className="text-xs text-slate-500">Saisissez l’identifiant (slug) de l’établissement à rattacher à votre console.</p>
            <input required value={linkSlug} onChange={(e) => setLinkSlug(e.target.value)} placeholder="ex. college-jean-moulin" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setLinkOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">Associer</button>
            </div>
          </form>
        </div>
      )}

      {/* Edit ID / link Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setEditTarget(null)}>
          <form onSubmit={handleSaveEdit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold">Modifier ID / lien</h2>
            <div>
              <label className="block text-xs font-medium mb-1">Nom</label>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Lien / Slug</label>
              <input required value={editSlug} onChange={(e) => setEditSlug(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm font-mono" />
            </div>
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={editPublic} onChange={(e) => setEditPublic(e.target.checked)} />
              <span>Visible dans l’annuaire public</span>
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer">Enregistrer</button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setDeleteTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-red-600 dark:text-red-400">Supprimer « {deleteTarget.name} » ?</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Cette action supprime la fiche principale de l’établissement de votre console. Exportez d’abord une sauvegarde JSON si nécessaire.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer">Annuler</button>
              <button type="button" onClick={handleConfirmDelete} className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold cursor-pointer">Supprimer</button>
            </div>
          </div>
        </div>
      )}

      {/* Connected Google Accounts Modal */}
      {accountsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4" onClick={() => setAccountsOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Comptes Google connectés</h2>
              <button type="button" onClick={() => setAccountsOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0F161E] border border-slate-200 dark:border-slate-800">
              <div className="text-sm font-semibold">{user?.displayName || 'Administrateur'}</div>
              <div className="text-xs text-slate-500 font-mono mt-0.5">{user?.email}</div>
              <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                {isSuperAdmin
                  ? `Rôle : Admin du site (créateur : ${siteConfig.creatorName})`
                  : 'Rôle : Propriétaire de base'}
              </div>
            </div>
            {isSuperAdmin && (
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Comptes Admin du site autorisés
                </div>
                {SITE_ADMIN_EMAILS.map((email) => (
                  <div key={email} className="text-xs font-mono text-slate-600 dark:text-slate-400">
                    {email}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={signInGoogle} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer">
                Changer de compte Google
              </button>
              <button type="button" onClick={() => setAccountsOpen(false)} className="px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold cursor-pointer">
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
