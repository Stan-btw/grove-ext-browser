import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

import * as core from '@tauri-apps/api/core';
import { browser, NEW_TAB_URL_EVENT, EXTERNAL_URL_EVENT } from '../../src/renderer/src/tauriBridge/browser';
import {
  formatHistoryClock,
  groupHistoryByDay,
  historyDayBucket,
  mergeSuggestions,
  stepSuggestionIndex,
} from '../../src/renderer/src/views/browser/browserUtils';

/** Unix seconds for a local wall-clock moment. */
const at = (year: number, month: number, day: number, hour = 12, minute = 0) =>
  Math.floor(new Date(year, month, day, hour, minute, 0).getTime() / 1000);

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const enFmt = (date: Date, options: Intl.DateTimeFormatOptions) =>
  capitalize(date.toLocaleDateString('en-US', options));

const NOW = new Date(2026, 2, 10, 9, 0, 0); // 10 March 2026, 09:00 local

describe('historyDayBucket', () => {
  it('labels the current day and the previous one literally', () => {
    expect(historyDayBucket(at(2026, 2, 10, 8), NOW).label).toBe('Today');
    // 23:50 the evening before is "Yesterday", not "Today", even though fewer than
    // 24 hours separate the two.
    expect(historyDayBucket(at(2026, 2, 9, 23, 50), NOW).label).toBe('Yesterday');
  });

  it('uses a weekday name within the current week', () => {
    const date = new Date(2026, 2, 7);
    expect(historyDayBucket(at(2026, 2, 7), NOW).label).toBe(
      enFmt(date, { weekday: 'long' })
    );
  });

  it('falls back to a full date beyond a week', () => {
    const date = new Date(2026, 1, 3);
    expect(historyDayBucket(at(2026, 1, 3), NOW).label).toBe(
      enFmt(date, { weekday: 'long', day: 'numeric', month: 'long' })
    );
  });

  it('appends the year for entries from another year', () => {
    const date = new Date(2025, 10, 4);
    const label = historyDayBucket(at(2025, 10, 4), NOW).label;
    expect(label).toBe(`${enFmt(date, { weekday: 'long', day: 'numeric', month: 'long' })} 2025`);
  });

  it('exposes a sortable local day key', () => {
    expect(historyDayBucket(at(2026, 2, 7, 23, 59), NOW).key).toBe('2026-03-07');
    expect(historyDayBucket(at(2026, 9, 1), NOW).key).toBe('2026-10-01');
  });

  it('always capitalises the label', () => {
    for (const moment of [
      at(2026, 2, 10),
      at(2026, 2, 9),
      at(2026, 2, 7),
      at(2026, 1, 3),
      at(2025, 10, 4),
    ]) {
      const { label } = historyDayBucket(moment, NOW);
      expect(label).toBe(capitalize(label));
    }
  });
});

describe('groupHistoryByDay', () => {
  const entry = (id: number, visited_at: number) => ({
    id,
    url: `https://example.com/${id}`,
    title: `Page ${id}`,
    visited_at,
    visit_count: 1,
  });

  it('opens one group per consecutive day', () => {
    const groups = groupHistoryByDay(
      [
        entry(1, at(2026, 2, 10, 18)),
        entry(2, at(2026, 2, 10, 9)),
        entry(3, at(2026, 2, 9, 20)),
      ],
      NOW
    );

    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday']);
    expect(groups[0].entries.map((e) => e.id)).toEqual([1, 2]);
    expect(groups[1].entries.map((e) => e.id)).toEqual([3]);
  });

  it('keeps the order the backend returned rather than re-sorting', () => {
    const groups = groupHistoryByDay(
      [entry(5, at(2026, 2, 10, 7)), entry(6, at(2026, 2, 10, 21))],
      NOW
    );
    expect(groups[0].entries.map((e) => e.id)).toEqual([5, 6]);
  });

  it('re-opens a day that reappears after a gap', () => {
    const groups = groupHistoryByDay(
      [entry(1, at(2026, 2, 10)), entry(2, at(2026, 2, 9)), entry(3, at(2026, 2, 10, 1))],
      NOW
    );
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.key)).toEqual(['2026-03-10', '2026-03-09', '2026-03-10']);
  });

  it('returns nothing for an empty list', () => {
    expect(groupHistoryByDay([], NOW)).toEqual([]);
  });

  it('gives every group a unique React key per day', () => {
    const groups = groupHistoryByDay(
      [entry(1, at(2026, 2, 10)), entry(2, at(2026, 2, 8)), entry(3, at(2025, 11, 30))],
      NOW
    );
    expect(new Set(groups.map((g) => g.key)).size).toBe(groups.length);
  });
});

describe('formatHistoryClock', () => {
  it('pads hours and minutes to two digits', () => {
    expect(formatHistoryClock(at(2026, 2, 10, 9, 5))).toBe('09:05');
    expect(formatHistoryClock(at(2026, 2, 10, 23, 59))).toBe('23:59');
    expect(formatHistoryClock(at(2026, 2, 10, 0, 0))).toBe('00:00');
  });
});

describe('history bridge', () => {
  it('defaults to the backend limit when none is given', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue([] as never);

    await browser.getHistory();

    expect(invokeSpy).toHaveBeenCalledWith('browser_get_history', { limit: null });
  });

  it('passes query and limit through to browser_search_history', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue([] as never);

    await browser.searchHistory('rust', 50);

    expect(invokeSpy).toHaveBeenCalledWith('browser_search_history', {
      query: 'rust',
      limit: 50,
    });
  });

  it('clears through browser_clear_history', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(undefined as never);

    await browser.clearHistory();

    expect(invokeSpy).toHaveBeenCalledWith('browser_clear_history');
  });
});

describe('omnibar suggestions', () => {
  const history = (...urls: string[]) => urls.map((url, i) => ({ url, title: `H${i}` }));
  const bookmarks = (...urls: string[]) => urls.map((url, i) => ({ url, title: `B${i}` }));

  it('lists history before bookmarks, since history is already newest-first', () => {
    const merged = mergeSuggestions(history('a', 'b'), bookmarks('c'));

    expect(merged.map((s) => s.url)).toEqual(['a', 'b', 'c']);
    expect(merged.map((s) => s.kind)).toEqual(['history', 'history', 'bookmark']);
  });

  it('drops a bookmark that is already a history hit', () => {
    const merged = mergeSuggestions(history('a', 'b'), bookmarks('b', 'c'));

    expect(merged.map((s) => s.url)).toEqual(['a', 'b', 'c']);
    expect(merged[1].kind).toBe('history');
  });

  it('stops at the limit', () => {
    const merged = mergeSuggestions(history('a', 'b', 'c'), bookmarks('d'), 3);

    expect(merged).toHaveLength(3);
    expect(merged.map((s) => s.url)).toEqual(['a', 'b', 'c']);
  });

  it('skips entries without a URL and falls back to the URL as title', () => {
    const merged = mergeSuggestions([{ url: '', title: 'x' }, { url: 'a', title: '' }], []);

    expect(merged).toEqual([{ url: 'a', title: 'a', kind: 'history' }]);
  });
});

describe('stepSuggestionIndex', () => {
  it('lands on the first row going down and the last one going up', () => {
    expect(stepSuggestionIndex(-1, 1, 5)).toBe(0);
    expect(stepSuggestionIndex(-1, -1, 5)).toBe(4);
  });

  it('wraps at both ends', () => {
    expect(stepSuggestionIndex(4, 1, 5)).toBe(0);
    expect(stepSuggestionIndex(0, -1, 5)).toBe(4);
  });

  it('returns -1 when there is nothing to highlight', () => {
    expect(stepSuggestionIndex(-1, 1, 0)).toBe(-1);
  });
});

describe('browser events', () => {
  it('names the new-tab event exactly as the Rust side does', () => {
    // `NEW_TAB_URL_EVENT` mirrors `browser::navigation::NEW_TAB_URL_EVENT`. A
    // typo here would silently drop every `target="_blank"` click.
    expect(NEW_TAB_URL_EVENT).toBe('browser://new-tab-url');
    expect(EXTERNAL_URL_EVENT).toBe('browser://external-url');
    expect(NEW_TAB_URL_EVENT).not.toBe(EXTERNAL_URL_EVENT);
  });
});
