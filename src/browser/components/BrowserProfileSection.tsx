import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Check,
  Clock,
  Download,
  Globe,
  HardDriveDownload,
  RefreshCw,
  Star,
  Upload,
  User,
} from 'lucide-react';
import { Button } from '@grove/ui';
import { Input } from '@grove/ui';
import { Label } from '../../ui/label';
import { Switch } from '@grove/ui';
import type { GroveSettings } from '../../types';
import type { DetectedBrowser } from '../../ui/browserBridge';
import { ESSENTIALS_STORAGE_KEY } from '../tabSections';

interface BrowserProfileSectionProps {
  settings: GroveSettings;
  bookmarksCount: number | null;
  historyCount: number | null;
  onUpdateSetting: (key: keyof GroveSettings, value: unknown) => Promise<void>;
  onRefreshCounts: () => Promise<void>;
}

function readStoredEssentials(): unknown[] {
  try {
    const raw = localStorage.getItem(ESSENTIALS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mergeStoredEssentials(incoming: unknown[]): number {
  if (!Array.isArray(incoming) || incoming.length === 0) return 0;
  const current = readStoredEssentials();
  const seenUrls = new Set(
    current
      .map((item) => (item && typeof item === 'object' ? (item as { url?: string }).url : null))
      .filter((u): u is string => typeof u === 'string' && u.length > 0)
  );
  let added = 0;
  const merged = [...current];
  for (const item of incoming) {
    if (!item || typeof item !== 'object') continue;
    const url = (item as { url?: unknown }).url;
    if (typeof url !== 'string' || !url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    merged.push(item);
    added += 1;
  }
  if (added > 0) {
    try {
      localStorage.setItem(ESSENTIALS_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      /* ignore quota errors */
    }
  }
  return added;
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BrowserProfileSection({
  settings,
  bookmarksCount,
  historyCount,
  onUpdateSetting,
  onRefreshCounts,
}: BrowserProfileSectionProps) {
  const [userName, setUserName] = useState(settings.userName || '');
  const [userRole, setUserRole] = useState(settings.userRole || '');
  const [savedIdentity, setSavedIdentity] = useState(false);

  const [includeBookmarks, setIncludeBookmarks] = useState(true);
  const [includeHistory, setIncludeHistory] = useState(true);
  const [includeSettings, setIncludeSettings] = useState(true);

  const [browsers, setBrowsers] = useState<DetectedBrowser[]>([]);
  const [loadingBrowsers, setLoadingBrowsers] = useState(true);
  const [directBookmarks, setDirectBookmarks] = useState(true);
  const [directHistory, setDirectHistory] = useState(true);

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const essentialsCount = readStoredEssentials().length;

  useEffect(() => {
    setUserName(settings.userName || '');
    setUserRole(settings.userRole || '');
  }, [settings.userName, settings.userRole]);

  const loadDetectedBrowsers = useCallback(async () => {
    setLoadingBrowsers(true);
    try {
      const list = await window.grove.browser?.detectInstalledBrowsers?.();
      setBrowsers(Array.isArray(list) ? list : []);
    } catch {
      setBrowsers([]);
    } finally {
      setLoadingBrowsers(false);
    }
  }, []);

  useEffect(() => {
    void loadDetectedBrowsers();
  }, [loadDetectedBrowsers]);

  const handleSaveIdentity = async () => {
    setBusyAction('identity');
    try {
      await onUpdateSetting('userName', userName.trim());
      await onUpdateSetting('userRole', userRole.trim());
      setSavedIdentity(true);
      setTimeout(() => setSavedIdentity(false), 2000);
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = async () => {
    setBusyAction('export');
    setStatusMessage(null);
    try {
      const payload = await window.grove.browser?.exportProfileJson?.({
        includeBookmarks,
        includeHistory,
        includeSettings,
        essentials: readStoredEssentials(),
      });
      if (!payload) throw new Error('Export indisponible');

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const date = new Date().toISOString().slice(0, 10);
      const link = document.createElement('a');
      link.href = url;
      link.download = `grove-browser-profile-${date}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setStatusMessage({
        kind: 'success',
        text: `Profil exporté (${payload.bookmarks.length} favoris, ${payload.history.length} entrées d'historique).`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : "Erreur lors de l'export du profil.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportJsonFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBusyAction('import-json');
    setStatusMessage(null);
    try {
      const raw = await file.text();
      const report = await window.grove.browser?.importProfileJson?.(raw, {
        mergeBookmarks: includeBookmarks,
        mergeHistory: includeHistory,
        applySettings: includeSettings,
      });
      if (!report) throw new Error('Import indisponible');

      const addedEssentials = mergeStoredEssentials(report.essentials);
      await onRefreshCounts();

      const parts = [
        `${report.bookmarks_added} favori${report.bookmarks_added > 1 ? 's' : ''}`,
        `${report.history_added} entrée${report.history_added > 1 ? 's' : ''} d'historique`,
      ];
      if (report.settings_applied > 0) {
        parts.push(`${report.settings_applied} réglage${report.settings_applied > 1 ? 's' : ''}`);
      }
      if (addedEssentials > 0) {
        parts.push(`${addedEssentials} essentiel${addedEssentials > 1 ? 's' : ''}`);
      }
      setStatusMessage({
        kind: 'success',
        text: `Import JSON terminé : ${parts.join(', ')}.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text: err instanceof Error ? err.message : "Impossible d'importer ce fichier JSON.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleDirectImport = async (browser: DetectedBrowser) => {
    setBusyAction(`direct-${browser.id}`);
    setStatusMessage(null);
    try {
      const report = await window.grove.browser?.importFromBrowser?.(browser.id, {
        importBookmarks: directBookmarks && browser.has_bookmarks,
        importHistory: directHistory && browser.has_history,
      });
      if (!report) throw new Error('Import direct indisponible');

      await onRefreshCounts();
      setStatusMessage({
        kind: 'success',
        text: `Import depuis ${browser.name} terminé : +${report.bookmarks_added} favoris, +${report.history_added} entrées d'historique.`,
      });
    } catch (err) {
      setStatusMessage({
        kind: 'error',
        text:
          typeof err === 'string'
            ? err
            : err instanceof Error
              ? err.message
              : `Impossible d'importer depuis ${browser.name}.`,
      });
    } finally {
      setBusyAction(null);
    }
  };

  const initials = initialsFromName(userName);

  return (
    <div className="space-y-6 animate-in fade-in-0 duration-150">
      <div>
        <h2 className="text-base font-semibold text-foreground">Profil & Données</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Votre profil Grove unique : sauvegardez vos données en JSON ou importez-les directement
          depuis un autre navigateur installé sur ce Mac.
        </p>
      </div>

      {/* Grove User Profile Card */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/60 text-sm font-semibold text-foreground">
            {initials || <User size={20} className="text-muted-foreground" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-foreground truncate">
              {userName.trim() || 'Utilisateur Grove'}
            </p>
            <p className="text-[11px] text-muted-foreground truncate">
              {userRole.trim() || 'Profil local synchronisé avec vos réglages Grove'}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1">
              <Bookmark size={11} />
              {bookmarksCount ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1">
              <Clock size={11} />
              {historyCount ?? '—'}
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-1">
              <Star size={11} />
              {essentialsCount}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border/60">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Nom du profil</Label>
            <Input
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Votre prénom ou pseudo"
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Rôle / libellé</Label>
            <div className="flex gap-2">
              <Input
                value={userRole}
                onChange={(e) => setUserRole(e.target.value)}
                placeholder="ex. Designer, Développeur…"
                className="h-8 text-xs flex-1"
              />
              <Button
                size="sm"
                variant="secondary"
                className="h-8 text-xs px-3 shrink-0"
                disabled={busyAction !== null}
                onClick={() => void handleSaveIdentity()}
              >
                {savedIdentity ? (
                  <>
                    <Check size={12} className="mr-1" /> Enregistré
                  </>
                ) : (
                  'Enregistrer'
                )}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Status banner */}
      {statusMessage && (
        <div
          className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs ${
            statusMessage.kind === 'error'
              ? 'border-destructive/40 bg-destructive/10 text-destructive'
              : 'border-border bg-muted/50 text-foreground'
          }`}
        >
          {statusMessage.kind === 'error' ? (
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
          ) : (
            <Check size={14} className="mt-0.5 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* JSON Export & Import Card */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
        <div>
          <Label className="text-xs font-semibold text-foreground">
            Sauvegarde & transfert (JSON)
          </Label>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Exportez vos données navigateur dans un fichier JSON portable ou fusionnez une
            sauvegarde existante.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-3 py-2 text-xs cursor-pointer">
            <span>Favoris</span>
            <Switch checked={includeBookmarks} onCheckedChange={setIncludeBookmarks} />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-3 py-2 text-xs cursor-pointer">
            <span>Historique</span>
            <Switch checked={includeHistory} onCheckedChange={setIncludeHistory} />
          </label>
          <label className="flex items-center justify-between rounded-lg border border-border bg-background/50 px-3 py-2 text-xs cursor-pointer">
            <span>Préférences</span>
            <Switch checked={includeSettings} onCheckedChange={setIncludeSettings} />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <Button
            size="sm"
            variant="default"
            className="h-8 text-xs gap-1.5"
            disabled={busyAction !== null || (!includeBookmarks && !includeHistory && !includeSettings)}
            onClick={() => void handleExportJson()}
          >
            <Download size={13} />
            {busyAction === 'export' ? 'Export…' : 'Exporter en JSON'}
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5"
            disabled={busyAction !== null}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={13} />
            {busyAction === 'import-json' ? 'Import…' : 'Importer un JSON'}
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => void handleImportJsonFile(e)}
          />
        </div>
      </div>

      {/* Direct Mac Browser Import Card */}
      <div className="rounded-xl border border-border bg-card p-5 space-y-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="text-xs font-semibold text-foreground">
              Importer depuis un navigateur du Mac
            </Label>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Importe directement vos favoris et votre historique sans exporter de fichier.
            </p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs text-muted-foreground"
            disabled={loadingBrowsers}
            onClick={() => void loadDetectedBrowsers()}
          >
            <RefreshCw size={12} className={loadingBrowsers ? 'animate-spin' : ''} />
          </Button>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={directBookmarks} onCheckedChange={setDirectBookmarks} />
            <span>Favoris</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <Switch checked={directHistory} onCheckedChange={setDirectHistory} />
            <span>Historique</span>
          </label>
        </div>

        {loadingBrowsers ? (
          <p className="text-xs text-muted-foreground py-2">
            Détection des navigateurs installés…
          </p>
        ) : browsers.length === 0 ? (
          <p className="text-xs text-muted-foreground py-2">
            Aucun autre navigateur détecté sur ce Mac.
          </p>
        ) : (
          <div className="divide-y divide-border/60 rounded-lg border border-border overflow-hidden">
            {browsers.map((browser) => {
              const isBusy = busyAction === `direct-${browser.id}`;
              const nothingSelected =
                (!directBookmarks || !browser.has_bookmarks) &&
                (!directHistory || !browser.has_history);

              return (
                <div
                  key={browser.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-background/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground">
                      <Globe size={13} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-foreground truncate">{browser.name}</p>
                      <p className="text-[10.5px] text-muted-foreground">
                        {browser.needs_full_disk_access
                          ? 'Accès complet au disque requis (Réglages Système)'
                          : [
                              browser.has_bookmarks ? 'Favoris' : null,
                              browser.has_history ? 'Historique' : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Aucune donnée détectée'}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-7 text-xs gap-1.5 shrink-0"
                    disabled={
                      busyAction !== null ||
                      browser.needs_full_disk_access ||
                      nothingSelected
                    }
                    onClick={() => void handleDirectImport(browser)}
                  >
                    <HardDriveDownload size={12} />
                    {isBusy ? 'Import…' : 'Importer'}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
