import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

import * as core from '@tauri-apps/api/core';
import { browser } from '../../src/renderer/src/tauriBridge/browser';
import {
  insertionIndexAt,
  moveTabToInsertion,
} from '../../src/renderer/src/views/browser/browserUtils';

const tabs = (...ids: number[]) => ids.map((id) => ({ id }));
const ids = (list: Array<{ id: number }>) => list.map((t) => t.id);

describe('moveTabToInsertion', () => {
  it('drops a tab into a slot below its own position', () => {
    // Slot 3 sits before id 4; once id 1 is lifted out the slot collapses to
    // index 2, so id 1 lands between 3 and 4.
    expect(ids(moveTabToInsertion(tabs(1, 2, 3, 4), 1, 3))).toEqual([2, 3, 1, 4]);
  });

  it('drops a tab into a slot above its own position', () => {
    expect(ids(moveTabToInsertion(tabs(1, 2, 3, 4), 4, 0))).toEqual([4, 1, 2, 3]);
  });

  it('moves to the very end', () => {
    expect(ids(moveTabToInsertion(tabs(1, 2, 3), 1, 3))).toEqual([2, 3, 1]);
  });

  it('treats a drop on either edge of the dragged tab as no movement', () => {
    const source = tabs(1, 2, 3);
    expect(moveTabToInsertion(source, 2, 1)).toBe(source);
    expect(moveTabToInsertion(source, 2, 2)).toBe(source);
    expect(ids(source)).toEqual([1, 2, 3]);
  });

  it('ignores an unknown tab id', () => {
    const source = tabs(1, 2, 3);
    expect(moveTabToInsertion(source, 99, 0)).toBe(source);
  });

  it('clamps out-of-range slots instead of dropping the tab', () => {
    expect(ids(moveTabToInsertion(tabs(1, 2, 3), 1, 99))).toEqual([2, 3, 1]);
    expect(ids(moveTabToInsertion(tabs(1, 2, 3), 3, -5))).toEqual([3, 1, 2]);
  });

  it('preserves the tab count and every tab across a move', () => {
    const moved = moveTabToInsertion(tabs(1, 2, 3, 4, 5), 4, 1);
    expect(moved).toHaveLength(5);
    expect([...ids(moved)].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('insertionIndexAt', () => {
  const rows = [
    { top: 0, height: 40 },
    { top: 44, height: 40 },
  ];

  it('returns the slot a pointer sits in, using row midpoints', () => {
    expect(insertionIndexAt(rows, 10)).toBe(0);
    expect(insertionIndexAt(rows, 19)).toBe(0);
    expect(insertionIndexAt(rows, 21)).toBe(1);
    expect(insertionIndexAt(rows, 70)).toBe(2);
  });

  it('clamps to the list bounds', () => {
    expect(insertionIndexAt(rows, -100)).toBe(0);
    expect(insertionIndexAt(rows, 5000)).toBe(2);
  });

  it('handles an empty list', () => {
    expect(insertionIndexAt([], 42)).toBe(0);
  });
});

describe('tab reorder bridge', () => {
  it('sends the full order to browser_reorder_tabs', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue([3, 1, 2] as never);

    await browser.reorderTabs([3, 1, 2]);

    expect(invokeSpy).toHaveBeenCalledWith('browser_reorder_tabs', { order: [3, 1, 2] });
  });
});

describe('overlay mode bridge', () => {
  it('raises and lowers the renderer through browser_set_overlay_mode', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(undefined as never);

    await browser.setOverlayMode(true);
    await browser.setOverlayMode(false);

    expect(invokeSpy).toHaveBeenCalledWith('browser_set_overlay_mode', { enabled: true });
    expect(invokeSpy).toHaveBeenCalledWith('browser_set_overlay_mode', { enabled: false });
  });
});
