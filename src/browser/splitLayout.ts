import type { BrowserTabInfo, SplitLayout } from '../ui/browserBridge';
import { isInternalBrowserUrl } from './browserUtils';

export const SPLIT_DIVIDER_PX = 8;
export const SPLIT_PANE_HEADER_PX = 28;
export const SPLIT_MIN_RATIO = 0.2;
export const SPLIT_MAX_RATIO = 0.8;
export const SPLIT_STATE_STORAGE_KEY = 'grove_browser_split_state';

export interface SplitViewState {
  leftTabId: number;
  rightTabId: number;
  activePane: 0 | 1;
  /** Fraction (0.2..0.8) of available width allocated to the left pane. */
  ratio: number;
}

export interface PersistedSplitSession {
  leftUrl: string;
  rightUrl: string;
  activePane: 0 | 1;
  ratio: number;
}

export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0.5;
  return Math.min(SPLIT_MAX_RATIO, Math.max(SPLIT_MIN_RATIO, Math.round(ratio * 1000) / 1000));
}

/**
 * MVP rule: Split View only hosts live web pages (`http://` / `https://`),
 * never renderer-owned internal pages (`about:newtab`, `about:preferences`).
 */
export function isWebTabForSplit(tab?: Pick<BrowserTabInfo, 'url'> | null): boolean {
  if (!tab?.url) return false;
  if (isInternalBrowserUrl(tab.url) || tab.url === 'about:blank') return false;
  return /^https?:\/\//i.test(tab.url);
}

/**
 * Computes the two native `WKWebView` rects inside `container`, leaving room
 * for the `headerHeight` pane focus bar at the top and the draggable divider
 * in the middle.
 */
export function computeSplitPaneRects(
  container: { x: number; y: number; width: number; height: number },
  split: SplitViewState,
  headerHeight = SPLIT_PANE_HEADER_PX,
  dividerWidth = SPLIT_DIVIDER_PX
): SplitLayout {
  const ratio = clampSplitRatio(split.ratio);
  const usableWidth = Math.max(0, container.width - dividerWidth);
  const leftWidth = Math.round(usableWidth * ratio);
  const rightWidth = Math.max(0, usableWidth - leftWidth);
  const webY = container.y + headerHeight;
  const webHeight = Math.max(0, container.height - headerHeight);

  return {
    panes: [
      {
        tab_id: split.leftTabId,
        rect: {
          x: container.x,
          y: webY,
          width: leftWidth,
          height: webHeight,
        },
      },
      {
        tab_id: split.rightTabId,
        rect: {
          x: container.x + leftWidth + dividerWidth,
          y: webY,
          width: rightWidth,
          height: webHeight,
        },
      },
    ],
    active_pane: split.activePane,
  };
}

/**
 * Keeps Split View consistent when tabs close or navigate to internal pages.
 * Returns `null` (exiting Split View) if either pane is missing, duplicated,
 * or no longer a web page.
 */
export function reconcileSplitView(
  split: SplitViewState | null,
  tabs: BrowserTabInfo[]
): SplitViewState | null {
  if (!split) return null;
  if (split.leftTabId === split.rightTabId) return null;
  const left = tabs.find((t) => t.id === split.leftTabId);
  const right = tabs.find((t) => t.id === split.rightTabId);
  if (!isWebTabForSplit(left) || !isWebTabForSplit(right)) return null;
  return split;
}

/**
 * Hit-tests a pointer coordinate against the browser content box to decide
 * whether dropping a dragged tab should split into the left or right half.
 */
export function splitDropSideAt(
  container: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number
): 'left' | 'right' | null {
  if (container.width <= 0 || container.height <= 0) return null;
  const insideX = clientX >= container.left && clientX <= container.left + container.width;
  const insideY = clientY >= container.top && clientY <= container.top + container.height;
  if (!insideX || !insideY) return null;
  return clientX < container.left + container.width / 2 ? 'left' : 'right';
}

export function serializeSplitSession(
  split: SplitViewState | null,
  tabs: BrowserTabInfo[]
): string | null {
  const valid = reconcileSplitView(split, tabs);
  if (!valid) return null;
  const left = tabs.find((t) => t.id === valid.leftTabId);
  const right = tabs.find((t) => t.id === valid.rightTabId);
  if (!left || !right) return null;
  const payload: PersistedSplitSession = {
    leftUrl: left.url,
    rightUrl: right.url,
    activePane: valid.activePane,
    ratio: clampSplitRatio(valid.ratio),
  };
  return JSON.stringify(payload);
}

export function parseSplitSession(raw: string | null): PersistedSplitSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.leftUrl !== 'string' || typeof parsed.rightUrl !== 'string') return null;
    if (!/^https?:\/\//i.test(parsed.leftUrl) || !/^https?:\/\//i.test(parsed.rightUrl)) {
      return null;
    }
    return {
      leftUrl: parsed.leftUrl,
      rightUrl: parsed.rightUrl,
      activePane: parsed.activePane === 1 ? 1 : 0,
      ratio: clampSplitRatio(typeof parsed.ratio === 'number' ? parsed.ratio : 0.5),
    };
  } catch {
    return null;
  }
}

export function restoreSplitViewFromTabs(
  persisted: PersistedSplitSession | null,
  tabs: BrowserTabInfo[]
): SplitViewState | null {
  if (!persisted) return null;
  const left = tabs.find((t) => t.url === persisted.leftUrl && isWebTabForSplit(t));
  const right = tabs.find(
    (t) => t.id !== left?.id && t.url === persisted.rightUrl && isWebTabForSplit(t)
  );
  if (!left || !right) return null;
  return {
    leftTabId: left.id,
    rightTabId: right.id,
    activePane: persisted.activePane,
    ratio: clampSplitRatio(persisted.ratio),
  };
}
