import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Clock, Globe, History, Loader2, RotateCw, Search, Trash2, X } from 'lucide-react';
import {
  extractDomain,
  formatHistoryClock,
  groupHistoryByDay,
  type HistoryEntryLike,
} from '../browserUtils';
import { FaviconIcon } from './FaviconIcon';
import { useI18n } from '@grove/ui';

/**
 * Number of rows pulled at once. The list renders what it gets, so this is also
 * the practical ceiling on how far back the view scrolls.
 */
const HISTORY_PAGE_SIZE = 500;

export interface BrowserHistoryViewProps {
  /** Opens `url` in the active tab. */
  onNavigate: (url: string) => void;
  /** Opens `url` in a new tab, leaving the current page alone. */
  onOpenInNewTab?: (url: string) => void;
  onClose: () => void;
}

/**
 * History browser, drawn in the renderer.
 *
 * The tab webview is hidden while this is open (see `setTabBounds(0, 0, 0, 0)`
 * in `BrowserView`), for the same reason Preferences does it: the native child
 * webview always paints above the renderer, so a panel drawn here would
 * otherwise be covered by the page.
 */
export function BrowserHistoryView({
  onNavigate,
  onOpenInNewTab,
  onClose,
}: BrowserHistoryViewProps) {
  const { t, formatDate } = useI18n() as unknown as {
    t: (key: string, params?: Record<string, unknown>) => string;
    formatDate: (value: Date | number | string, options?: Intl.DateTimeFormatOptions) => string;
  };
  const [entries, setEntries] = useState<HistoryEntryLike[]>([]);
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  /** Guards against a slow query resolving after a newer one. */
  const requestSeq = useRef(0);

  const load = useCallback((search: string) => {
    const seq = ++requestSeq.current;
    setIsLoading(true);
    setError(null);

    const trimmed = search.trim();
    const request = trimmed
      ? window.grove.browser?.searchHistory?.(trimmed, HISTORY_PAGE_SIZE)
      : window.grove.browser?.getHistory?.(HISTORY_PAGE_SIZE);

    if (!request) {
      setIsLoading(false);
      return;
    }

    request
      .then((rows) => {
        if (seq !== requestSeq.current) return;
        setEntries(rows ?? []);
      })
      .catch((err) => {
        if (seq !== requestSeq.current) return;
        setEntries([]);
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (seq === requestSeq.current) setIsLoading(false);
      });
  }, []);

  // First load, plus a refresh whenever the view is reopened.
  useEffect(() => {
    load('');
  }, [load]);

  // Debounced search: one round trip per pause in typing, not per keystroke.
  useEffect(() => {
    if (!query.trim()) {
      load('');
      return;
    }
    const timer = setTimeout(() => load(query), 150);
    return () => clearTimeout(timer);
  }, [query, load]);

  const groups = useMemo(() => groupHistoryByDay(entries, new Date(), t, formatDate), [entries, t, formatDate]);

  const handleClear = useCallback(() => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    window.grove.browser
      ?.clearHistory?.()
      .then(() => load(query))
      .catch(() => {});
  }, [confirmClear, load, query]);

  // Leaving the button re-arms the confirm, so the second click has to be
  // deliberate rather than a double-click on a stray pointer.
  useEffect(() => {
    if (!confirmClear) return;
    const timer = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmClear]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background text-foreground font-sans">
      <header className="flex shrink-0 items-center gap-3 border-b border-border/70 bg-card/40 px-4 py-3 backdrop-blur-md">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-text">
          <History size={16} />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-semibold leading-tight text-foreground">
            {t('browser.historyView.title')}
          </h1>
          <p className="font-mono text-[10px] leading-tight text-muted-foreground">
            about:history
          </p>
        </div>

        <div className="relative ml-auto flex min-w-0 flex-1 max-w-md items-center rounded-lg border border-border/60 bg-muted/40 px-2.5 py-1 text-xs transition-all focus-within:border-primary/50 focus-within:bg-card focus-within:ring-2 focus-within:ring-primary/20">
          <Search size={13} className="mr-1.5 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('browser.historyView.searchPlaceholder')}
            className="min-w-0 flex-1 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground"
          />
          {isLoading && <Loader2 size={12} className="ml-1.5 shrink-0 animate-spin text-muted-foreground" />}
          {query && !isLoading && (
            <button
              type="button"
              onClick={() => setQuery('')}
              title={t('browser.historyView.clearSearch')}
              className="ml-1.5 flex size-4 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X size={11} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => load(query)}
          title={t('browser.historyView.refresh')}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <RotateCw size={13} />
        </button>

        <button
          type="button"
          onClick={handleClear}
          onBlur={() => setConfirmClear(false)}
          title={
            confirmClear
              ? t('browser.historyView.confirmClearTitle')
              : t('browser.historyView.clearAllTitle')
          }
          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            confirmClear
              ? 'bg-destructive/10 text-destructive hover:bg-destructive/20'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Trash2 size={13} />
          {confirmClear ? t('browser.historyView.confirm') : t('browser.historyView.clear')}
        </button>

        <button
          type="button"
          onClick={onClose}
          title={t('browser.historyView.closeTitle')}
          className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X size={14} />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {error && (
          <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
            {t('browser.historyView.loadError', { error })}
          </p>
        )}

        {!error && !isLoading && entries.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
            <Globe size={26} className="opacity-40" />
            <p className="text-xs">
              {query.trim()
                ? t('browser.historyView.noResultsFor', { query: query.trim() })
                : t('browser.historyView.noHistory')}
            </p>
          </div>
        )}

        {groups.map((group) => (
          <section key={group.key} className="mb-4">
            <h2 className="sticky top-0 z-10 mb-1 rounded-md bg-background/90 px-1 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur-sm">
              {group.label}
            </h2>
            <ul className="space-y-0.5">
              {group.entries.map((entry) => (
                <li key={entry.id}>
                  <div className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
                    <button
                      type="button"
                      onClick={() => onNavigate(entry.url)}
                      title={entry.url}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <FaviconIcon url={entry.url} title={entry.title || entry.url} />
                      <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                        {entry.title || extractDomain(entry.url)}
                      </span>
                      <span className="hidden max-w-[38%] shrink-0 truncate text-[11px] text-muted-foreground sm:inline">
                        {extractDomain(entry.url)}
                      </span>
                    </button>

                    {entry.visit_count > 1 && (
                      <span
                        title={t('browser.historyView.visitCountTitle', { count: entry.visit_count })}
                        className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                      >
                        {entry.visit_count}×
                      </span>
                    )}

                    <time
                      dateTime={new Date(entry.visited_at * 1000).toISOString()}
                      className="flex shrink-0 items-center gap-1 font-mono text-[10px] text-muted-foreground"
                    >
                      <Clock size={10} className="opacity-60" />
                      {formatHistoryClock(entry.visited_at)}
                    </time>

                    {onOpenInNewTab && (
                      <button
                        type="button"
                        onClick={() => onOpenInNewTab(entry.url)}
                        title={t('browser.historyView.openInNewTab')}
                        className="hidden size-6 shrink-0 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground group-hover:flex"
                      >
                        <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
