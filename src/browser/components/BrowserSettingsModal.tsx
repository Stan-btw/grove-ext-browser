import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  Shield,
  Sliders,
  Trash2,
  X,
  ExternalLink,
  Check,
  Search,
  Layout,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@grove/ui';
import { Input } from '@grove/ui';
import { Label } from '../../ui/label';
import { Switch } from '@grove/ui';
import type { GroveSettings } from '../../types';
import {
  SEARCH_ENGINES,
  type SearchEngineId,
} from '../browserUtils';

interface BrowserSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSettingsSaved?: () => void;
}

type ModalTab = 'general' | 'privacy' | 'interface';

export function BrowserSettingsModal({
  isOpen,
  onClose,
  onSettingsSaved,
}: BrowserSettingsModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>('general');
  const [settings, setSettings] = useState<GroveSettings | null>(null);
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [bookmarksCount, setBookmarksCount] = useState<number | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);
  const [customSearchUrl, setCustomSearchUrl] = useState('');
  const [homepageUrl, setHomepageUrl] = useState('');

  // Load settings & counts
  const loadData = useCallback(async () => {
    try {
      const s = await window.grove.settings.get();
      setSettings(s);
      setCustomSearchUrl(s.browserCustomSearchUrl || '');
      setHomepageUrl(s.browserHomepage || 'https://www.google.com');

      const history = await window.grove.browser?.getHistory?.(500);
      setHistoryCount(history ? history.length : 0);

      const bookmarks = await window.grove.browser?.getBookmarks?.();
      setBookmarksCount(bookmarks ? bookmarks.length : 0);
    } catch (err) {
      console.error('[BrowserSettings] failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  // Handle ESC to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const updateSetting = async (key: keyof GroveSettings, value: unknown) => {
    try {
      await window.grove.settings.set(key as string, value);
      setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
      onSettingsSaved?.();
    } catch (err) {
      console.error(`[BrowserSettings] failed to save ${String(key)}:`, err);
    }
  };

  const handleSearchEngineChange = async (engineId: SearchEngineId) => {
    await updateSetting('browserSearchEngine', engineId);
  };

  const handleCommitCustomSearch = async () => {
    await updateSetting('browserCustomSearchUrl', customSearchUrl.trim());
  };

  const handleCommitHomepage = async () => {
    const trimmed = homepageUrl.trim() || 'https://www.google.com';
    await updateSetting('browserHomepage', trimmed);
    setHomepageUrl(trimmed);
  };

  const handleToggleBlockAds = async (enabled: boolean) => {
    await updateSetting('browserBlockAds', enabled);
    try {
      await window.grove.browser?.toggleAdblock?.(enabled);
    } catch (err) {
      console.error('[BrowserSettings] failed to update adblock state:', err);
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Voulez-vous vraiment effacer tout votre historique de navigation ?')) {
      return;
    }
    setIsClearing(true);
    try {
      await window.grove.browser?.clearHistory?.();
      setHistoryCount(0);
      setHistoryCleared(true);
      setTimeout(() => setHistoryCleared(false), 2500);
    } catch (err) {
      console.error('[BrowserSettings] failed to clear history:', err);
    } finally {
      setIsClearing(false);
    }
  };

  if (!isOpen) return null;

  const currentEngine: SearchEngineId =
    (settings?.browserSearchEngine as SearchEngineId) || 'google';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="browser-settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in-0 duration-200"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl text-foreground"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex h-13 items-center justify-between border-b border-border/80 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
              <Globe size={16} />
            </div>
            <div>
              <h2 id="browser-settings-title" className="text-sm font-semibold leading-tight">
                Paramètres du navigateur
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Configuration de Grove Browser
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            aria-label="Fermer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-border/60 bg-muted/25 px-5">
          <button
            type="button"
            onClick={() => setActiveTab('general')}
            className={`flex items-center gap-1.5 border-b-2 py-2.5 px-3 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'general'
                ? 'border-primary text-primary-text font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Search size={13} />
            Général
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('privacy')}
            className={`flex items-center gap-1.5 border-b-2 py-2.5 px-3 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'privacy'
                ? 'border-primary text-primary-text font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Shield size={13} />
            Vie privée & Blocage
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('interface')}
            className={`flex items-center gap-1.5 border-b-2 py-2.5 px-3 text-xs font-medium transition-colors cursor-pointer ${
              activeTab === 'interface'
                ? 'border-primary text-primary-text font-semibold'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layout size={13} />
            Affichage & IA
          </button>
        </div>

        {/* Modal Body */}
        <div className="max-h-[60vh] overflow-y-auto p-5 space-y-5">
          {activeTab === 'general' && (
            <div className="space-y-4">
              {/* Search Engine Selection */}
              <div>
                <Label className="text-xs font-semibold text-foreground">
                  Moteur de recherche par défaut
                </Label>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Utilisé lorsque vous tapez des mots-clés dans la barre d'adresse.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => {
                    const engine = SEARCH_ENGINES[engineId];
                    const isSelected = currentEngine === engineId;
                    return (
                      <button
                        key={engineId}
                        type="button"
                        onClick={() => handleSearchEngineChange(engineId)}
                        className={`flex items-center justify-between rounded-lg border p-2.5 text-xs text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-primary bg-primary/10 text-primary-text font-medium shadow-xs'
                            : 'border-border/70 bg-card hover:bg-muted/60 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        <span className="truncate">{engine.name}</span>
                        {isSelected && <Check size={14} className="shrink-0 text-primary-text ml-1" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Search Engine URL if selected */}
              {currentEngine === 'custom' && (
                <div className="rounded-lg border border-border/80 bg-muted/20 p-3 space-y-1.5">
                  <Label className="text-[11px] font-semibold text-foreground">
                    Modèle d'URL de recherche personnalisé
                  </Label>
                  <p className="text-[10px] text-muted-foreground">
                    Utilisez <code className="rounded bg-muted px-1 py-0.5 font-mono text-primary-text">%s</code> pour la requête.
                  </p>
                  <div className="flex gap-2">
                    <Input
                      type="url"
                      value={customSearchUrl}
                      onChange={(e) => setCustomSearchUrl(e.target.value)}
                      placeholder="https://example.com/search?q=%s"
                      className="h-8 text-xs font-mono"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleCommitCustomSearch}
                      className="h-8 shrink-0 text-xs"
                    >
                      Sauvegarder
                    </Button>
                  </div>
                </div>
              )}

              {/* Homepage / New Tab URL */}
              <div className="pt-2 border-t border-border/50">
                <Label className="text-xs font-semibold text-foreground">
                  Page d'accueil & nouvel onglet
                </Label>
                <p className="text-[11px] text-muted-foreground mb-2">
                  Page ouverte par défaut lors de l'ouverture d'un nouvel onglet (⌘T).
                </p>
                <div className="flex gap-2">
                  <Input
                    type="url"
                    value={homepageUrl}
                    onChange={(e) => setHomepageUrl(e.target.value)}
                    placeholder="https://www.google.com"
                    className="h-8 text-xs font-mono"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleCommitHomepage}
                    className="h-8 shrink-0 text-xs"
                  >
                    Sauvegarder
                  </Button>
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setHomepageUrl('https://www.google.com');
                      updateSetting('browserHomepage', 'https://www.google.com');
                    }}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline cursor-pointer"
                  >
                    Google
                  </button>
                  <span className="text-muted-foreground/40">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHomepageUrl('https://duckduckgo.com');
                      updateSetting('browserHomepage', 'https://duckduckgo.com');
                    }}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline cursor-pointer"
                  >
                    DuckDuckGo
                  </button>
                  <span className="text-muted-foreground/40">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      setHomepageUrl('about:blank');
                      updateSetting('browserHomepage', 'about:blank');
                    }}
                    className="text-[11px] text-muted-foreground hover:text-foreground underline cursor-pointer"
                  >
                    Page vierge (about:blank)
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div className="space-y-4">
              {/* Ad & Tracker Blocking */}
              <div className="flex items-center justify-between rounded-lg border border-border/80 bg-muted/20 p-3.5">
                <div className="space-y-0.5 pr-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Shield size={14} className="text-emerald-500" />
                    Bloqueur de publicités et traceurs
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Bloque les scripts d'analyse et régies publicitaires via le moteur natif WebKit.
                  </p>
                </div>
                <Switch
                  checked={settings?.browserBlockAds ?? true}
                  onCheckedChange={handleToggleBlockAds}
                />
              </div>

              {/* Data & History Stats */}
              <div className="rounded-lg border border-border/80 bg-muted/10 p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Historique enregistré :</span>
                  <span className="font-mono font-medium text-foreground">
                    {historyCount === null ? '...' : `${historyCount} visites`}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Favoris enregistrés :</span>
                  <span className="font-mono font-medium text-foreground">
                    {bookmarksCount === null ? '...' : `${bookmarksCount} favoris`}
                  </span>
                </div>

                <div className="pt-2 border-t border-border/50 flex items-center justify-between">
                  <div className="text-[11px] text-muted-foreground">
                    Supprimer l'historique de navigation local.
                  </div>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={isClearing || historyCount === 0}
                    onClick={handleClearHistory}
                    className="h-8 text-xs gap-1.5"
                  >
                    {historyCleared ? (
                      <>
                        <Check size={13} />
                        Effacé !
                      </>
                    ) : (
                      <>
                        <Trash2 size={13} />
                        Vider l'historique
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'interface' && (
            <div className="space-y-3">
              {/* Force Dark Mode Default */}
              <div className="flex items-center justify-between rounded-lg border border-border/70 p-3">
                <div className="space-y-0.5 pr-4">
                  <div className="text-xs font-semibold text-foreground">
                    Mode sombre forcé par défaut
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Applique automatiquement une inversion sombre intelligente aux sites web visités.
                  </p>
                </div>
                <Switch
                  checked={settings?.browserDefaultForceDark ?? false}
                  onCheckedChange={(val) => updateSetting('browserDefaultForceDark', val)}
                />
              </div>

              {/* Sidebar Open Default */}
              <div className="flex items-center justify-between rounded-lg border border-border/70 p-3">
                <div className="space-y-0.5 pr-4">
                  <div className="text-xs font-semibold text-foreground">
                    Barre d'onglets ouverte au démarrage
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Affiche automatiquement la barre latérale des onglets et favoris à l'ouverture.
                  </p>
                </div>
                <Switch
                  checked={settings?.browserSidebarOpen ?? true}
                  onCheckedChange={(val) => updateSetting('browserSidebarOpen', val)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex h-12 items-center justify-between border-t border-border/80 bg-muted/20 px-5 py-2">
          <div className="text-[10px] text-muted-foreground">
            Les réglages sont sauvegardés automatiquement.
          </div>
          <Button size="sm" onClick={onClose} className="h-8 text-xs font-medium">
            Terminé
          </Button>
        </div>
      </div>
    </div>
  );
}
