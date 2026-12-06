import { describe, expect, it, vi } from 'vitest';
import { browser } from '../../src/renderer/src/tauriBridge/browser';
import * as core from '@tauri-apps/api/core';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

describe('browser trackpad gestures bridge', () => {
  it('calls browser_set_swipe_gestures with swipeEnabled and default magnificationEnabled', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(undefined as never);

    await browser.setSwipeGestures(true);
    expect(invokeSpy).toHaveBeenCalledWith('browser_set_swipe_gestures', {
      swipeEnabled: true,
      magnificationEnabled: true,
    });

    await browser.setSwipeGestures(false, false);
    expect(invokeSpy).toHaveBeenCalledWith('browser_set_swipe_gestures', {
      swipeEnabled: false,
      magnificationEnabled: false,
    });

    await browser.setSwipeGestures(true, false);
    expect(invokeSpy).toHaveBeenCalledWith('browser_set_swipe_gestures', {
      swipeEnabled: true,
      magnificationEnabled: false,
    });
  });
});
