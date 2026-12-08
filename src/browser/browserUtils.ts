type TranslateFn = (key: string, params?: Record<string, unknown>) => string;
type FormatDateFn = (
  value: Date | number | string,
  options?: Intl.DateTimeFormatOptions
) => string;

const defaultFormatDate: FormatDateFn = (d, opts) =>
  new Date(d).toLocaleDateString(undefined, opts);
const defaultTranslate: TranslateFn = (k) => k;

export type SearchEngineId =
  | 'google'
  | 'duckduckgo'
  | 'bing'
  | 'brave'
  | 'ecosia'
  | 'kagi'
  | 'perplexity'
  | 'custom';

export interface SearchEngineOption {
  id: SearchEngineId;
  name: string;
  searchUrl: string;
  homepageUrl: string;
  placeholder: string;
}

export const SEARCH_ENGINES: Record<SearchEngineId, SearchEngineOption> = {
  google: {
    id: 'google',
    name: 'Google',
    searchUrl: 'https://www.google.com/search?q=%s',
    homepageUrl: 'https://www.google.com',
    placeholder: 'https://www.google.com/search?q=%s',
  },
  duckduckgo: {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    searchUrl: 'https://duckduckgo.com/?q=%s',
    homepageUrl: 'https://duckduckgo.com',
    placeholder: 'https://duckduckgo.com/?q=%s',
  },
  bing: {
    id: 'bing',
    name: 'Bing',
    searchUrl: 'https://www.bing.com/search?q=%s',
    homepageUrl: 'https://www.bing.com',
    placeholder: 'https://www.bing.com/search?q=%s',
  },
  brave: {
    id: 'brave',
    name: 'Brave Search',
    searchUrl: 'https://search.brave.com/search?q=%s',
    homepageUrl: 'https://search.brave.com',
    placeholder: 'https://search.brave.com/search?q=%s',
  },
  ecosia: {
    id: 'ecosia',
    name: 'Ecosia',
    searchUrl: 'https://www.ecosia.org/search?q=%s',
    homepageUrl: 'https://www.ecosia.org',
    placeholder: 'https://www.ecosia.org/search?q=%s',
  },
  kagi: {
    id: 'kagi',
    name: 'Kagi',
    searchUrl: 'https://kagi.com/search?q=%s',
    homepageUrl: 'https://kagi.com',
    placeholder: 'https://kagi.com/search?q=%s',
  },
  perplexity: {
    id: 'perplexity',
    name: 'Perplexity',
    searchUrl: 'https://www.perplexity.ai/search?q=%s',
    homepageUrl: 'https://www.perplexity.ai',
    placeholder: 'https://www.perplexity.ai/search?q=%s',
  },
  custom: {
    id: 'custom',
    name: 'Custom URL',
    searchUrl: '',
    homepageUrl: 'https://www.google.com',
    placeholder: 'https://example.com/search?q=%s',
  },
};

export function buildSearchUrl(
  query: string,
  engine: SearchEngineId = 'google',
  customUrl?: string
): string {
  const encoded = encodeURIComponent(query.trim());
  if (engine === 'custom' && customUrl && customUrl.trim()) {
    if (customUrl.includes('%s')) {
      return customUrl.replace('%s', encoded);
    }
    return `${customUrl}${encoded}`;
  }
  const se = SEARCH_ENGINES[engine] || SEARCH_ENGINES.google;
  return se.searchUrl.replace('%s', encoded);
}

function isIpv4(host: string): boolean {
  const parts = host.split('.');
  return (
    parts.length === 4 &&
    parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255)
  );
}

/** A dotted hostname with a plausible TLD, without path, port or spaces. */
function isDomainName(host: string): boolean {
  return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(host);
}

/**
 * Splits a URL-shaped input into host and optional port.
 *
 * `authority` is the part before any `/`, `?` or `#`; bracketed IPv6
 * addresses are returned whole because splitting on `:` would break them.
 */
function parseAuthority(authority: string): { host: string; port?: string; ipv6: boolean } {
  if (/^\[[0-9a-f:.]+\](?::\d+)?$/i.test(authority)) {
    return { host: authority, ipv6: true };
  }
  const match = authority.match(/^([^:]+)(?::(\d+))?$/);
  if (!match) return { host: authority, ipv6: false };
  return { host: match[1], port: match[2], ipv6: false };
}

export function normalizeUrl(
  raw: string,
  // Defaults to DuckDuckGo rather than Google so that a caller who forgets to
  // thread the configured engine through cannot silently send the user's
  // searches to Google.
  engine: SearchEngineId = 'duckduckgo',
  customSearchUrl?: string,
  fallbackHomepage: string = 'https://duckduckgo.com'
): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallbackHomepage || 'https://duckduckgo.com';
  if (/^(https?|about):/i.test(trimmed)) return trimmed;

  // Only classify the authority part: a sentence containing a dot and spaces
  // ("Bonjour. Comment ça va ?") must stay a search, while
  // "localhost:3000", "192.168.1.10" and "github.com/docs" are hosts.
  const authority = trimmed.split(/[/?#]/, 1)[0];
  const { host, ipv6 } = parseAuthority(authority);
  const local = ipv6 || host.toLowerCase() === 'localhost' || isIpv4(host);

  if (local) return `http://${trimmed}`;
  if (isDomainName(host)) return `https://${trimmed}`;

  // Treat as search query
  return buildSearchUrl(trimmed, engine, customSearchUrl);
}

export function extractDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function isPreferencesUrl(url?: string | null): boolean {
  if (!url) return false;
  const u = url.trim().toLowerCase();
  // Match the internal page itself or a query/fragment on it. A bare prefix
  // test also labelled `about:preferences-foo` as internal.
  return (
    u === 'about:preferences' ||
    u === 'about:settings' ||
    u.startsWith('about:preferences?') ||
    u.startsWith('about:preferences#') ||
    u.startsWith('about:settings?') ||
    u.startsWith('about:settings#')
  );
}

/** Where `⌘T` sends the user. */
export type NewTabPage = 'home' | 'blank' | 'homepage';

/** The renderer-owned new-tab/home hub. */
export function isNewTabUrl(url?: string | null): boolean {
  if (!url) return false;
  const u = url.trim().toLowerCase();
  return (
    u === 'about:newtab' ||
    u === 'about:home' ||
    u.startsWith('about:newtab?') ||
    u.startsWith('about:newtab#') ||
    u.startsWith('about:home?') ||
    u.startsWith('about:home#')
  );
}

/**
 * Internal pages the React renderer paints itself. The backing tab webview is
 * parked on `about:blank` for these, so no network request is made.
 */
export function isInternalBrowserUrl(url?: string | null): boolean {
  return isPreferencesUrl(url) || isNewTabUrl(url);
}

/**
 * URL a freshly opened tab should load.
 *
 * `home` is the built-in home hub (`about:newtab`), `blank` is the old
 * `about:blank`, and `homepage` keeps the user's configured homepage.
 */
export function newTabUrl(
  settings?: {
    browserNewTabPage?: NewTabPage;
    browserHomepage?: string;
  } | null
): string {
  switch (settings?.browserNewTabPage) {
    case 'blank':
      return 'about:blank';
    case 'homepage':
      return settings?.browserHomepage || 'https://duckduckgo.com';
    default:
      return 'about:newtab';
  }
}

/** Sidebar/tab title for an internal page, or `''` for a web page. */
export function internalPageTitle(
  url?: string | null,
  t: TranslateFn = defaultTranslate
): string {
  if (isNewTabUrl(url)) return t('browser.tabs.newTab');
  if (isPreferencesUrl(url)) return t('browser.tabs.settings');
  return '';
}

export function formatDisplayUrl(url: string): string {
  if (!url) return '';
  if (isPreferencesUrl(url)) return 'about:preferences';
  if (isNewTabUrl(url)) return 'about:newtab';
  if (url === 'about:blank') return 'about:blank';
  try {
    const parsed = new URL(url);
    const domain = parsed.hostname.replace(/^www\./, '');
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    // Keep query and fragment: hiding them made two different pages look
    // identical in the omnibar.
    return `${domain}${path}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

export interface BrowserNavProbe {
  url: string;
  title: string;
}

/**
 * Parses the `{ url, title }` snapshot read from the live page.
 *
 * `browser_eval_active` returns the value the script produced, which is an
 * object for the probe but may arrive as a JSON string on older builds. A
 * missing or malformed snapshot is not an error: the caller falls back to the
 * backend's `TabInfo`, exactly as before the probe existed.
 */
export function parseNavProbe(raw: unknown): BrowserNavProbe | null {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== 'object') return null;

  const record = value as Record<string, unknown>;
  if (typeof record.url !== 'string' || !record.url) return null;
  return {
    url: record.url,
    title: typeof record.title === 'string' ? record.title : '',
  };
}

export interface PendingNavigation {
  url: string;
  at: number;
}

export interface LiveNavigationInput {
  /** URL read from the live page, or null when the probe failed. */
  probeUrl?: string | null;
  /** URL the backend currently holds for the tab. */
  tabUrl?: string | null;
  tabLoading: boolean;
  pending: PendingNavigation | null;
  now?: number;
  timeoutMs?: number;
}

export interface LiveNavigation {
  /** URL the chrome should display. */
  url: string;
  /** Whether the pending marker is settled and may be cleared. */
  clearPending: boolean;
}

/**
 * Picks the URL to show between the backend's `TabInfo`, the live-page probe
 * and a user-initiated navigation that has not committed yet.
 *
 * During a direct navigation the probe still reports the page being left while
 * the backend already holds the target. Trusting the probe there would undo the
 * navigation in the omnibar. Once the probe reports the target (or the load
 * settles elsewhere), the probe becomes authoritative again so SPA URL changes
 * are followed.
 */
export function resolveLiveNavigation(input: LiveNavigationInput): LiveNavigation {
  const {
    probeUrl,
    tabUrl,
    tabLoading,
    pending,
    now = Date.now(),
    timeoutMs = 10_000,
  } = input;
  const observed = probeUrl || '';

  if (!pending) {
    return { url: observed || tabUrl || '', clearPending: false };
  }
  if (probeUrl === pending.url) {
    return { url: probeUrl, clearPending: true };
  }
  if (!tabLoading || now - pending.at > timeoutMs) {
    return { url: observed || tabUrl || '', clearPending: true };
  }

  // Still loading the target: the probe reports the page we left.
  return { url: tabUrl || pending.url, clearPending: false };
}

/**
 * Whether the tab list may be written to the session store yet.
 *
 * On mount the save effect runs before the async restore has read the previous
 * session, with `tabs` still empty. Writing at that point erases the session it
 * is about to restore, so persistence stays disabled until hydration finishes.
 */
export function shouldPersistBrowserSession(
  hydrated: boolean,
  restoreSession: boolean | undefined
): boolean {
  return hydrated && restoreSession !== false;
}

/**
 * Whether the compact chrome should be painted.
 *
 * Preferences and history replace the page with a full renderer view; keeping
 * compact mode would hide both the header and the content container, leaving an
 * empty window. They therefore borrow the standard layout while open.
 */
export function shouldUseCompactLayout(
  isCompactMode: boolean,
  showContentOverlay: boolean
): boolean {
  return isCompactMode && !showContentOverlay;
}

export function isSecure(url: string): boolean {
  if (!url) return false;
  if (isPreferencesUrl(url)) return true;
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Smallest width the sidebar keeps so tab titles stay readable. */
export const SIDEBAR_MIN_WIDTH = 184;
/** Width of the tab sidebar on a roomy window. */
export const SIDEBAR_TABS_MAX_WIDTH = 240;
/** Left (8px) + right (4px) card margins in compact mode. */
export const COMPACT_SIDEBAR_CHROME = 12;
/** Minimum user-resized width of the floating compact sidebar card. */
export const COMPACT_SIDEBAR_MIN_WIDTH = 200;
/** Maximum user-resized width of the floating compact sidebar card. */
export const COMPACT_SIDEBAR_MAX_WIDTH = 480;
/**
 * Temporary overlay width while actively dragging the compact sidebar's right
 * edge so pointer events stay inside the transparent renderer webview.
 */
export const COMPACT_SIDEBAR_RESIZE_OVERLAY_WIDTH =
  COMPACT_SIDEBAR_MAX_WIDTH + COMPACT_SIDEBAR_CHROME + 48;

export function clampCompactSidebarWidth(width: number): number {
  return Math.round(
    Math.min(COMPACT_SIDEBAR_MAX_WIDTH, Math.max(COMPACT_SIDEBAR_MIN_WIDTH, width))
  );
}

/**
 * Sidebar width for the current window.
 *
 * A fixed 240px column eats more than half of the browser's minimum window
 * width, leaving the page unusable on small displays. The width therefore
 * follows the viewport between a readable floor and the original design width,
 * capped so it never grows on very wide screens.
 */
export function responsiveSidebarWidth(viewportWidth: number): number {
  return Math.round(
    Math.min(SIDEBAR_TABS_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, viewportWidth * 0.22))
  );
}

/**
 * Width of the floating compact-mode card.
 *
 * Compact mode is a drawer over the page rather than a flex column, but
 * toggling it must not resize the sidebar: the card keeps the exact width of
 * the docked column so tab titles do not reflow between modes. The card's own
 * margins are added separately by `compactSidebarOverlayWidth`.
 */
export function responsiveCompactWidth(viewportWidth: number): number {
  return responsiveSidebarWidth(viewportWidth);
}

/**
 * Width the native renderer webview needs in compact mode: the card itself
 * plus its inset margins. The page webview is positioned to the right of it.
 */
export function compactSidebarOverlayWidth(
  viewportWidth: number,
  customWidth?: number | null
): number {
  const cardWidth =
    typeof customWidth === 'number' && Number.isFinite(customWidth)
      ? clampCompactSidebarWidth(customWidth)
      : responsiveCompactWidth(viewportWidth);
  return cardWidth + COMPACT_SIDEBAR_CHROME;
}

export interface ClosedTabRecord {
  url: string;
  title: string;
}

/**
 * Reorders `tabs` by dropping `tabId` into `insertionIndex`.
 *
 * `insertionIndex` is a *slot* counted on the list as it stands before the tab
 * is lifted out, in `0..tabs.length`. A slot past the dragged tab's own
 * position therefore shifts one place left once the tab is removed, which is
 * what makes "drag down" and "drag up" behave symmetrically.
 *
 * Returns the original array unchanged when nothing would move, so callers can
 * skip a state update (and an IPC round trip) on a no-op drop.
 */
export function moveTabToInsertion<T extends { id: number }>(
  tabs: T[],
  tabId: number,
  insertionIndex: number
): T[] {
  const from = tabs.findIndex((t) => t.id === tabId);
  if (from === -1) return tabs;

  const rest = tabs.slice();
  const [moved] = rest.splice(from, 1);

  const target = insertionIndex > from ? insertionIndex - 1 : insertionIndex;
  const clamped = Math.max(0, Math.min(rest.length, target));
  if (clamped === from) return tabs;

  rest.splice(clamped, 0, moved);
  return rest;
}

/**
 * Slot a pointer sitting at `clientY` maps to, given the rows' current boxes.
 *
 * Rows are hit-tested by their vertical midpoints rather than by a fixed row
 * height, so the calculation survives the list being scrolled or a row growing
 * to fit a two-line title.
 */
export function insertionIndexAt(
  rows: Array<{ top: number; height: number }>,
  clientY: number
): number {
  let index = 0;
  for (const row of rows) {
    if (clientY > row.top + row.height / 2) index += 1;
    else break;
  }
  return index;
}

/**
 * Host to ask for a favicon, or `null` when there is nothing to fetch.
 *
 * Icons are resolved by the backend against the site itself and cached on disk.
 * This deliberately returns a bare host rather than a URL: routing favicons
 * through a third-party service (as this did, via Google's `s2/favicons`)
 * reported every domain the user opened to that service.
 */
export function faviconHost(url?: string | null): string | null {
  if (!url) return null;
  if (isPreferencesUrl(url) || url.startsWith('about:')) return null;
  try {
    const parsed = new URL(url);
    return parsed.hostname || null;
  } catch {
    return null;
  }
}

export interface HistoryEntryLike {
  id: number;
  url: string;
  title: string;
  /** Unix seconds, as stored by `browser::history`. */
  visited_at: number;
  visit_count: number;
}

export interface HistoryDayGroup<T> {
  /** Local `YYYY-MM-DD`, stable across renders and usable as a React key. */
  key: string;
  /** Human label: "Aujourd'hui", "Hier", a weekday, or a full date. */
  label: string;
  entries: T[];
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Day bucket for a history timestamp, in local time.
 *
 * The comparison uses calendar days rather than a 24-hour window: a visit at
 * 23:50 is "Hier" when read at 00:10, which is what a user expects from a
 * history list.
 */
export function historyDayBucket(
  seconds: number,
  now: Date = new Date(),
  t: TranslateFn = defaultTranslate,
  formatDate: FormatDateFn = defaultFormatDate
): { key: string; label: string } {
  const date = new Date(seconds * 1000);
  const daysAgo = Math.round(
    (startOfLocalDay(now).getTime() - startOfLocalDay(date).getTime()) / 86_400_000
  );

  const key = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;

  let label: string;
  if (daysAgo <= 0) label = t('browser.history.today');
  else if (daysAgo === 1) label = t('browser.history.yesterday');
  else if (daysAgo < 7) label = formatDate(date, { weekday: 'long' });
  else
    label = formatDate(date, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });

  label = label.charAt(0).toUpperCase() + label.slice(1);
  if (date.getFullYear() !== now.getFullYear()) label += ` ${date.getFullYear()}`;
  return { key, label };
}

/**
 * Groups entries by local day, preserving the order they arrive in.
 *
 * The backend already sorts newest first, so a single pass is enough: a new
 * bucket is only opened when the day key changes.
 */
export function groupHistoryByDay<T extends { visited_at: number }>(
  entries: T[],
  now: Date = new Date(),
  t: TranslateFn = defaultTranslate,
  formatDate: FormatDateFn = defaultFormatDate
): Array<HistoryDayGroup<T>> {
  const groups: Array<HistoryDayGroup<T>> = [];
  for (const entry of entries) {
    const { key, label } = historyDayBucket(entry.visited_at, now, t, formatDate);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.entries.push(entry);
    else groups.push({ key, label, entries: [entry] });
  }
  return groups;
}

/** `HH:MM` in local time, for the right-hand gutter of a history row. */
export function formatHistoryClock(seconds: number): string {
  const date = new Date(seconds * 1000);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export interface OmnibarSuggestion {
  url: string;
  title: string;
  /** Which list the row came from, so the two can be told apart. */
  kind: 'history' | 'bookmark';
}

/**
 * Merges history hits and bookmarks into one list of omnibar suggestions.
 *
 * History comes first because the backend already orders it by recency -- a
 * match the user visited minutes ago should outrank a bookmark saved last year.
 * Duplicates are dropped by URL, so a site that is both visited and bookmarked
 * does not fill two rows.
 */
export function mergeSuggestions(
  history: Array<{ url: string; title: string }>,
  bookmarks: Array<{ url: string; title: string }>,
  limit = 8
): OmnibarSuggestion[] {
  const seen = new Set<string>();
  const suggestions: OmnibarSuggestion[] = [];

  const add = (url: string, title: string, kind: OmnibarSuggestion['kind']) => {
    if (!url || seen.has(url) || suggestions.length >= limit) return;
    seen.add(url);
    suggestions.push({ url, title: title || url, kind });
  };

  for (const entry of history) add(entry.url, entry.title, 'history');
  for (const entry of bookmarks) add(entry.url, entry.title, 'bookmark');

  return suggestions;
}

/**
 * Index the arrow keys should move to, wrapping at both ends.
 *
 * `-1` means nothing is highlighted yet, so the first press down lands on the
 * first row and the first press up on the last one -- otherwise the first ⌘↓
 * after focusing the omnibar would skip the best match.
 */
export function stepSuggestionIndex(current: number, delta: number, length: number): number {
  if (length <= 0) return -1;
  if (current < 0) return delta > 0 ? 0 : length - 1;
  return (current + delta + length) % length;
}

export interface PageMenuCoordinates {
  screenX: number;
  screenY: number;
  clientX: number;
  clientY: number;
}

/**
 * Position of a page context menu in renderer coordinates.
 *
 * `event.screenX/screenY` are absolute screen coordinates (also inside a
 * cross-origin iframe), so subtracting the browser window's content origin
 * gives a position relative to the window -- exactly what the renderer needs.
 * WebKit's `window.screenX/screenY` is not used: a `WKWebView` reports 0/0 or
 * the screen height instead of its real window origin.
 *
 * If the screen values or the window origin are unavailable, the client
 * coordinates are used with the content rectangle as a best effort (correct
 * for the main frame, not for an iframe).
 */
export function pageContextMenuPosition(
  payload: PageMenuCoordinates,
  windowOrigin: { x: number; y: number } | null,
  contentRect: { x: number; y: number } | null,
  compact: boolean
): { x: number; y: number } {
  const screenUsable =
    Number.isFinite(payload.screenX) &&
    Number.isFinite(payload.screenY) &&
    !(payload.screenX === 0 && payload.screenY === 0 && payload.clientX !== 0);

  if (windowOrigin && screenUsable) {
    return {
      x: payload.screenX - windowOrigin.x,
      y: payload.screenY - windowOrigin.y,
    };
  }

  const offsetX = compact ? 0 : (contentRect?.x ?? 0);
  const offsetY = compact ? 0 : (contentRect?.y ?? 0);
  return {
    x: offsetX + (Number.isFinite(payload.clientX) ? payload.clientX : 0),
    y: offsetY + (Number.isFinite(payload.clientY) ? payload.clientY : 0),
  };
}
