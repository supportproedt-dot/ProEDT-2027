import React, { useRef, useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  LifeBuoy,
  Navigation,
  Palette,
  RotateCcw,
  Save,
  School,
  BookOpen,
  Download,
  Home,
} from 'lucide-react';
import { BrandImage } from '../PublicLayout';
import { useApp } from '../../contexts/AppContext';
import {
  DEFAULT_ACCENT_COLOR,
  DEFAULT_LOGO_URL,
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
  type SiteCardText,
  type SiteConfig,
} from '../../types/siteConfig';

type CustomizerSection =
  | 'identite'
  | 'onglets'
  | 'accueil'
  | 'fonctionnalites'
  | 'organisation'
  | 'annuaire'
  | 'documentation'
  | 'telechargement'
  | 'support';

const ACCENT_PRESETS = [
  { hex: '#152858', label: 'Bleu ProEDT (défaut)' },
  { hex: '#0F4C5C', label: 'Pétrole' },
  { hex: '#1D4E3E', label: 'Sapin' },
  { hex: '#5B2A4A', label: 'Bordeaux' },
  { hex: '#334155', label: 'Ardoise' },
  { hex: '#1E293B', label: 'Nuit' },
];

const SECTIONS: { id: CustomizerSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'identite', label: 'Identité, Logo & Couleurs', icon: Palette },
  { id: 'onglets', label: 'Onglets de navigation', icon: Navigation },
  { id: 'accueil', label: 'Page Accueil', icon: Home },
  { id: 'fonctionnalites', label: 'Fonctionnalités', icon: LayoutGrid },
  { id: 'organisation', label: 'Organisation', icon: Layers },
  { id: 'annuaire', label: 'Annuaire', icon: School },
  { id: 'documentation', label: 'Documentation', icon: BookOpen },
  { id: 'telechargement', label: 'Téléchargement', icon: Download },
  { id: 'support', label: 'Support', icon: LifeBuoy },
];

function FieldInput({
  label,
  value,
  onChange,
  placeholder,
  mono,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  mono?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700 ${
          mono ? 'font-mono text-xs' : ''
        }`}
      />
    </div>
  );
}

function FieldTextarea({
  label,
  value,
  onChange,
  rows = 2,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  rows?: number;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
        {label}
      </label>
      <textarea
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-300 dark:focus:ring-slate-700"
      />
    </div>
  );
}

function CardEditor({
  heading,
  card,
  showMeta,
  showSub,
  showFoot,
  onChange,
}: {
  heading: string;
  card: SiteCardText;
  showMeta?: boolean;
  showSub?: boolean;
  showFoot?: boolean;
  onChange: (next: SiteCardText) => void;
}) {
  return (
    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0F161E] space-y-3">
      <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
        <FileText className="w-3.5 h-3.5 text-[var(--accent-text)]" />
        <span>{heading}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FieldInput
          label="Titre"
          value={card.title}
          onChange={(v) => onChange({ ...card, title: v })}
        />
        {showMeta && (
          <FieldInput
            label="Badge / Numéro"
            value={card.meta || ''}
            onChange={(v) => onChange({ ...card, meta: v })}
          />
        )}
        {showSub && (
          <FieldInput
            label="Sous-titre"
            value={card.sub || ''}
            onChange={(v) => onChange({ ...card, sub: v })}
          />
        )}
        {showFoot && (
          <FieldInput
            label="Pied de carte / Lien"
            value={card.foot || ''}
            onChange={(v) => onChange({ ...card, foot: v })}
            mono
          />
        )}
      </div>
      <FieldTextarea
        label="Texte descriptif"
        value={card.body}
        onChange={(v) => onChange({ ...card, body: v })}
        rows={2}
      />
    </div>
  );
}

async function compressImageToDataUrl(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image illisible'));
      el.src = objectUrl;
    });
    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponible');
    ctx.drawImage(img, 0, 0, w, h);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > 180000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    if (dataUrl.length > 180000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.6);
    }
    if (dataUrl.length > 180000) {
      throw new Error('Image trop volumineuse après compression (max 180 Ko).');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function SiteCustomizerTab() {
  const {
    siteConfig,
    setSiteConfigPreview,
    persistSiteConfig,
    resetSiteConfigToDefault,
    pushToast,
  } = useApp();

  const [section, setSection] = useState<CustomizerSection>('identite');
  const [draft, setDraft] = useState<SiteConfig>(() => mergeSiteConfig(siteConfig));
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [hexInput, setHexInput] = useState(siteConfig.accentColor || DEFAULT_ACCENT_COLOR);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const importInputRef = useRef<HTMLInputElement>(null);

  const applyDraft = (next: SiteConfig) => {
    setDraft(next);
    setSiteConfigPreview(next);
  };

  const updateRoot = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => {
    applyDraft({ ...draft, [key]: value });
  };

  const updatePages = (updater: (pages: SiteConfig['pages']) => SiteConfig['pages']) => {
    applyDraft({ ...draft, pages: updater(draft.pages) });
  };

  const handleAccentChange = (hex: string) => {
    setHexInput(hex);
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) {
      updateRoot('accentColor', hex.toUpperCase());
    }
  };

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      updateRoot('logoUrl', dataUrl);
      pushToast('Logo chargé en aperçu. Cliquez sur « Enregistrer sur le site » pour publier.', 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Erreur lors du chargement du logo.', 'error');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    const pagesJsonLength = JSON.stringify(draft.pages).length;
    if (pagesJsonLength > 29500) {
      pushToast('Le contenu des pages dépasse la limite Firestore (30 000 caractères).', 'error');
      return;
    }
    if (draft.logoUrl.length > 195000) {
      pushToast('Le logo est trop volumineux (max 195 Ko).', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalizedHex = /^#[0-9a-fA-F]{6}$/.test(hexInput)
        ? hexInput.toUpperCase()
        : draft.accentColor;
      const toSave = mergeSiteConfig({ ...draft, accentColor: normalizedHex });
      await persistSiteConfig(toSave);
      setDraft(toSave);
      setHexInput(toSave.accentColor);
      pushToast('Personnalisation enregistrée et publiée sur tout le site.', 'success');
    } catch {
      pushToast('Impossible d’enregistrer la personnalisation dans Firestore.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setResetting(true);
    try {
      await resetSiteConfigToDefault();
      setDraft(DEFAULT_SITE_CONFIG);
      setHexInput(DEFAULT_ACCENT_COLOR);
      pushToast('Site réinitialisé par défaut (couleur #152858).', 'success');
    } catch {
      pushToast('Erreur lors de la réinitialisation.', 'error');
    } finally {
      setResetting(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proedt-personnalisation-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    pushToast('Configuration JSON exportée.', 'success');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<SiteConfig>;
      const merged = mergeSiteConfig(parsed);
      applyDraft(merged);
      setHexInput(merged.accentColor);
      pushToast('Configuration importée en aperçu. Pensez à enregistrer.', 'success');
    } catch {
      pushToast('Fichier JSON de personnalisation invalide.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const pagesBytes = JSON.stringify(draft.pages).length;

  return (
    <div className="space-y-6">
      {/* Top action bar */}
      <div className="bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--accent-text)]" />
            <span>Personnalisation totale du site</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <Eye className="w-3.5 h-3.5" />
            <span>Aperçu en direct actif · Taille textes : {pagesBytes} / 30 000 car.</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={handleImportJson}
          />
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>Exporter JSON</span>
          </button>
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
          >
            <CloudDownload className="w-3.5 h-3.5" />
            <span>Importer JSON</span>
          </button>
          <button
            type="button"
            disabled={resetting}
            onClick={handleResetAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{resetting ? 'Réinitialisation…' : 'Réinitialiser (#152858)'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Enregistrement…' : 'Enregistrer sur le site'}</span>
          </button>
        </div>
      </div>

      {/* Layout: sidebar sections + editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-2 space-y-1">
          {SECTIONS.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSection(s.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-9 bg-white dark:bg-[#131B24] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6">
          {section === 'identite' && (
            <>
              <div>
                <h3 className="font-display text-base font-bold">Identité, Logo &amp; Couleurs</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Personnalisez le logo, la couleur principale (par défaut #152858) et les informations globales affichées dans l’en-tête et le pied de page.
                </p>
              </div>

              {/* Live Brand Preview */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F161E] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <BrandImage size="lg" srcOverride={draft.logoUrl} />
                  <div>
                    <div className="font-display font-bold text-lg text-slate-900 dark:text-slate-100 leading-tight">
                      {draft.siteName || 'ProEDT 2027'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {draft.siteSubtitle || 'Logiciel de Gestion scolaire'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-lg border border-black/10 shrink-0"
                    style={{ backgroundColor: draft.accentColor }}
                  />
                  <span className="font-mono text-xs font-semibold">{draft.accentColor}</span>
                </div>
              </div>

              {/* Logo controls */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Logo du site</h4>
                <div className="flex flex-wrap items-center gap-2.5">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleLogoFile}
                  />
                  <button
                    type="button"
                    disabled={uploadingLogo}
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingLogo ? 'Traitement…' : 'Importer un logo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateRoot('logoUrl', DEFAULT_LOGO_URL)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Logo par défaut</span>
                  </button>
                </div>
                <FieldInput
                  label="URL du logo (ou image intégrée base64)"
                  value={draft.logoUrl}
                  onChange={(v) => updateRoot('logoUrl', v)}
                  placeholder="https://... ou /src/assets/..."
                  mono
                />
              </div>

              {/* Accent color controls */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Couleur principale du site
                  </h4>
                  <button
                    type="button"
                    onClick={() => handleAccentChange(DEFAULT_ACCENT_COLOR)}
                    className="text-xs font-semibold text-[var(--accent-text)] hover:underline cursor-pointer"
                  >
                    Réinitialiser #152858
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(hexInput) ? hexInput : DEFAULT_ACCENT_COLOR}
                    onChange={(e) => handleAccentChange(e.target.value)}
                    className="w-11 h-10 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={hexInput}
                    onChange={(e) => handleAccentChange(e.target.value)}
                    placeholder="#152858"
                    maxLength={7}
                    className="w-32 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F161E] font-mono text-sm"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    {ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        title={preset.label}
                        onClick={() => handleAccentChange(preset.hex)}
                        className={`w-7 h-7 rounded-lg border-2 cursor-pointer transition-transform hover:scale-105 ${
                          draft.accentColor.toUpperCase() === preset.hex.toUpperCase()
                            ? 'border-slate-900 dark:border-white'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: preset.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Global metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <FieldInput
                  label="Nom du site"
                  value={draft.siteName}
                  onChange={(v) => updateRoot('siteName', v)}
                />
                <FieldInput
                  label="Sous-titre (sous le logo)"
                  value={draft.siteSubtitle}
                  onChange={(v) => updateRoot('siteSubtitle', v)}
                />
                <FieldInput
                  label="Version affichée"
                  value={draft.siteVersion}
                  onChange={(v) => updateRoot('siteVersion', v)}
                  mono
                />
                <FieldInput
                  label="Créateur / Éditeur"
                  value={draft.creatorName}
                  onChange={(v) => updateRoot('creatorName', v)}
                />
                <FieldInput
                  label="Nom de domaine public (sans https://)"
                  value={draft.publicHost}
                  onChange={(v) => updateRoot('publicHost', v)}
                  mono
                />
                <FieldInput
                  label="E-mail de support"
                  value={draft.supportEmail}
                  onChange={(v) => updateRoot('supportEmail', v)}
                  type="email"
                />
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Texte du pied de page"
                    value={draft.footerTagline}
                    onChange={(v) => updateRoot('footerTagline', v)}
                  />
                </div>
                <label className="sm:col-span-2 inline-flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={draft.showFloatingSupport}
                    onChange={(e) => updateRoot('showFloatingSupport', e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  <span>Afficher le bouton flottant « Support Client » en bas à droite</span>
                </label>
              </div>
            </>
          )}

          {section === 'onglets' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-display text-base font-bold">Onglets de navigation</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Renommez chaque onglet de la barre de navigation et choisissez ceux qui sont visibles pour les visiteurs.
                </p>
              </div>
              <div className="space-y-2.5">
                {draft.pages.nav.map((tabItem, idx) => (
                  <div
                    key={tabItem.id}
                    className="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#0F161E]"
                  >
                    <div className="flex-1">
                      <input
                        type="text"
                        value={tabItem.label}
                        onChange={(e) => {
                          const nextNav = draft.pages.nav.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          );
                          updatePages((p) => ({ ...p, nav: nextNav }));
                        }}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#131B24] text-sm font-medium"
                      />
                    </div>
                    <span className="font-mono text-xs text-slate-500 w-36 truncate">{tabItem.path}</span>
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={tabItem.id === 'accueil' ? true : tabItem.enabled}
                        disabled={tabItem.id === 'accueil'}
                        onChange={(e) => {
                          const nextNav = draft.pages.nav.map((item, i) =>
                            i === idx ? { ...item, enabled: e.target.checked } : item
                          );
                          updatePages((p) => ({ ...p, nav: nextNav }));
                        }}
                      />
                      <span>{tabItem.id === 'accueil' ? 'Toujours affiché' : 'Afficher'}</span>
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {section === 'accueil' && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-base font-bold">Page Accueil</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Modifiez tous les titres, descriptions, boutons et bandeaux de la page d’accueil.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldInput
                  label="Titre du guide de connexion"
                  value={draft.pages.home.guideTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideTitle: v } }))}
                />
                <FieldInput
                  label="Sous-titre du guide"
                  value={draft.pages.home.guideSubtitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideSubtitle: v } }))}
                />
                <FieldInput
                  label="Carte guide 1 — Titre"
                  value={draft.pages.home.guideCard1Title}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideCard1Title: v } }))}
                />
                <FieldInput
                  label="Carte guide 2 — Titre"
                  value={draft.pages.home.guideCard2Title}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideCard2Title: v } }))}
                />
                <FieldTextarea
                  label="Carte guide 1 — Texte"
                  value={draft.pages.home.guideCard1Body}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideCard1Body: v } }))}
                />
                <FieldTextarea
                  label="Carte guide 2 — Texte"
                  value={draft.pages.home.guideCard2Body}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, guideCard2Body: v } }))}
                />
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-500">Section principale (Hero)</h4>
                <FieldInput
                  label="Sur-titre"
                  value={draft.pages.home.heroEyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, heroEyebrow: v } }))}
                />
                <FieldInput
                  label="Grand titre"
                  value={draft.pages.home.heroTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, heroTitle: v } }))}
                />
                <FieldTextarea
                  label="Description principale"
                  value={draft.pages.home.heroSubtitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, heroSubtitle: v } }))}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FieldInput
                    label="Bouton principal"
                    value={draft.pages.home.heroCtaPrimary}
                    onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, heroCtaPrimary: v } }))}
                  />
                  <FieldInput
                    label="Bouton secondaire"
                    value={draft.pages.home.heroCtaSecondary}
                    onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, heroCtaSecondary: v } }))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {([0, 1, 2] as const).map((i) => (
                    <FieldInput
                      key={i}
                      label={`Point fort ${i + 1}`}
                      value={draft.pages.home.heroChecks[i]}
                      onChange={(v) => {
                        const nextChecks: [string, string, string] = [...draft.pages.home.heroChecks];
                        nextChecks[i] = v;
                        updatePages((p) => ({ ...p, home: { ...p.home, heroChecks: nextChecks } }));
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldInput
                  label="Titre carte architecture"
                  value={draft.pages.home.archTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, archTitle: v } }))}
                />
                <FieldInput
                  label="Modules — Sur-titre"
                  value={draft.pages.home.modulesEyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, modulesEyebrow: v } }))}
                />
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Modules — Titre"
                    value={draft.pages.home.modulesTitle}
                    onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, modulesTitle: v } }))}
                  />
                </div>
                <FieldInput
                  label="Organisation — Sur-titre"
                  value={draft.pages.home.orgEyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, orgEyebrow: v } }))}
                />
                <FieldInput
                  label="Organisation — Titre"
                  value={draft.pages.home.orgTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, orgTitle: v } }))}
                />
                <FieldInput
                  label="Annuaire — Sur-titre"
                  value={draft.pages.home.dirEyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, dirEyebrow: v } }))}
                />
                <FieldInput
                  label="Annuaire — Titre"
                  value={draft.pages.home.dirTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, dirTitle: v } }))}
                />
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Annuaire — Sous-titre"
                    value={draft.pages.home.dirSubtitle}
                    onChange={(v) => updatePages((p) => ({ ...p, home: { ...p.home, dirSubtitle: v } }))}
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'fonctionnalites' && (
            <div className="space-y-5">
              <h3 className="font-display text-base font-bold">Page Fonctionnalités</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldInput
                  label="Sur-titre"
                  value={draft.pages.features.eyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, features: { ...p.features, eyebrow: v } }))}
                />
                <FieldInput
                  label="Titre"
                  value={draft.pages.features.title}
                  onChange={(v) => updatePages((p) => ({ ...p, features: { ...p.features, title: v } }))}
                />
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Sous-titre"
                    value={draft.pages.features.subtitle}
                    onChange={(v) => updatePages((p) => ({ ...p, features: { ...p.features, subtitle: v } }))}
                  />
                </div>
              </div>
              <div className="space-y-3">
                {([0, 1, 2, 3] as const).map((i) => (
                  <CardEditor
                    key={i}
                    heading={`Module ${i + 1}`}
                    card={draft.pages.features.cards[i]}
                    onChange={(nextCard) => {
                      const nextCards: [SiteCardText, SiteCardText, SiteCardText, SiteCardText] = [
                        ...draft.pages.features.cards,
                      ];
                      nextCards[i] = nextCard;
                      updatePages((p) => ({ ...p, features: { ...p.features, cards: nextCards } }));
                    }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <FieldInput
                  label="Bandeau bas — Titre"
                  value={draft.pages.features.ctaTitle}
                  onChange={(v) => updatePages((p) => ({ ...p, features: { ...p.features, ctaTitle: v } }))}
                />
                <FieldInput
                  label="Bandeau bas — Texte"
                  value={draft.pages.features.ctaBody}
                  onChange={(v) => updatePages((p) => ({ ...p, features: { ...p.features, ctaBody: v } }))}
                />
              </div>
            </div>
          )}

          {section === 'organisation' && (
            <div className="space-y-5">
              <h3 className="font-display text-base font-bold">Page Organisation</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldInput
                  label="Sur-titre"
                  value={draft.pages.organisation.eyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, organisation: { ...p.organisation, eyebrow: v } }))}
                />
                <FieldInput
                  label="Titre"
                  value={draft.pages.organisation.title}
                  onChange={(v) => updatePages((p) => ({ ...p, organisation: { ...p.organisation, title: v } }))}
                />
                <div className="sm:col-span-2">
                  <FieldInput
                    label="Sous-titre"
                    value={draft.pages.organisation.subtitle}
                    onChange={(v) => updatePages((p) => ({ ...p, organisation: { ...p.organisation, subtitle: v } }))}
                  />
                </div>
              </div>
              <FieldInput
                label="Titre des 3 espaces"
                value={draft.pages.organisation.spacesTitle}
                onChange={(v) => updatePages((p) => ({ ...p, organisation: { ...p.organisation, spacesTitle: v } }))}
              />
              <div className="space-y-3">
                {([0, 1, 2] as const).map((i) => (
                  <CardEditor
                    key={i}
                    heading={`Espace ${i + 1}`}
                    card={draft.pages.organisation.spaces[i]}
                    showFoot
                    onChange={(nextCard) => {
                      const nextSpaces: [SiteCardText, SiteCardText, SiteCardText] = [
                        ...draft.pages.organisation.spaces,
                      ];
                      nextSpaces[i] = nextCard;
                      updatePages((p) => ({ ...p, organisation: { ...p.organisation, spaces: nextSpaces } }));
                    }}
                  />
                ))}
              </div>
              <FieldInput
                label="Titre des étapes"
                value={draft.pages.organisation.stepsTitle}
                onChange={(v) => updatePages((p) => ({ ...p, organisation: { ...p.organisation, stepsTitle: v } }))}
              />
              <div className="space-y-3">
                {([0, 1, 2] as const).map((i) => (
                  <CardEditor
                    key={i}
                    heading={`Étape ${i + 1}`}
                    card={draft.pages.organisation.steps[i]}
                    showMeta
                    showFoot
                    onChange={(nextCard) => {
                      const nextSteps: [SiteCardText, SiteCardText, SiteCardText] = [
                        ...draft.pages.organisation.steps,
                      ];
                      nextSteps[i] = nextCard;
                      updatePages((p) => ({ ...p, organisation: { ...p.organisation, steps: nextSteps } }));
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {section === 'annuaire' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold">Page Annuaire</h3>
              <FieldInput
                label="Sur-titre"
                value={draft.pages.directory.eyebrow}
                onChange={(v) => updatePages((p) => ({ ...p, directory: { ...p.directory, eyebrow: v } }))}
              />
              <FieldInput
                label="Titre"
                value={draft.pages.directory.title}
                onChange={(v) => updatePages((p) => ({ ...p, directory: { ...p.directory, title: v } }))}
              />
              <FieldTextarea
                label="Sous-titre"
                value={draft.pages.directory.subtitle}
                onChange={(v) => updatePages((p) => ({ ...p, directory: { ...p.directory, subtitle: v } }))}
              />
              <FieldInput
                label="Message si l’annuaire est vide"
                value={draft.pages.directory.emptyText}
                onChange={(v) => updatePages((p) => ({ ...p, directory: { ...p.directory, emptyText: v } }))}
              />
            </div>
          )}

          {section === 'documentation' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold">Page Documentation</h3>
              <FieldInput
                label="Sur-titre"
                value={draft.pages.documentation.eyebrow}
                onChange={(v) => updatePages((p) => ({ ...p, documentation: { ...p.documentation, eyebrow: v } }))}
              />
              <FieldInput
                label="Titre"
                value={draft.pages.documentation.title}
                onChange={(v) => updatePages((p) => ({ ...p, documentation: { ...p.documentation, title: v } }))}
              />
              <FieldTextarea
                label="Sous-titre"
                value={draft.pages.documentation.subtitle}
                onChange={(v) => updatePages((p) => ({ ...p, documentation: { ...p.documentation, subtitle: v } }))}
              />
            </div>
          )}

          {section === 'telechargement' && (
            <div className="space-y-5">
              <h3 className="font-display text-base font-bold">Page Téléchargement</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FieldInput
                  label="Sur-titre"
                  value={draft.pages.download.eyebrow}
                  onChange={(v) => updatePages((p) => ({ ...p, download: { ...p.download, eyebrow: v } }))}
                />
                <FieldInput
                  label="Titre"
                  value={draft.pages.download.title}
                  onChange={(v) => updatePages((p) => ({ ...p, download: { ...p.download, title: v } }))}
                />
                <div className="sm:col-span-2">
                  <FieldTextarea
                    label="Sous-titre"
                    value={draft.pages.download.subtitle}
                    onChange={(v) => updatePages((p) => ({ ...p, download: { ...p.download, subtitle: v } }))}
                  />
                </div>
              </div>
              <div className="space-y-3">
                {([0, 1, 2, 3] as const).map((i) => (
                  <CardEditor
                    key={i}
                    heading={`Plateforme ${i + 1}`}
                    card={draft.pages.download.platforms[i]}
                    showMeta
                    showSub
                    showFoot
                    onChange={(nextCard) => {
                      const nextPlatforms: [SiteCardText, SiteCardText, SiteCardText, SiteCardText] = [
                        ...draft.pages.download.platforms,
                      ];
                      nextPlatforms[i] = nextCard;
                      updatePages((p) => ({ ...p, download: { ...p.download, platforms: nextPlatforms } }));
                    }}
                  />
                ))}
              </div>
              <FieldTextarea
                label="Message d’information en bas de page"
                value={draft.pages.download.footerNotice}
                onChange={(v) => updatePages((p) => ({ ...p, download: { ...p.download, footerNotice: v } }))}
              />
            </div>
          )}

          {section === 'support' && (
            <div className="space-y-4">
              <h3 className="font-display text-base font-bold">Page Support &amp; Messagerie</h3>
              <FieldInput
                label="Sur-titre"
                value={draft.pages.support.eyebrow}
                onChange={(v) => updatePages((p) => ({ ...p, support: { ...p.support, eyebrow: v } }))}
              />
              <FieldInput
                label="Titre"
                value={draft.pages.support.title}
                onChange={(v) => updatePages((p) => ({ ...p, support: { ...p.support, title: v } }))}
              />
              <FieldTextarea
                label="Sous-titre"
                value={draft.pages.support.subtitle}
                onChange={(v) => updatePages((p) => ({ ...p, support: { ...p.support, subtitle: v } }))}
              />
              <FieldInput
                label="E-mail affiché sur la page Support"
                value={draft.pages.support.email}
                onChange={(v) => updatePages((p) => ({ ...p, support: { ...p.support, email: v } }))}
                type="email"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
