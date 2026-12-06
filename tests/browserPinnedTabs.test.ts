import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

import * as core from '@tauri-apps/api/core';
import { browser, type BrowserTabInfo } from '../../src/renderer/src/tauriBridge/browser';
import {
  getTabSection,
  isProtectedTab,
  mergeRestoredTabs,
  moveTabAcrossSections,
  parsePersistedTabs,
  partitionTabs,
  serializeEssentials,
  serializeSessionTabs,
} from '../../src/renderer/src/views/browser/tabSections';
import { gridInsertionIndexAt } from '../../src/renderer/src/views/browser/useTabDrag';
import {
  BROWSER_SHORTCUTS,
  matchesShortcut,
} from '../../src/renderer/src/views/browser/browserShortcuts';
import {
  dispatchBrowserShortcut,
  type BrowserShortcutHandlers,
} from '../../src/renderer/src/views/browser/useBrowserShortcuts';
import {
  buildTabContextMenuEntries,
  type TabContextMenuActions,
} from '../../src/renderer/src/views/browser/components/TabContextMenu';

function mkTab(
  id: number,
  overrides: Partial<BrowserTabInfo> = {}
): BrowserTabInfo {
  return {
    id,
    url: `https://example.com/${id}`,
    title: `Tab ${id}`,
    can_go_back: false,
    can_go_forward: false,
    is_loading: false,
    webview_label: `browser-tab-${id}`,
    pinned: false,
    essential: false,
    ...overrides,
  };
}

describe('tabSections partitioning & helpers', () => {
  it('partitions tabs into essentials, pinned, normal and visual ordered list', () => {
    const tabs = [
      mkTab(1),
      mkTab(2, { pinned: true }),
      mkTab(3, { essential: true }),
      mkTab(4, { pinned: true }),
      mkTab(5, { essential: true }),
      mkTab(6),
    ];

    const result = partitionTabs(tabs);
    expect(result.essentials.map((t) => t.id)).toEqual([3, 5]);
    expect(result.pinned.map((t) => t.id)).toEqual([2, 4]);
    expect(result.normal.map((t) => t.id)).toEqual([1, 6]);
    expect(result.ordered.map((t) => t.id)).toEqual([3, 5, 2, 4, 1, 6]);
  });

  it('treats essential as highest precedence and protected', () => {
    const ess = mkTab(1, { pinned: true, essential: true });
    const pin = mkTab(2, { pinned: true });
    const norm = mkTab(3);

    expect(getTabSection(ess)).toBe('essential');
    expect(getTabSection(pin)).toBe('pinned');
    expect(getTabSection(norm)).toBe('normal');

    expect(isProtectedTab(ess)).toBe(true);
    expect(isProtectedTab(pin)).toBe(true);
    expect(isProtectedTab(norm)).toBe(false);
  });
});

describe('moveTabAcrossSections', () => {
  it('promotes a normal tab into Essentials at the chosen tile index', () => {
    const tabs = [
      mkTab(1, { essential: true }),
      mkTab(2, { pinned: true }),
      mkTab(3),
    ];

    const moved = moveTabAcrossSections(tabs, 3, 'essential', 0);
    expect(moved.changed).toBe(true);
    expect(moved.sectionChanged).toBe(true);
    expect(moved.essential).toBe(true);
    expect(moved.pinned).toBe(false);
    expect(moved.order).toEqual([3, 1, 2]);
  });

  it('demotes an essential tab into pinned or normal', () => {
    const tabs = [
      mkTab(1, { essential: true }),
      mkTab(2, { pinned: true }),
      mkTab(3),
    ];

    const toPinned = moveTabAcrossSections(tabs, 1, 'pinned', 1);
    expect(toPinned.changed).toBe(true);
    expect(toPinned.sectionChanged).toBe(true);
    expect(toPinned.pinned).toBe(true);
    expect(toPinned.essential).toBe(false);
    expect(toPinned.order).toEqual([2, 1, 3]);

    const toNormal = moveTabAcrossSections(tabs, 1, 'normal', 0);
    expect(toNormal.pinned).toBe(false);
    expect(toNormal.essential).toBe(false);
    expect(toNormal.order).toEqual([2, 1, 3]);
  });

  it('reorders within the same section and skips no-op drops', () => {
    const tabs = [
      mkTab(1, { pinned: true }),
      mkTab(2, { pinned: true }),
      mkTab(3, { pinned: true }),
    ];

    const noop = moveTabAcrossSections(tabs, 2, 'pinned', 1);
    expect(noop.changed).toBe(false);
    expect(noop.sectionChanged).toBe(false);

    const moved = moveTabAcrossSections(tabs, 3, 'pinned', 0);
    expect(moved.changed).toBe(true);
    expect(moved.sectionChanged).toBe(false);
    expect(moved.order).toEqual([3, 1, 2]);
  });
});

describe('gridInsertionIndexAt', () => {
  const tiles = [
    { left: 0, top: 0, width: 60, height: 40 },
    { left: 66, top: 0, width: 60, height: 40 },
    { left: 132, top: 0, width: 60, height: 40 },
    { left: 0, top: 46, width: 60, height: 40 },
  ];

  it('maps pointer coordinates in a 2D Essentials grid to the right slot', () => {
    expect(gridInsertionIndexAt(tiles, 10, 20)).toBe(0);
    expect(gridInsertionIndexAt(tiles, 50, 20)).toBe(1);
    expect(gridInsertionIndexAt(tiles, 110, 20)).toBe(2);
    expect(gridInsertionIndexAt(tiles, 180, 20)).toBe(3);
    expect(gridInsertionIndexAt(tiles, 10, 60)).toBe(3);
    expect(gridInsertionIndexAt(tiles, 50, 60)).toBe(4);
  });
});

describe('Option 2b persistence (Essentials survive closing)', () => {
  it('serializes essentials separately and keeps pinned/essential in session', () => {
    const tabs = [
      mkTab(1, { url: 'https://mail.example.com', title: 'Mail', essential: true }),
      mkTab(2, { url: 'https://docs.example.com', title: 'Docs', pinned: true }),
      mkTab(3, { url: 'about:newtab', title: 'Nouvel onglet' }),
      mkTab(4, { url: 'https://news.example.com', title: 'News' }),
    ];

    const essJson = serializeEssentials(tabs);
    expect(parsePersistedTabs(essJson)).toEqual([
      { url: 'https://mail.example.com', title: 'Mail', essential: true },
    ]);

    const sessJson = serializeSessionTabs(tabs);
    expect(parsePersistedTabs(sessJson)).toEqual([
      { url: 'https://mail.example.com', title: 'Mail', essential: true },
      { url: 'https://docs.example.com', title: 'Docs', pinned: true },
      { url: 'https://news.example.com', title: 'News' },
    ]);
  });

  it('restores essentials even when browserRestoreSession is disabled', () => {
    const essentials = [{ url: 'https://mail.example.com', title: 'Mail', essential: true }];
    const session = [
      { url: 'https://mail.example.com', title: 'Mail', essential: true },
      { url: 'https://docs.example.com', title: 'Docs', pinned: true },
      { url: 'https://news.example.com', title: 'News' },
    ];

    expect(mergeRestoredTabs(essentials, session, false)).toEqual([
      { url: 'https://mail.example.com', title: 'Mail', essential: true },
    ]);

    expect(mergeRestoredTabs(essentials, session, true)).toEqual([
      { url: 'https://mail.example.com', title: 'Mail', essential: true },
      { url: 'https://docs.example.com', title: 'Docs', pinned: true },
      { url: 'https://news.example.com', title: 'News' },
    ]);
  });
});

describe('pin bridge, shortcut ⌘⌥P, and context menu', () => {
  it('invokes browser_set_tab_pin and browser_create_tab with pin options', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(mkTab(1, { pinned: true }) as never);

    await browser.setTabPin(1, true, false, [1, 2]);
    expect(invokeSpy).toHaveBeenCalledWith('browser_set_tab_pin', {
      tabId: 1,
      pinned: true,
      essential: false,
      order: [1, 2],
    });

    await browser.createTab('https://mail.example.com', { essential: true });
    expect(invokeSpy).toHaveBeenCalledWith('browser_create_tab', {
      url: 'https://mail.example.com',
      essential: true,
    });
  });

  it('registers and dispatches ⌘⌥P (pin_tab)', () => {
    const sc = BROWSER_SHORTCUTS.find((s) => s.id === 'pin_tab');
    expect(sc?.displayKey).toBe('⌘⌥P');
    expect(
      matchesShortcut(
        { key: 'p', code: 'KeyP', metaKey: true, altKey: true, ctrlKey: false, shiftKey: false } as KeyboardEvent,
        sc!
      )
    ).toBe(true);

    const onTogglePinTab = vi.fn();
    const handled = dispatchBrowserShortcut('pin_tab', {
      onTogglePinTab,
    } as unknown as BrowserShortcutHandlers);
    expect(handled).toBe(true);
    expect(onTogglePinTab).toHaveBeenCalledTimes(1);
  });

  it('renders pin/essential actions and explicit close label for essential tabs', () => {
    const actions: TabContextMenuActions = {
      duplicate: () => {},
      togglePin: () => {},
      toggleEssential: () => {},
      reload: () => {},
      reloadSkipCache: () => {},
      copyUrl: () => {},
      copyTitle: () => {},
      toggleBookmark: () => {},
      close: () => {},
      closeOthers: () => {},
      closeToRight: () => {},
    };

    const essentialEntries = buildTabContextMenuEntries(
      {
        tab: mkTab(1, { essential: true }),
        isBookmarked: false,
        hasOtherTabs: false,
        hasTabsToRight: false,
        canReload: true,
      },
      actions
    );
    const labels = essentialEntries.flatMap((e) => (e.type === 'item' ? [e.label] : []));
    expect(labels).toContain('Move to Pinned');
    expect(labels).toContain('Remove from Essentials');
    expect(labels).toContain('Close Permanently');
  });
});
