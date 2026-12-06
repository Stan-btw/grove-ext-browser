import type { BrowserTabInfo } from '../ui/browserBridge';
import { isInternalBrowserUrl } from './browserUtils';

export type TabSection = 'essential' | 'pinned' | 'normal';

export const SESSION_TABS_STORAGE_KEY = 'grove_browser_session_tabs';
export const ESSENTIALS_STORAGE_KEY = 'grove_browser_essentials';

export interface PersistedTabRecord {
  url: string;
  title?: string;
  pinned?: boolean;
  essential?: boolean;
}

export function getTabSection(
  tab: Pick<BrowserTabInfo, 'pinned' | 'essential'>
): TabSection {
  if (tab.essential) return 'essential';
  if (tab.pinned) return 'pinned';
  return 'normal';
}

export function flagsForSection(section: TabSection): {
  pinned: boolean;
  essential: boolean;
} {
  if (section === 'essential') return { pinned: false, essential: true };
  if (section === 'pinned') return { pinned: true, essential: false };
  return { pinned: false, essential: false };
}

export function isProtectedTab(
  tab: Pick<BrowserTabInfo, 'pinned' | 'essential'>
): boolean {
  return Boolean(tab.essential || tab.pinned);
}

export interface PartitionedTabs<T> {
  essentials: T[];
  pinned: T[];
  normal: T[];
  /** Visual top-to-bottom order: essentials, then pinned, then normal. */
  ordered: T[];
}

export function partitionTabs<
  T extends Pick<BrowserTabInfo, 'pinned' | 'essential'>,
>(tabs: T[]): PartitionedTabs<T> {
  const essentials: T[] = [];
  const pinned: T[] = [];
  const normal: T[] = [];

  for (const tab of tabs) {
    const section = getTabSection(tab as any);
    if (section === 'essential') essentials.push(tab);
    else if (section === 'pinned') pinned.push(tab);
    else normal.push(tab);
  }

  return {
    essentials,
    pinned,
    normal,
    ordered: [...essentials, ...pinned, ...normal],
  };
}

export interface CrossSectionMoveResult<T> {
  tabs: T[];
  order: number[];
  pinned: boolean;
  essential: boolean;
  sectionChanged: boolean;
  changed: boolean;
}

/**
 * Moves `tabId` into `targetSection` at `insertionIndex` (counted on the
 * target section before lifting the tab). Keeps sections stably partitioned.
 */
export function moveTabAcrossSections<
  T extends { id: number; pinned?: boolean; essential?: boolean },
>(
  tabs: T[],
  tabId: number,
  targetSection: TabSection,
  insertionIndex: number
): CrossSectionMoveResult<T> {
  const current = tabs.find((t) => t.id === tabId);
  if (!current) {
    return {
      tabs,
      order: tabs.map((t) => t.id),
      pinned: false,
      essential: false,
      sectionChanged: false,
      changed: false,
    };
  }

  const sourceSection = getTabSection(current as any);
  const { pinned, essential } = flagsForSection(targetSection);
  const sectionChanged = sourceSection !== targetSection;

  const buckets: Record<TabSection, T[]> = {
    essential: [],
    pinned: [],
    normal: [],
  };
  for (const tab of tabs) {
    buckets[getTabSection(tab as any)].push(tab);
  }

  const sourceBucket = buckets[sourceSection];
  const fromIndex = sourceBucket.findIndex((t) => t.id === tabId);
  const updatedTab: T = sectionChanged
    ? { ...current, pinned, essential }
    : current;

  if (!sectionChanged) {
    const rest = sourceBucket.slice();
    rest.splice(fromIndex, 1);
    const adjusted = insertionIndex > fromIndex ? insertionIndex - 1 : insertionIndex;
    const clamped = Math.max(0, Math.min(rest.length, adjusted));
    if (clamped === fromIndex) {
      return {
        tabs,
        order: tabs.map((t) => t.id),
        pinned,
        essential,
        sectionChanged: false,
        changed: false,
      };
    }
    rest.splice(clamped, 0, updatedTab);
    buckets[sourceSection] = rest;
  } else {
    sourceBucket.splice(fromIndex, 1);
    const targetBucket = buckets[targetSection];
    const clamped = Math.max(0, Math.min(targetBucket.length, insertionIndex));
    targetBucket.splice(clamped, 0, updatedTab);
  }

  const nextTabs = [...buckets.essential, ...buckets.pinned, ...buckets.normal];
  return {
    tabs: nextTabs,
    order: nextTabs.map((t) => t.id),
    pinned,
    essential,
    sectionChanged,
    changed: true,
  };
}

function isPersistableUrl(url: unknown): url is string {
  return (
    typeof url === 'string' &&
    url.length > 0 &&
    !isInternalBrowserUrl(url) &&
    url !== 'about:blank'
  );
}

export function serializeSessionTabs(tabs: BrowserTabInfo[]): string | null {
  const seen = new Set<string>();
  const records: PersistedTabRecord[] = [];

  for (const tab of partitionTabs(tabs).ordered) {
    if (!isPersistableUrl(tab.url) || seen.has(tab.url)) continue;
    seen.add(tab.url);
    const record: PersistedTabRecord = { url: tab.url, title: tab.title };
    if (tab.essential) record.essential = true;
    else if (tab.pinned) record.pinned = true;
    records.push(record);
  }

  return records.length > 0 ? JSON.stringify(records) : null;
}

export function serializeEssentials(tabs: BrowserTabInfo[]): string | null {
  const seen = new Set<string>();
  const records: PersistedTabRecord[] = [];

  for (const tab of tabs) {
    if (!tab.essential) continue;
    if (!isPersistableUrl(tab.url) || seen.has(tab.url)) continue;
    seen.add(tab.url);
    records.push({ url: tab.url, title: tab.title, essential: true });
  }

  return records.length > 0 ? JSON.stringify(records) : null;
}

export function parsePersistedTabs(raw: string | null): PersistedTabRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: PersistedTabRecord[] = [];
    for (const item of parsed) {
      if (!item || !isPersistableUrl(item.url) || seen.has(item.url)) continue;
      seen.add(item.url);
      const essential = Boolean(item.essential);
      const pinned = essential ? false : Boolean(item.pinned);
      out.push({
        url: item.url,
        ...(typeof item.title === 'string' ? { title: item.title } : {}),
        ...(pinned ? { pinned: true } : {}),
        ...(essential ? { essential: true } : {}),
      });
    }
    return out;
  } catch {
    return [];
  }
}

/**
 * Combines persistent Essentials (which always survive closing — Option 2b)
 * with the optional saved session tabs, deduplicated by URL and partitioned
 * into `[essentials, pinned, normal]`.
 */
export function mergeRestoredTabs(
  essentials: PersistedTabRecord[],
  sessionTabs: PersistedTabRecord[],
  restoreSession: boolean
): PersistedTabRecord[] {
  const seen = new Set<string>();
  const merged: PersistedTabRecord[] = [];

  for (const item of essentials) {
    if (!isPersistableUrl(item.url) || seen.has(item.url)) continue;
    seen.add(item.url);
    merged.push({ url: item.url, title: item.title, essential: true });
  }

  if (restoreSession) {
    for (const item of sessionTabs) {
      if (!isPersistableUrl(item.url) || seen.has(item.url)) continue;
      seen.add(item.url);
      const essential = Boolean(item.essential);
      const pinned = essential ? false : Boolean(item.pinned);
      merged.push({
        url: item.url,
        title: item.title,
        ...(pinned ? { pinned: true } : {}),
        ...(essential ? { essential: true } : {}),
      });
    }
  }

  return partitionTabs(merged as any).ordered as any;
}
