import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
const createWindow = (mode: string, label: string, opts?: any) => window.grove?.extensions?.openExtensionWindow?.("browser", mode, opts);

export interface BrowserTabInfo {
  id: number;
  url: string;
  title: string;
  can_go_back: boolean;
  can_go_forward: boolean;
  is_loading: boolean;
  webview_label: string;
  pinned?: boolean;
  essential?: boolean;
}

export interface BrowserNavState {
  can_go_back: boolean;
  can_go_forward: boolean;
}

export interface BrowserSnapshot {
  tabs: BrowserTabInfo[];
  active_tab_id: number | null;
}

/** Mirrors `browser::navigation::EXTERNAL_URL_EVENT` on the Rust side. */
export const EXTERNAL_URL_EVENT = 'browser://external-url';

/**
 * Mirrors `browser::navigation::NEW_TAB_URL_EVENT`. Fired when a page requests a
 * new window with no explicit size -- i.e. a `target="_blank"` link -- which the
 * UI must turn into a tab, since the backend refuses the native window.
 */
export const NEW_TAB_URL_EVENT = 'browser://new-tab-url';

/** Mirrors `browser::navigation::BROWSER_STATE_CHANGED_EVENT`. */
export const BROWSER_STATE_CHANGED_EVENT = 'browser://state-changed';

/** Mirrors `browser::context_menu::PAGE_CONTEXT_MENU_EVENT`. */
export const PAGE_CONTEXT_MENU_EVENT = 'browser://page-context-menu';

/** Mirrors `browser::downloads::DOWNLOADS_CHANGED_EVENT`. */
export const DOWNLOADS_CHANGED_EVENT = 'browser://downloads-changed';

export interface BrowserDownload {
  id: number;
  url: string;
  path: string;
  filename: string;
  /** `downloading`, `completed` or `failed`. */
  status: string;
  started_at: number;
  finished_at: number | null;
}

/** Mirrors `browser::menu::BROWSER_SHORTCUT_EVENT`. */
export const BROWSER_SHORTCUT_EVENT = 'browser://shortcut';

/** Mirrors `browser::tab_switcher::TAB_SWITCHER_STATE_EVENT`. */
export const TAB_SWITCHER_STATE_EVENT = 'grove://tab-switcher-state';

/** Mirrors `browser::tab_switcher::TAB_SWITCHER_THUMBNAILS_EVENT`. */
export const TAB_SWITCHER_THUMBNAILS_EVENT = 'grove://tab-switcher-thumbnails';

export interface TabSwitcherItem {
  id: number;
  url: string;
  title: string;
  domain: string;
  isActive: boolean;
  isLoading: boolean;
  pinned: boolean;
  essential: boolean;
  thumbnail?: string;
}

export interface TabSwitcherStatePayload {
  open: boolean;
  holdMode: boolean;
  tabs: TabSwitcherItem[];
  selectedIndex: number;
}

/**
 * What the user right-clicked in the page.
 *
 * Coordinates are CSS pixels. `screenX`/`screenY` are absolute screen
 * coordinates (reliable even inside a cross-origin iframe) and
 * `clientX`/`clientY` are the fallback relative to the frame viewport.
 */
export interface PageContextMenuPayload {
  screenX: number;
  screenY: number;
  clientX: number;
  clientY: number;
  pageUrl: string;
  pageTitle: string;
  linkUrl: string | null;
  linkText: string | null;
  imageUrl: string | null;
  selectionText: string | null;
  isEditable: boolean;
}

export interface BrowserProfileExport {
  version: number;
  exported_at: number;
  user: { name: string; role: string };
  bookmarks: Array<{ url: string; title: string; folder: string; created_at: number }>;
  history: Array<{ url: string; title: string; visited_at: number; visit_count: number }>;
  settings: Record<string, unknown>;
  essentials: unknown[];
}

export interface BrowserImportReport {
  bookmarks_added: number;
  history_added: number;
  settings_applied: number;
  essentials: unknown[];
}

export interface DetectedBrowser {
  id: string;
  name: string;
  has_bookmarks: boolean;
  has_history: boolean;
  needs_full_disk_access: boolean;
}

export interface KeychainEntry {
  server: string;
  account: string;
  label: string;
  url?: string;
  updated_at?: number;
}

export interface CapturedCredential {
  server: string;
  account: string;
}

export interface VaultStatus {
  unlocked: boolean;
  touch_id_available: boolean;
  entry_count: number;
}

export interface ImportPasswordsResult {
  imported: number;
  updated: number;
  skipped: number;
}

export interface TabPaneRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TabPaneLayout {
  tab_id: number;
  rect: TabPaneRect;
}

export interface SplitLayout {
  panes: TabPaneLayout[];
  active_pane: number;
}

export interface BrowserScreenshotResult {
  path: string;
  data_url: string;
  title: string;
  url: string;
  bytes: number;
}

export const browser = {
  createTab: (url?: string, options?: { pinned?: boolean; essential?: boolean }) =>
    invoke<BrowserTabInfo>('browser_create_tab', {
      url: url ?? null,
      ...(options?.pinned !== undefined ? { pinned: options.pinned } : {}),
      ...(options?.essential !== undefined ? { essential: options.essential } : {}),
    }),
  closeTab: (tabId: number) => invoke<number | null>('browser_close_tab', { tabId }),
  navigate: (tabId: number, url: string) => invoke<void>('browser_navigate', { tabId, url }),
  goBack: (tabId: number) => invoke<void>('browser_go_back', { tabId }),
  goForward: (tabId: number) => invoke<void>('browser_go_forward', { tabId }),
  refreshNavState: (tabId: number) =>
    invoke<BrowserNavState>('browser_refresh_nav_state', { tabId }),
  reload: (tabId: number) => invoke<void>('browser_reload', { tabId }),
  reloadSkipCache: (tabId: number) => invoke<void>('browser_reload_skip_cache', { tabId }),
  stop: (tabId: number) => invoke<void>('browser_stop', { tabId }),
  getTabState: (tabId: number) => invoke<BrowserTabInfo>('browser_get_tab_state', { tabId }),
  /** Backend's active tab, for callers that do not share the browser window's React state. */
  getActiveTab: () => invoke<number | null>('browser_get_active_tab'),
  /**
   * Mirrors a URL observed in the live page into `TabInfo`. Needed for SPA
   * `pushState`, which never fires a page-load callback.
   */
  syncTabUrl: (tabId: number, url: string, title?: string) =>
    invoke<void>('browser_sync_tab_url', { tabId, url, title: title ?? null }),
  listTabs: () => invoke<BrowserTabInfo[]>('browser_list_tabs'),
  /**
   * Rewrites the tab order from the full list, left to right. Returns the order
   * the backend actually applied, which the caller should render to stay in sync.
   */
  reorderTabs: (order: number[]) => invoke<number[]>('browser_reorder_tabs', { order }),
  setTabPin: (tabId: number, pinned: boolean, essential: boolean, order?: number[]) =>
    invoke<BrowserTabInfo>('browser_set_tab_pin', {
      tabId,
      pinned,
      essential,
      order: order ?? null,
    }),
  switchTab: (tabId: number) => invoke<void>('browser_switch_tab', { tabId }),
  evalActive: (script: string) => invoke<unknown>('browser_eval_active', { script }),
  captureScreenshot: () => invoke<BrowserScreenshotResult>('browser_capture_screenshot'),
  setTabBounds: (x: number, y: number, width: number, height: number) =>
    invoke<void>('browser_set_tab_bounds', { x, y, width, height }),
  applyTabLayout: (layout: SplitLayout) =>
    invoke<void>('browser_apply_tab_layout', { layout }),
  setCompactOverlay: (isCompact: boolean, sidebarWidth: number) =>
    invoke<void>('browser_set_compact_overlay', { isCompact, sidebarWidth }),
  /**
   * Raises the renderer above the page while a UI popup overlaps the content.
   *
   * The tab webview is a native child of the window and always paints above the
   * renderer, so a menu anchored to the omnibar is otherwise hidden behind the
   * page. Turn it off as soon as the popup closes, or the page stops receiving
   * clicks.
   */
  setOverlayMode: (enabled: boolean) => invoke<void>('browser_set_overlay_mode', { enabled }),
  recordVisit: (url: string, title: string) => invoke<void>('browser_record_visit', { url, title }),
  getHistory: (limit?: number) =>
    invoke<
      Array<{ id: number; url: string; title: string; visited_at: number; visit_count: number }>
    >('browser_get_history', { limit: limit ?? null }),
  searchHistory: (query: string, limit?: number) =>
    invoke<
      Array<{ id: number; url: string; title: string; visited_at: number; visit_count: number }>
    >('browser_search_history', { query, limit: limit ?? null }),
  clearHistory: () => invoke<void>('browser_clear_history'),
  addBookmark: (url: string, title: string, folder?: string) =>
    invoke<void>('browser_add_bookmark', { url, title, folder: folder ?? null }),
  removeBookmark: (url: string) => invoke<void>('browser_remove_bookmark', { url }),
  getBookmarks: () =>
    invoke<Array<{ id: number; url: string; title: string; folder: string; created_at: number }>>(
      'browser_get_bookmarks'
    ),
  getDownloads: (limit?: number) =>
    invoke<BrowserDownload[]>('browser_get_downloads', { limit: limit ?? null }),
  openDownload: (id: number) => invoke<void>('browser_open_download', { id }),
  revealDownload: (id: number) => invoke<void>('browser_reveal_download', { id }),
  clearDownloads: () => invoke<void>('browser_clear_downloads'),
  getContentRules: () => invoke<string>('browser_get_content_rules'),
  saveContentRules: (rules: string) => invoke<void>('browser_save_content_rules', { rules }),
  getAdblockState: () =>
    invoke<{ enabled: boolean; rules_count: number }>('browser_get_adblock_state'),
  toggleAdblock: (enabled?: boolean) =>
    invoke<boolean>('browser_toggle_adblock', { enabled: enabled ?? null }),
  /**
   * Favicon for `host` (or a full URL) as a `data:` URL, or `null` when the site
   * has none. Resolved by the backend so no third party learns what was visited.
   */
  fetchFavicon: (host: string) => invoke<string | null>('browser_fetch_favicon', { host }),
  clearFavicons: () => invoke<void>('browser_clear_favicons'),
  exportProfileJson: (options?: {
    includeBookmarks?: boolean;
    includeHistory?: boolean;
    includeSettings?: boolean;
    essentials?: unknown[];
  }) =>
    invoke<BrowserProfileExport>('browser_export_profile_json', {
      includeBookmarks: options?.includeBookmarks ?? true,
      includeHistory: options?.includeHistory ?? true,
      includeSettings: options?.includeSettings ?? true,
      essentials: options?.essentials ?? [],
    }),
  importProfileJson: (
    jsonStr: string,
    options?: {
      mergeBookmarks?: boolean;
      mergeHistory?: boolean;
      applySettings?: boolean;
    }
  ) =>
    invoke<BrowserImportReport>('browser_import_profile_json', {
      jsonStr,
      mergeBookmarks: options?.mergeBookmarks ?? true,
      mergeHistory: options?.mergeHistory ?? true,
      applySettings: options?.applySettings ?? true,
    }),
  detectInstalledBrowsers: () =>
    invoke<DetectedBrowser[]>('browser_detect_installed_browsers'),
  importFromBrowser: (
    browserId: string,
    options?: { importBookmarks?: boolean; importHistory?: boolean }
  ) =>
    invoke<BrowserImportReport>('browser_import_from_browser', {
      browserId,
      importBookmarks: options?.importBookmarks ?? true,
      importHistory: options?.importHistory ?? true,
    }),
  keychainStatus: () => invoke<VaultStatus>('browser_keychain_status'),
  keychainUnlock: () => invoke<VaultStatus>('browser_keychain_unlock'),
  keychainLock: () => invoke<VaultStatus>('browser_keychain_lock'),
  keychainList: (host?: string) =>
    invoke<KeychainEntry[]>('browser_keychain_list', { host: host ?? null }),
  keychainGetPassword: (host: string, account: string) =>
    invoke<string | null>('browser_keychain_get_password', { host, account }),
  keychainSave: (host: string, account: string, password: string) =>
    invoke<void>('browser_keychain_save', { host, account, password }),
  keychainDelete: (host: string, account: string) =>
    invoke<void>('browser_keychain_delete', { host, account }),
  keychainAutofillActive: (host: string, account: string) =>
    invoke<boolean>('browser_keychain_autofill_active', { host, account }),
  keychainSaveFromActive: () =>
    invoke<CapturedCredential>('browser_keychain_save_from_active'),
  keychainImportCsv: (csvContent: string) =>
    invoke<ImportPasswordsResult>('browser_keychain_import_csv', { csvContent }),
  setTheme: (theme?: string | null) => invoke<void>('browser_set_theme', { theme: theme ?? null }),
  toggleForceDark: () => invoke<boolean>('browser_toggle_force_dark'),
  getForceDark: (tabId: number) => invoke<boolean>('browser_get_force_dark', { tabId }),
  setSwipeGestures: (swipeEnabled: boolean, magnificationEnabled?: boolean) =>
    invoke<void>('browser_set_swipe_gestures', {
      swipeEnabled,
      magnificationEnabled: magnificationEnabled ?? true,
    }),
  openDevtools: (tabId?: number) =>
    invoke<void>('browser_open_devtools', { tabId: tabId ?? null }),
  closeDevtools: (tabId?: number) =>
    invoke<void>('browser_close_devtools', { tabId: tabId ?? null }),
  toggleDevtools: (tabId?: number) =>
    invoke<boolean>('browser_toggle_devtools', { tabId: tabId ?? null }),
  inspectElement: (tabId?: number) =>
    invoke<boolean>('browser_inspect_element', { tabId: tabId ?? null }),
  isDevtoolsOpen: (tabId?: number) =>
    invoke<boolean>('browser_is_devtools_open', { tabId: tabId ?? null }),
  openWindow: (url?: string) =>
    createWindow('browser', 'browser', {
      width: 1200,
      height: 800,
      decorations: false,
      ...(url ? { query: { url } } : {}),
    }),
  tabSwitcher: {
    getState: () => invoke<TabSwitcherStatePayload>('tab_switcher_get_state'),
    step: (reverse: boolean) => invoke<void>('tab_switcher_step', { reverse }),
    select: (index: number) => invoke<void>('tab_switcher_select', { index }),
    confirm: (tabId?: number) => invoke<void>('tab_switcher_confirm', { tabId: tabId ?? null }),
    cancel: () => invoke<void>('tab_switcher_cancel'),
    closeTab: (tabId: number) => invoke<void>('tab_switcher_close_tab', { tabId }),
    togglePin: (tabId: number) => invoke<void>('tab_switcher_toggle_pin', { tabId }),
  },
};
