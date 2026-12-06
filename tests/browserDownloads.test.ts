import { describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn().mockResolvedValue([]),
}));

import * as core from '@tauri-apps/api/core';
import { browser, DOWNLOADS_CHANGED_EVENT } from '../../src/renderer/src/tauriBridge/browser';

describe('browser downloads bridge', () => {
  it('exposes the event the backend emits when a download changes', () => {
    expect(DOWNLOADS_CHANGED_EVENT).toBe('browser://downloads-changed');
  });

  it('requests recent downloads with an optional limit', async () => {
    const invoke = vi.mocked(core.invoke);
    await browser.getDownloads(5);
    expect(invoke).toHaveBeenCalledWith('browser_get_downloads', { limit: 5 });
    await browser.getDownloads();
    expect(invoke).toHaveBeenCalledWith('browser_get_downloads', { limit: null });
  });

  it('opens, reveals and clears through their commands', async () => {
    const invoke = vi.mocked(core.invoke);
    await browser.openDownload(12);
    expect(invoke).toHaveBeenCalledWith('browser_open_download', { id: 12 });
    await browser.revealDownload(12);
    expect(invoke).toHaveBeenCalledWith('browser_reveal_download', { id: 12 });
    await browser.clearDownloads();
    expect(invoke).toHaveBeenCalledWith('browser_clear_downloads');
  });
});
