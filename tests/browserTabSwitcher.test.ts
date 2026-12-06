import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { parseHTML } from 'linkedom';

const eventListeners = new Map<string, Set<(ev: { payload: unknown }) => void>>();

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async (eventName: string, handler: (ev: { payload: unknown }) => void) => {
    if (!eventListeners.has(eventName)) eventListeners.set(eventName, new Set());
    eventListeners.get(eventName)!.add(handler);
    return () => {
      eventListeners.get(eventName)?.delete(handler);
    };
  }),
  emit: vi.fn(async () => {}),
}));

import * as core from '@tauri-apps/api/core';
import {
  browser,
  TAB_SWITCHER_STATE_EVENT,
  TAB_SWITCHER_THUMBNAILS_EVENT,
  type TabSwitcherItem,
  type TabSwitcherStatePayload,
} from '../../src/renderer/src/tauriBridge/browser';
import { MODE_TITLES, WINDOW_MODES } from '../../src/renderer/src/tauriBridge/shared';
import { TabSwitcherView } from '../../src/renderer/src/features/tab-switcher/TabSwitcherView';

const sampleTabs: TabSwitcherItem[] = [
  {
    id: 1,
    url: 'https://github.com/grove',
    title: 'Grove Repo',
    domain: 'github.com',
    isActive: true,
    isLoading: false,
    pinned: false,
    essential: false,
    thumbnail: 'data:image/jpeg;base64,thumb1',
  },
  {
    id: 2,
    url: 'https://docs.rs/tauri',
    title: 'Tauri Docs',
    domain: 'docs.rs',
    isActive: false,
    isLoading: false,
    pinned: true,
    essential: false,
  },
  {
    id: 3,
    url: 'https://mail.example.com',
    title: 'Mail',
    domain: 'mail.example.com',
    isActive: false,
    isLoading: false,
    pinned: false,
    essential: true,
  },
];

function emitMockEvent(eventName: string, payload: unknown) {
  for (const fn of eventListeners.get(eventName) ?? []) {
    fn({ payload });
  }
}

describe('tab-switcher registration & bridge', () => {
  it('registers tab-switcher in WINDOW_MODES and MODE_TITLES', () => {
    expect(WINDOW_MODES.has('tab-switcher')).toBe(true);
    expect(MODE_TITLES['tab-switcher']).toBe('Tab Switcher');
  });

  it('invokes all tab_switcher_* Tauri commands through browser.tabSwitcher', async () => {
    const invokeSpy = vi.spyOn(core, 'invoke').mockResolvedValue(undefined as never);

    await browser.tabSwitcher.getState();
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_get_state');

    await browser.tabSwitcher.step(false);
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_step', { reverse: false });

    await browser.tabSwitcher.select(2);
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_select', { index: 2 });

    await browser.tabSwitcher.confirm(3);
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_confirm', { tabId: 3 });

    await browser.tabSwitcher.cancel();
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_cancel');

    await browser.tabSwitcher.closeTab(2);
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_close_tab', { tabId: 2 });

    await browser.tabSwitcher.togglePin(2);
    expect(invokeSpy).toHaveBeenCalledWith('tab_switcher_toggle_pin', { tabId: 2 });
  });
});

describe('TabSwitcherView HUD', () => {
  let root: Root | null = null;
  let container: HTMLElement | null = null;
  const switcherMock = {
    getState: vi.fn<() => Promise<TabSwitcherStatePayload>>(),
    step: vi.fn<(reverse: boolean) => Promise<void>>(),
    select: vi.fn<(index: number) => Promise<void>>(),
    confirm: vi.fn<(tabId?: number) => Promise<void>>(),
    cancel: vi.fn<() => Promise<void>>(),
    closeTab: vi.fn<(tabId: number) => Promise<void>>(),
    togglePin: vi.fn<(tabId: number) => Promise<void>>(),
  };

  beforeEach(() => {
    eventListeners.clear();
    Object.values(switcherMock).forEach((fn) => fn.mockReset());
    switcherMock.getState.mockResolvedValue({
      open: true,
      holdMode: true,
      tabs: sampleTabs,
      selectedIndex: 1,
    });
    switcherMock.step.mockResolvedValue(undefined);
    switcherMock.select.mockResolvedValue(undefined);
    switcherMock.confirm.mockResolvedValue(undefined);
    switcherMock.cancel.mockResolvedValue(undefined);
    switcherMock.closeTab.mockResolvedValue(undefined);
    switcherMock.togglePin.mockResolvedValue(undefined);

    const { window: domWindow, document: domDocument } = parseHTML(
      '<!doctype html><html><body><div id="root"></div></body></html>'
    );
    (globalThis as Record<string, unknown>).window = domWindow;
    (globalThis as Record<string, unknown>).document = domDocument;
    (globalThis as Record<string, unknown>).HTMLElement = domWindow.HTMLElement;
    (globalThis as Record<string, unknown>).KeyboardEvent = domWindow.KeyboardEvent;
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

    (domWindow as unknown as { matchMedia?: unknown }).matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    (domWindow as unknown as { grove: unknown }).grove = {
      settings: {
        get: vi.fn().mockResolvedValue({ theme: 'dark' }),
        onChanged: vi.fn(),
        offChanged: vi.fn(),
      },
      browser: {
        fetchFavicon: vi.fn().mockResolvedValue(null),
        tabSwitcher: switcherMock,
      },
    };

    container = domDocument.getElementById('root');
  });

  afterEach(async () => {
    if (root) {
      await act(async () => {
        root?.unmount();
      });
      root = null;
    }
  });

  it('renders thumbnails, fallback domain, badges, and hides close on Essentials', async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(React.createElement(TabSwitcherView));
    });

    const preview1 = document.querySelector('[data-testid="tab-switcher-preview-1"]');
    expect(preview1?.getAttribute('src')).toBe('data:image/jpeg;base64,thumb1');

    const fallback2 = document.querySelector('[data-testid="tab-switcher-fallback-2"]');
    expect(fallback2?.textContent).toContain('docs.rs');

    // Live thumbnail update replaces fallback with img
    await act(async () => {
      emitMockEvent(TAB_SWITCHER_THUMBNAILS_EVENT, { '2': 'data:image/jpeg;base64,live2' });
    });
    const preview2 = document.querySelector('[data-testid="tab-switcher-preview-2"]');
    expect(preview2?.getAttribute('src')).toBe('data:image/jpeg;base64,live2');

    // Close button exists on non-essential tab 2, but NOT on essential tab 3
    expect(document.querySelector('button[aria-label="Close Tauri Docs"]')).not.toBeNull();
    expect(document.querySelector('button[aria-label="Close Mail"]')).toBeNull();

    // Footer shows selected tab title
    expect(document.querySelector('[data-testid="tab-switcher-selected-title"]')?.textContent).toBe(
      'Tauri Docs'
    );
  });

  it('handles keyboard pin, close, Ctrl-release confirm, and Escape cancel', async () => {
    root = createRoot(container!);
    await act(async () => {
      root!.render(React.createElement(TabSwitcherView));
    });

    const dispatchKey = (type: 'keydown' | 'keyup', init: { key: string; code?: string }) => {
      const ev = new window.Event(type, { bubbles: true, cancelable: true });
      Object.assign(ev, init);
      window.dispatchEvent(ev);
    };

    await act(async () => {
      dispatchKey('keydown', { key: 'p', code: 'KeyP' });
      dispatchKey('keydown', { key: 'Backspace' });
      dispatchKey('keyup', { key: 'Control' });
      dispatchKey('keydown', { key: 'Escape' });
    });

    expect(switcherMock.togglePin).toHaveBeenCalledWith(2);
    expect(switcherMock.closeTab).toHaveBeenCalledWith(2);
    expect(switcherMock.confirm).toHaveBeenCalledWith(undefined);
    expect(switcherMock.cancel).toHaveBeenCalledTimes(1);

    // Essential tab at index 2 must NOT be closed via Backspace
    switcherMock.closeTab.mockClear();
    await act(async () => {
      emitMockEvent(TAB_SWITCHER_STATE_EVENT, {
        open: true,
        holdMode: true,
        tabs: sampleTabs,
        selectedIndex: 2,
      });
    });
    await act(async () => {
      dispatchKey('keydown', { key: 'Backspace' });
    });
    expect(switcherMock.closeTab).not.toHaveBeenCalled();
  });
});
