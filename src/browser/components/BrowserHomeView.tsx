import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listen } from '@tauri-apps/api/event';
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clock,
  Download,
  FolderOpen,
  History,
  Loader2,
  Search,
  Settings,
} from 'lucide-react';
import { BentoCard } from '@grove/ui';
import {
  DOWNLOADS_CHANGED_EVENT,
  type BrowserDownload,
} from '../../ui/browserBridge';
import {
  extractDomain,
  formatHistoryClock,
  type HistoryEntryLike,
} from '../browserUtils';
import { FaviconIcon } from './FaviconIcon';
import type { BrowserBookmark } from './TabBar';

export interface BrowserHomeViewProps {
  userName?: string;
  bookmarks: BrowserBookmark[];
  onNavigate: (url: string) => void;
  onOpenInNewTab: (url: string) => void;
  onOpenHistory: () => void;
  onOpenPreferences: () => void;
  /** Moves focus to the real omnibar; the hero search is only a shortcut. */
  onFocusOmnibar: () => void;
}

import { useI18n } from '@grove/ui';

type TranslateFn = (key: string, params?: Record<string, unknown>) => string;
type FormatDateFn = (
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions
) => string;

function greeting(now: Date, t: TranslateFn): string {
  const hour = now.getHours();
  if (hour < 6) return t('browser.home.greetingNight');
  if (hour < 12) return t('browser.home.greetingMorning');
  if (hour < 18) return t('browser.home.greetingAfternoon');
  return t('browser.home.greetingEvening');
}

function downloadDate(seconds: number, formatDate: FormatDateFn): string {
  try {
    return formatDate(seconds * 1000, {
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return '';
  }
}

function DownloadStatusIcon({ status }: { status: string }) {
  if (status === 'downloading') {
    return <Loader2 size={12} className="animate-spin text-muted-foreground" />;
  }
  if (status === 'failed') {
    return <AlertCircle size={12} className="text-destructive" />;
  }
  return <CheckCircle2 size={12} className="text-muted-foreground/70" />;
}

export function BrowserHomeView({
  userName,
  bookmarks,
  onNavigate,
  onOpenInNewTab,
  onOpenHistory,
  onOpenPreferences,
  onFocusOmnibar,
}: BrowserHomeViewProps) {
  const { t, formatDate: formatLocalizedDate } = useI18n() as unknown as {
    t: (key: string, params?: Record<string, unknown>) => string;
    formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
  };
  const [history, setHistory] = useState<HistoryEntryLike[]>([]);
  const [downloads, setDownloads] = useState<BrowserDownload[]>([]);
  const mountedRef = useRef(true);

  const load = useCallback(() => {
    const historyRequest = window.grove.browser?.getHistory?.(8) ?? Promise.resolve([]);
    const downloadsRequest = window.grove.browser?.getDownloads?.(5) ?? Promise.resolve([]);
    Promise.all([historyRequest, downloadsRequest])
      .then(([historyRows, downloadRows]) => {
        if (!mountedRef.current) return;
        setHistory(historyRows ?? []);
        setDownloads(downloadRows ?? []);
      })
      .catch(() => {
        /* the home hub is useful even when one of the stores is unavailable */
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    load();

    const onFocus = () => load();
    window.addEventListener('focus', onFocus);

    let unlisten: (() => void) | undefined;
    let disposed = false;
    listen(DOWNLOADS_CHANGED_EVENT, () => load())
      .then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      })
      .catch(() => {});

    return () => {
      mountedRef.current = false;
      disposed = true;
      window.removeEventListener('focus', onFocus);
      unlisten?.();
    };
  }, [load]);

  const now = useMemo(() => new Date(), []);
  const name = userName?.trim();
  const recentBookmarks = bookmarks.slice(0, 5);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-background text-foreground font-sans select-none">
      <div className="mx-auto w-full max-w-5xl px-6 py-10 sm:px-10">
        <header className="mb-7">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            {formatLocalizedDate(now, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
            {greeting(now, t)}
            {name ? `, ${name}` : ''}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {t('browser.home.subtitle')}
          </p>
        </header>

        <button
          type="button"
          onClick={onFocusOmnibar}
          className="group flex w-full items-center gap-3 rounded-2xl border border-border/70 bg-card px-4 py-3 text-left shadow-2xs transition-colors hover:border-border hover:bg-card/90 cursor-text"
          aria-label="Rechercher ou saisir une adresse"
        >
          <Search size={16} className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            Rechercher ou saisir une adresse…
          </span>
          <kbd className="shrink-0 rounded-md border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
            ⌘L
          </kbd>
        </button>

        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <History size={12} />
            Historique
          </button>
          <button
            type="button"
            onClick={onOpenPreferences}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Settings size={12} />
            Préférences
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <BentoCard
            className="lg:col-span-2"
            title="Continuer"
            subtitle="Pages visitées récemment"
            icon={Clock}
            action={
              <button
                type="button"
                onClick={onOpenHistory}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
              >
                Tout voir
                <ArrowRight size={11} />
              </button>
            }
          >
            {history.length === 0 ? (
              <p className="py-6 text-center text-[11px] text-muted-foreground">
                Aucune page visitée pour le moment.
              </p>
            ) : (
              <ul className="space-y-0.5">
                {history.map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate(entry.url)}
                      onAuxClick={(e) => {
                        if (e.button === 1) onOpenInNewTab(entry.url);
                      }}
                      title={entry.url}
                      className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60"
                    >
                      <FaviconIcon url={entry.url} title={entry.title || entry.url} />
                      <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                        {entry.title || extractDomain(entry.url)}
                      </span>
                      <span className="hidden max-w-[38%] shrink-0 truncate font-mono text-[10px] text-muted-foreground sm:inline">
                        {extractDomain(entry.url)}
                      </span>
                      <time
                        className="shrink-0 font-mono text-[10px] text-muted-foreground/70"
                        dateTime={new Date(entry.visited_at * 1000).toISOString()}
                      >
                        {formatHistoryClock(entry.visited_at)}
                      </time>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </BentoCard>

          <div className="flex flex-col gap-4">
            <BentoCard
              title="Téléchargements"
              subtitle="Fichiers récents"
              icon={Download}
              badge={
                downloads.length > 0 ? (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                    {downloads.length}
                  </span>
                ) : undefined
              }
            >
              {downloads.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-muted-foreground">
                  Aucun téléchargement récent.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {downloads.map((entry) => (
                    <li
                      key={entry.id}
                      className="group flex items-center gap-2 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-muted/60"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (entry.status === 'completed') {
                            void window.grove.browser?.openDownload?.(entry.id);
                          } else {
                            void window.grove.browser?.revealDownload?.(entry.id);
                          }
                        }}
                        title={
                          entry.status === 'completed'
                            ? 'Ouvrir le fichier'
                            : 'Révéler dans le Finder'
                        }
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <DownloadStatusIcon status={entry.status} />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-foreground">
                          {entry.filename}
                        </span>
                        <span className="shrink-0 font-mono text-[9px] text-muted-foreground/70">
                          {downloadDate(entry.started_at, formatLocalizedDate)}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void window.grove.browser?.revealDownload?.(entry.id)}
                        title="Révéler dans le Finder"
                        aria-label={`Révéler ${entry.filename} dans le Finder`}
                        className="flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground group-hover:opacity-100 cursor-pointer"
                      >
                        <FolderOpen size={11} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </BentoCard>

            <BentoCard title="Favoris" subtitle="Accès rapide" icon={Bookmark}>
              {recentBookmarks.length === 0 ? (
                <p className="py-4 text-center text-[11px] text-muted-foreground">
                  Aucun favori. Utilisez ⌘D sur une page.
                </p>
              ) : (
                <ul className="space-y-0.5">
                  {recentBookmarks.map((bookmark) => (
                    <li key={bookmark.id}>
                      <button
                        type="button"
                        onClick={() => onNavigate(bookmark.url)}
                        title={bookmark.url}
                        className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-muted/60"
                      >
                        <FaviconIcon url={bookmark.url} title={bookmark.title || bookmark.url} />
                        <span className="min-w-0 flex-1 truncate text-[11px] text-foreground">
                          {bookmark.title || extractDomain(bookmark.url)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </BentoCard>
          </div>
        </div>

        <p className="mt-6 flex items-center gap-2 text-[10px] text-muted-foreground/70">
          <span className="inline-flex size-1.5 rounded-full bg-primary/60" />
          Astuce : ⌘L place le curseur dans la barre d'adresse, ⌘T ouvre ce tableau de bord.
        </p>
      </div>
    </div>
  );
}
