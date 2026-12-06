import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

import * as core from '@tauri-apps/api/core';
import { browser, type BrowserTabInfo } from '../../src/renderer/src/tauriBridge/browser';
import {
  SPLIT_DIVIDER_PX,
  SPLIT_PANE_HEADER_PX,
  clampSplitRatio,
  computeSplitPaneRects,
  isWebTabForSplit,
  parseSplitSession,
  reconcileSplitView,
  restoreSplitViewFromTabs,
  serializeSplitSession,
  splitDropSideAt,
} from '../../src/renderer/src/views/browser/splitLayout';
import {
  buildTabContextMenuEntries,
  type TabContextMenuActions,
} from '../../src/renderer/src/views/browser/components/TabContextMenu';

function mkTab(id: number, url = `https://example.com/${id}`): BrowserTabInfo {
  return {
    id,
    url,
    title: `Tab ${id}`,
    can_go_back: false,
    can_go_forward: false,
    is_loading: false,
    webview_label: `browser-tab-${id}`,
    pinned: false,
    essential: false,
  };
}

describe('splitLayout geometry & MVP web-only rules', () => {
  it('allows only web pages (http/https) in Split View', () => {
    expect(isWebTabForSplit(mkTab(1, 'https://github.com'))).toBe(true);
    expect(isWebTabForSplit(mkTab(2, 'http://localhost:3000'))).toBe(true);
    expect(isWebTabForSplit(mkTab(3, 'about:newtab'))).toBe(false);
    expect(isWebTabForSplit(mkTab(4, 'about:preferences'))).toBe(false);
    expect(isWebTabForSplit(mkTab(5, 'about:blank'))).toBe(false);
  });

  it('computes 2 pane rects with header offset, divider gap, and clamped ratio', () => {
    const layout = computeSplitPaneRects(
      { x: 240, y: 48, width: 1008, height: 700 },
      { leftTabId: 1, rightTabId: 2, activePane: 1, ratio: 0.4 }
    );

    expect(layout.active_pane).toBe(1);
    expect(layout.panes).toHaveLength(2);
    expect(layout.panes[0]).toEqual({
      tab_id: 1,
      rect: {
        x: 240,
        y: 48 + SPLIT_PANE_HEADER_PX,
        width: 400,
        height: 700 - SPLIT_PANE_HEADER_PX,
      },
    });
    expect(layout.panes[1]).toEqual({
      tab_id: 2,
      rect: {
        x: 240 + 400 + SPLIT_DIVIDER_PX,
        y: 48 + SPLIT_PANE_HEADER_PX,
        width: 600,
        height: 700 - SPLIT_PANE_HEADER_PX,
      },
    });

    expect(clampSplitRatio(0.05)).toBe(0.2);
    expect(clampSplitRatio(0.95)).toBe(0.8);
  });

  it('exits Split View when a tab closes or navigates to an internal page', () => {
    const t1 = mkTab(1, 'https://a.example.com');
    const t2 = mkTab(2, 'https://b.example.com');
    const state = { leftTabId: 1, rightTabId: 2, activePane: 0 as const, ratio: 0.5 };

    expect(reconcileSplitView(state, [t1, t2])).toEqual(state);
    expect(reconcileSplitView(state, [t1])).toBeNull();
    expect(reconcileSplitView(state, [t1, mkTab(2, 'about:newtab')])).toBeNull();
    expect(reconcileSplitView({ ...state, rightTabId: 1 }, [t1, t2])).toBeNull();
  });

  it('hit-tests left and right drop halves of the content container', () => {
    const box = { left: 240, top: 48, width: 800, height: 600 };
    expect(splitDropSideAt(box, 100, 200)).toBeNull();
    expect(splitDropSideAt(box, 300, 200)).toBe('left');
    expect(splitDropSideAt(box, 700, 200)).toBe('right');
    expect(splitDropSideAt(box, 700, 10)).toBeNull();
  });
});

describe('splitLayout session persistence', () => {
  it('round-trips split state by URL and restores matching tabs', () => {
    const tabs = [
      mkTab(10, 'https://a.example.com'),
      mkTab(20, 'https://b.example.com'),
    ];
    const split = { leftTabId: 10, rightTabId: 20, activePane: 1 as const, ratio: 0.35 };

    const raw = serializeSplitSession(split, tabs);
    const parsed = parseSplitSession(raw);
    expect(parsed).toEqual({
      leftUrl: 'https://a.example.com',
      rightUrl: 'https://b.example.com',
      activePane: 1,
      ratio: 0.35,
    });

    // Simulate new tab IDs after browser restart
    const restartedTabs = [
      mkTab(101, 'https://a.example.com'),
      mkTab(102, 'https://b.example.com'),
    ];
    expect(restoreSplitViewFromTabs(parsed, restartedTabs)).toEqual({
      leftTabId: 101,
      rightTabId: 102,
      activePane: 1,
      ratio: 0.35,
    });
  });
});

describe('splitLayout bridge & context menu', () => {
  it('invokes browser_apply_tab_layout through browser.applyTabLayout', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(undefined as never);
    const layout = {
      panes: [
        { tab_id: 1, rect: { x: 240, y: 76, width: 400, height: 600 } },
        { tab_id: 2, rect: { x: 648, y: 76, width: 400, height: 600 } },
      ],
      active_pane: 0,
    };

    await browser.applyTabLayout(layout);
    expect(invokeSpy).toHaveBeenCalledWith('browser_apply_tab_layout', { layout });
  });

  it('shows open/exit split view entry in TabContextMenu', () => {
    const actions: TabContextMenuActions = {
      duplicate: () => {},
      toggleSplit: () => {},
      reload: () => {},
      reloadSkipCache: () => {},
      copyUrl: () => {},
      copyTitle: () => {},
      toggleBookmark: () => {},
      close: () => {},
      closeOthers: () => {},
      closeToRight: () => {},
    };

    const openEntries = buildTabContextMenuEntries(
      {
        tab: mkTab(2),
        isBookmarked: false,
        hasOtherTabs: true,
        hasTabsToRight: false,
        canReload: true,
        canSplit: true,
        isInSplit: false,
      },
      actions
    );
    expect(openEntries.some((e) => e.type === 'item' && e.label === 'Open in Split View')).toBe(
      true
    );

    const exitEntries = buildTabContextMenuEntries(
      {
        tab: mkTab(2),
        isBookmarked: false,
        hasOtherTabs: true,
        hasTabsToRight: false,
        canReload: true,
        canSplit: false,
        isInSplit: true,
      },
      actions
    );
    expect(exitEntries.some((e) => e.type === 'item' && e.label === 'Exit Split View')).toBe(
      true
    );
  });
});
