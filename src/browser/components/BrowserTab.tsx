import React, { useState, useEffect, useCallback } from 'react';
import {
  Globe,
  Shield,
  Search,
  Check,
  Trash2,
  ExternalLink,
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

interface BrowserTabProps {
  onSettingsChange?: (s: GroveSettings) => void;
}

export function BrowserTab({ onSettingsChange }: BrowserTabProps) {
  const [settings, setSettings] = useState<GroveSettings | null>(null);
  const [customSearchUrl, setCustomSearchUrl] = useState('');
  const [homepageUrl, setHomepageUrl] = useState('');
  const [historyCount, setHistoryCount] = useState<number | null>(null);
  const [bookmarksCount, setBookmarksCount] = useState<number | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [historyCleared, setHistoryCleared] = useState(false);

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
      console.error('[BrowserTab] failed to load data:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const update = useCallback(
    async (key: keyof GroveSettings, value: unknown) => {
      await window.grove.settings.set(key as string, value);
      const next = await window.grove.settings.get();
      setSettings(next);
      onSettingsChange?.(next);
    },
    [onSettingsChange]
  );

  const handleToggleBlockAds = async (enabled: boolean) => {
    await update('browserBlockAds', enabled);
    try {
      await window.grove.browser?.toggleAdblock?.(enabled);
    } catch (err) {
      console.error('[BrowserTab] failed to update adblock state:', err);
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
      console.error('[BrowserTab] failed to clear history:', err);
    } finally {
      setIsClearing(false);
    }
  };

  if (!settings) {
    return <div className="py-4 text-xs text-muted-foreground">Chargement…</div>;
  }

  const currentEngine: SearchEngineId =
    (settings.browserSearchEngine as SearchEngineId) || 'google';

  return (
    <div className="space-y-6">
      {/* ── Section: Search & Navigation ── */}
      <div>
        <div className="mb-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Navigation & Recherche
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
          <div>
            <div className="text-sm font-semibold text-foreground">
              Moteur de recherche par défaut
            </div>
            <div className="text-xs text-muted-foreground/70 leading-relaxed mt-0.5 mb-2.5">
              Utilisé pour convertir les requêtes de recherche saisies dans la barre d'adresse.
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((engineId) => {
                const engine = SEARCH_ENGINES[engineId];
                const isSelected = currentEngine === engineId;
                return (
                  <button
                    key={engineId}
                    type="button"
                    onClick={() => update('browserSearchEngine', engineId)}
                    className={`flex items-center justify-between rounded-lg border p-2.5 text-xs text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary-text font-medium shadow-xs'
                        : 'border-border/70 bg-card hover:bg-muted/60 text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span className="truncate">{engine.name}</span>
                    {isSelected && <Check size={13} className="shrink-0 text-primary-text ml-1" />}
                  </button>
                );
              })}
            </div>
          </div>

          {currentEngine === 'custom' && (
            <div className="rounded-lg border border-border/80 bg-background/50 p-3 space-y-1.5">
              <Label className="text-xs font-semibold text-foreground">
                Modèle d'URL personnalisée
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Insérez <code className="rounded bg-muted px-1 py-0.5 font-mono text-primary-text">%s</code> à l'endroit de la requête.
              </p>
              <div className="flex gap-2">
                <Input
                  type="url"
                  value={customSearchUrl}
                  onChange={(e) => setCustomSearchUrl(e.target.value)}
                  onBlur={() => update('browserCustomSearchUrl', customSearchUrl.trim())}
                  placeholder="https://example.com/search?q=%s"
                  className="h-8 text-xs font-mono"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => update('browserCustomSearchUrl', customSearchUrl.trim())}
                  className="h-8 shrink-0 text-xs"
                >
                  Enregistrer
                </Button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-border/60">
            <div className="text-sm font-semibold text-foreground">
              Page d'accueil & nouvel onglet
            </div>
            <div className="text-xs text-muted-foreground/70 leading-relaxed mt-0.5 mb-2">
              Page ouverte par défaut lors de la création d'un nouvel onglet (⌘T).
            </div>
            <div className="flex gap-2">
              <Input
                type="url"
                value={homepageUrl}
                onChange={(e) => setHomepageUrl(e.target.value)}
                onBlur={() => {
                  const trimmed = homepageUrl.trim() || 'https://www.google.com';
                  update('browserHomepage', trimmed);
                  setHomepageUrl(trimmed);
                }}
                placeholder="https://www.google.com"
                className="h-8 text-xs font-mono"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  const trimmed = homepageUrl.trim() || 'https://www.google.com';
                  update('browserHomepage', trimmed);
                  setHomepageUrl(trimmed);
                }}
                className="h-8 shrink-0 text-xs"
              >
                Enregistrer
              </Button>
            </div>
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  setHomepageUrl('https://www.google.com');
                  update('browserHomepage', 'https://www.google.com');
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
                  update('browserHomepage', 'https://duckduckgo.com');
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
                  update('browserHomepage', 'about:blank');
                }}
                className="text-[11px] text-muted-foreground hover:text-foreground underline cursor-pointer"
              >
                Page vierge (about:blank)
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Section: Privacy & Blocking ── */}
      <div>
        <div className="mb-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Vie privée & Sécurité
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5 pr-4">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <Shield size={15} className="text-emerald-500" />
                Bloqueur de publicités et traceurs
              </div>
              <div className="text-xs text-muted-foreground/70 leading-relaxed">
                Applique les règles de filtrage de contenus WebKit pour bloquer publicités et pixels d'analyse.
              </div>
            </div>
            <Switch
              checked={settings.browserBlockAds ?? true}
              onCheckedChange={handleToggleBlockAds}
            />
          </div>

          <div className="pt-3 border-t border-border/60 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-foreground">
                Historique de navigation local
              </div>
              <div className="text-[11px] text-muted-foreground mt-0.5">
                {historyCount === null ? 'Chargement…' : `${historyCount} visites enregistrées dans SQLite`}
              </div>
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

      {/* ── Section: Appearance & IA ── */}
      <div>
        <div className="mb-2 text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/60">
          Affichage & IA
        </div>
        <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5 pr-4">
              <div className="text-sm font-semibold text-foreground">
                Mode sombre forcé par défaut
              </div>
              <div className="text-xs text-muted-foreground/70 leading-relaxed">
                Inverse intelligemment les couleurs des pages web sans thème sombre natif.
              </div>
            </div>
            <Switch
              checked={settings.browserDefaultForceDark ?? false}
              onCheckedChange={(val) => update('browserDefaultForceDark', val)}
            />
          </div>

          <div className="pt-2 border-t border-border/50 flex items-center justify-between">
            <div className="space-y-0.5 pr-4">
              <div className="text-sm font-semibold text-foreground">
                Barre d'onglets ouverte au démarrage
              </div>
              <div className="text-xs text-muted-foreground/70 leading-relaxed">
                Conserve le volet latéral des onglets et favoris affiché à l'ouverture du navigateur.
              </div>
            </div>
            <Switch
              checked={settings.browserSidebarOpen ?? true}
              onCheckedChange={(val) => update('browserSidebarOpen', val)}
            />
          </div>
        </div>
      </div>

      {/* Quick Launch Browser Action */}
      <div className="flex justify-end pt-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.grove.browser?.openWindow?.()}
          className="text-xs gap-1.5"
        >
          <ExternalLink size={13} />
          Ouvrir le navigateur Grove
        </Button>
      </div>
    </div>
  );
}
