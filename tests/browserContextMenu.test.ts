import { describe, expect, it } from 'vitest';
import {
  quoteSelection,
  buildPageContextMenuEntries,
  type PageContextMenuActions,
} from '../../src/renderer/src/views/browser/components/PageContextMenu';
import {
  buildTabContextMenuEntries,
  tabMenuTitle,
  type TabContextMenuActions,
} from '../../src/renderer/src/views/browser/components/TabContextMenu';
import { pageContextMenuPosition } from '../../src/renderer/src/views/browser/browserUtils';
import type { PageContextMenuPayload } from '../../src/renderer/src/tauriBridge/browser';
import type { BrowserTabInfo } from '../../src/renderer/src/tauriBridge/browser';

const noopActions: PageContextMenuActions = {
  openLinkInNewTab: () => {},
  openLinkExternally: () => {},
  openImageInNewTab: () => {},
  copy: () => {},
  searchSelection: () => {},
  cutSelection: () => {},
  paste: () => {},
  goBack: () => {},
  goForward: () => {},
  reload: () => {},
  reloadSkipCache: () => {},
  copyPageUrl: () => {},
  toggleBookmark: () => {},
  addToLibrary: () => {},
  findInPage: () => {},
  toggleForceDark: () => {},
  printPage: () => {},
  openPageExternally: () => {},
  inspectElement: () => {},
};

const noopTabActions: TabContextMenuActions = {
  duplicate: () => {},
  reload: () => {},
  reloadSkipCache: () => {},
  copyUrl: () => {},
  copyTitle: () => {},
  toggleBookmark: () => {},
  addToLibrary: () => {},
  close: () => {},
  closeOthers: () => {},
  closeToRight: () => {},
  inspect: () => {},
};

function payload(overrides: Partial<PageContextMenuPayload> = {}): PageContextMenuPayload {
  return {
    screenX: 500,
    screenY: 400,
    clientX: 400,
    clientY: 300,
    pageUrl: 'https://example.com/page',
    pageTitle: 'Example',
    linkUrl: null,
    linkText: null,
    imageUrl: null,
    selectionText: null,
    isEditable: false,
    ...overrides,
  };
}

type FlatMenuAction = { label: string; disabled?: boolean };

function collectActions(entries: ReturnType<typeof buildPageContextMenuEntries>): FlatMenuAction[] {
  const result: FlatMenuAction[] = [];
  for (const entry of entries) {
    if (entry.type === 'item') {
      result.push({ label: entry.label, disabled: entry.disabled });
    } else if (entry.type === 'actions') {
      for (const item of entry.items) {
        result.push({ label: item.label, disabled: item.disabled });
      }
    } else if (entry.type === 'submenu') {
      result.push({ label: entry.label });
      result.push(...collectActions(entry.entries));
    }
  }
  return result;
}

function labels(entries: ReturnType<typeof buildPageContextMenuEntries>): string[] {
  return collectActions(entries).map((a) => a.label);
}

function findAction(
  entries: ReturnType<typeof buildPageContextMenuEntries>,
  label: string
): FlatMenuAction | undefined {
  return collectActions(entries).find((a) => a.label === label);
}

function tab(overrides: Partial<BrowserTabInfo> = {}): BrowserTabInfo {
  return {
    id: 1,
    url: 'https://example.com/page',
    title: 'Example',
    can_go_back: true,
    can_go_forward: false,
    is_loading: false,
    webview_label: 'browser-tab-1',
    ...overrides,
  };
}

describe('pageContextMenuPosition', () => {
  it('subtracts the window content origin from the absolute cursor position', () => {
    expect(
      pageContextMenuPosition(payload(), { x: 300, y: 300 }, { x: 240, y: 48 }, false)
    ).toEqual({ x: 200, y: 100 });
  });

  it('uses the same mapping in compact mode, where the page spans the window', () => {
    expect(
      pageContextMenuPosition(payload(), { x: 300, y: 300 }, { x: 240, y: 48 }, true)
    ).toEqual({ x: 200, y: 100 });
  });

  it('positions an iframe click from screen coordinates, not frame-local ones', () => {
    // Cursor 100px into the page content: window at 300, content at 240, so the
    // window-relative answer is 340 -- clientX alone (100) would be wrong.
    const iframeClick = payload({ screenX: 640, screenY: 448, clientX: 100, clientY: 100 });
    expect(pageContextMenuPosition(iframeClick, { x: 300, y: 300 }, { x: 240, y: 48 }, false))
      .toEqual({ x: 340, y: 148 });
  });

  it('falls back to client coordinates when the window origin is unavailable', () => {
    expect(pageContextMenuPosition(payload(), null, { x: 10, y: 20 }, false)).toEqual({
      x: 410,
      y: 320,
    });
  });

  it('falls back when screen coordinates are reported as zeros', () => {
    const fallback = payload({ screenX: 0, screenY: 0 });
    expect(
      pageContextMenuPosition(fallback, { x: 300, y: 300 }, null, true)
    ).toEqual({ x: 400, y: 300 });
  });

  it('falls back when screen coordinates are unavailable', () => {
    const fallback = payload({ screenX: NaN, screenY: NaN });
    expect(pageContextMenuPosition(fallback, { x: 300, y: 300 }, { x: 10, y: 20 }, false))
      .toEqual({ x: 410, y: 320 });
  });
});

describe('page context menu entries', () => {
  it('shows link actions only when a link was right-clicked', () => {
    const entries = buildPageContextMenuEntries(
      payload({ linkUrl: 'https://example.com/next' }),
      { canGoBack: false, canGoForward: false, isBookmarked: false, isInLibrary: false, isForceDark: false },
      noopActions
    );
    const text = labels(entries);
    expect(text).toContain('Open Link in New Tab');
    expect(text).toContain('Copy Link Address');
    expect(text).not.toContain('Open Image in New Tab');
    expect(text).not.toContain('Copy selection');
  });

  it('adds image and editable actions for the matching target', () => {
    const entries = buildPageContextMenuEntries(
      payload({
        imageUrl: 'https://example.com/pic.png',
        selectionText: 'hello world',
        isEditable: true,
      }),
      { canGoBack: true, canGoForward: true, isBookmarked: false, isInLibrary: false, isForceDark: false },
      noopActions
    );
    const text = labels(entries);
    expect(text).toContain('Open Image in New Tab');
    expect(text).toContain('Copy Image Address');
    expect(text).toContain('Search "hello world"');
    expect(text).toContain('Copy');
    expect(text).toContain('Cut');
    expect(text).toContain('Paste');
  });

  it('always exposes page-level actions with state-aware labels', () => {
    const entries = buildPageContextMenuEntries(
      payload(),
      { canGoBack: false, canGoForward: true, isBookmarked: true, isInLibrary: false, isForceDark: true },
      noopActions
    );
    const text = labels(entries);
    expect(text).toContain('Back');
    expect(text).toContain('Forward');
    expect(text).toContain('Reload');
    expect(text).toContain('Quick Actions');
    expect(text).toContain('Reload Without Cache');
    expect(text).toContain('Copy Page Address');
    expect(text).toContain('Remove from Bookmarks');
    expect(text).toContain('Add to Library');
    expect(text).toContain('Find in Page…');
    expect(text).toContain('Disable Force Dark Mode');
    expect(text).toContain('Print…');
    expect(text).toContain('Inspect Element');

    const back = findAction(entries, 'Back');
    expect(back?.disabled).toBe(true);
  });

  it('disables cut when nothing is selected', () => {
    const entries = buildPageContextMenuEntries(
      payload({ isEditable: true }),
      { canGoBack: false, canGoForward: false, isBookmarked: false, isInLibrary: false, isForceDark: false },
      noopActions
    );
    const cut = findAction(entries, 'Cut');
    expect(cut?.disabled).toBe(true);
  });

  it('shows a disabled library entry once the page is saved', () => {
    const entries = buildPageContextMenuEntries(
      payload(),
      { canGoBack: false, canGoForward: false, isBookmarked: false, isInLibrary: true, isForceDark: false },
      noopActions
    );
    const entry = findAction(entries, 'Already in Library');
    expect(entry?.disabled).toBe(true);
  });

  it('shortens a long selection so the label stays on one row', () => {
    expect(quoteSelection('a'.repeat(40))).toHaveLength(29);
    expect(quoteSelection('  deux   mots  ')).toBe('deux mots');
  });
});

describe('tab context menu entries', () => {
  it('exposes the tab lifecycle actions', () => {
    const entries = buildTabContextMenuEntries(
      {
        tab: tab(),
        isBookmarked: false,
        isInLibrary: false,
        hasOtherTabs: true,
        hasTabsToRight: true,
        canReload: true,
      },
      noopTabActions
    );
    const text = labels(entries);
    expect(text).toContain('Duplicate');
    expect(text).toContain('Reload');
    expect(text).toContain('Copy');
    expect(text).toContain('Copy Title');
    expect(text).toContain('Quick Actions');
    expect(text).toContain('Add to Library');
    expect(text).toContain('Close Multiple Tabs');
    expect(text).toContain('Close Other Tabs');
    expect(text).toContain('Close Tabs to the Right');
  });

  it('disables batch closes that would do nothing', () => {
    const entries = buildTabContextMenuEntries(
      {
        tab: tab(),
        isBookmarked: false,
        isInLibrary: false,
        hasOtherTabs: false,
        hasTabsToRight: false,
        canReload: true,
      },
      noopTabActions
    );
    for (const label of ['Close Other Tabs', 'Close Tabs to the Right']) {
      expect(findAction(entries, label)?.disabled).toBe(true);
    }
  });

  it('disables reload on internal pages and bookmarks on non-web URLs', () => {
    const entries = buildTabContextMenuEntries(
      {
        tab: tab({ url: 'about:preferences', title: 'Settings' }),
        isBookmarked: false,
        isInLibrary: false,
        hasOtherTabs: false,
        hasTabsToRight: false,
        canReload: false,
      },
      noopTabActions
    );
    for (const label of [
      'Reload',
      'Reload Without Cache',
      'Add to Bookmarks',
      'Add to Library',
    ]) {
      expect(findAction(entries, label)?.disabled).toBe(true);
    }
  });

  it('falls back to the hostname for an untitled tab', () => {
    expect(tabMenuTitle(tab({ title: 'New Tab' }))).toBe('example.com');
  });
});
