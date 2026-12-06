import { describe, expect, it } from 'vitest';
import {
  BROWSER_SHORTCUTS,
  SHORTCUT_CATEGORIES,
  matchesShortcut,
  matchCombination,
  isTypingInInput,
  type ShortcutCategory,
  type BrowserShortcut,
} from '../../src/renderer/src/views/browser/browserShortcuts';

describe('Browser Shortcuts Registry', () => {
  it('contains unique IDs for all registered shortcuts', () => {
    const ids = BROWSER_SHORTCUTS.map((s) => s.id);
    const uniqueIds = new Set(ids);
    expect(uniqueIds.size).toBe(ids.length);
  });

  it('covers all defined shortcut categories', () => {
    const definedCategories = Object.keys(SHORTCUT_CATEGORIES) as ShortcutCategory[];
    const presentCategories = new Set(BROWSER_SHORTCUTS.map((s) => s.category));

    for (const cat of definedCategories) {
      expect(presentCategories.has(cat)).toBe(true);
    }
  });

  it('ensures every shortcut has a displayKey, title, and valid primaryKey', () => {
    for (const sc of BROWSER_SHORTCUTS) {
      expect(sc.id.length).toBeGreaterThan(0);
      expect(sc.title.length).toBeGreaterThan(0);
      expect(sc.displayKey.length).toBeGreaterThan(0);
      expect(sc.primaryKey).toBeDefined();
      expect(typeof sc.primaryKey.key).toBe('string');
      expect(sc.primaryKey.key.length).toBeGreaterThan(0);
    }
  });

  it('includes key Zen Browser inspired shortcuts', () => {
    const shortcutMap = new Map(BROWSER_SHORTCUTS.map((s) => [s.id, s]));

    // Tab Management
    expect(shortcutMap.get('new_tab')?.displayKey).toContain('⌘T');
    expect(shortcutMap.get('close_tab')?.displayKey).toContain('⌘W');
    expect(shortcutMap.get('restore_tab')?.displayKey).toContain('⌘⇧T');
    expect(shortcutMap.get('duplicate_tab')?.displayKey).toContain('⌘⇧D');
    expect(shortcutMap.get('select_last_tab')?.displayKey).toContain('⌘9');
    expect(shortcutMap.get('next_tab')?.displayKey).toContain('Ctrl+Tab');

    // Markdown & URL
    expect(shortcutMap.get('copy_url')?.displayKey).toContain('⌘⇧C');
    expect(shortcutMap.get('copy_url_markdown')?.displayKey).toContain('⌘⇧M');

    // Zoom
    expect(shortcutMap.get('zoom_in')?.displayKey).toContain('⌘+');
    expect(shortcutMap.get('zoom_out')?.displayKey).toContain('⌘-');
    expect(shortcutMap.get('reset_zoom')?.displayKey).toContain('⌘0');

    // Page operations & View
    expect(shortcutMap.get('toggle_compact_mode')?.displayKey).toContain('⌘⌥C');
    expect(shortcutMap.get('toggle_force_dark')?.displayKey).toContain('⌥⌘D');
    expect(shortcutMap.get('print_page')?.displayKey).toContain('⌘P');

    // Shortcuts help modal & tools
    expect(shortcutMap.get('shortcuts_help')?.displayKey).toContain('⌘/');
    expect(shortcutMap.get('bookmark_page')?.displayKey).toContain('⌘D');
    expect(shortcutMap.get('toggle_devtools')?.displayKey).toContain('⌥⌘I');
    expect(shortcutMap.has('toggle_ai')).toBe(false);

    // Floating quick search & sidebar toggle
    expect(shortcutMap.get('quick_search')?.displayKey).toBe('⌘K');
    expect(shortcutMap.get('toggle_sidebar')?.displayKey).toBe('⌘B');
    expect(shortcutMap.get('focus_search')?.displayKey).toBe('⌘L');

    // Single-window browser: ⌘N new_window shortcut must not be registered
    expect(shortcutMap.has('new_window')).toBe(false);
  });

  it('has no conflicting key combinations across shortcuts', () => {
    const seen = new Map<string, string>();
    for (const sc of BROWSER_SHORTCUTS) {
      const combos = [sc.primaryKey, ...(sc.aliases ?? [])];
      for (const c of combos) {
        const keySig = [
          c.meta ? 'M' : '',
          c.ctrl ? 'C' : '',
          c.alt ? 'A' : '',
          c.shift ? 'S' : '',
          c.code ?? c.key.toLowerCase(),
        ].join('+');
        const existing = seen.get(keySig);
        expect(
          existing,
          `Shortcut "${sc.id}" conflicts with "${existing}" on combination "${keySig}"`
        ).toBeUndefined();
        seen.set(keySig, sc.id);
      }
    }
  });
});

describe('Browser Shortcuts Key Matcher', () => {
  const findShortcut = (id: string): BrowserShortcut => {
    const sc = BROWSER_SHORTCUTS.find((s) => s.id === id);
    if (!sc) throw new Error(`Shortcut ${id} not found`);
    return sc;
  };

  it('matches simple Cmd+key shortcut (⌘T)', () => {
    const sc = findShortcut('new_tab');
    const evt = {
      key: 't',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evt, sc)).toBe(true);

    // Rejects if shift is pressed
    expect(
      matchesShortcut(
        { ...evt, shiftKey: true } as KeyboardEvent,
        sc
      )
    ).toBe(false);

    // Rejects if different key
    expect(
      matchesShortcut(
        { ...evt, key: 'w' } as KeyboardEvent,
        sc
      )
    ).toBe(false);
  });

  it('matches Cmd+Shift+key shortcut (⌘⇧T)', () => {
    const sc = findShortcut('restore_tab');
    const evt = {
      key: 't',
      metaKey: true,
      ctrlKey: false,
      shiftKey: true,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evt, sc)).toBe(true);

    // Rejects if shift is missing
    expect(
      matchesShortcut(
        { ...evt, shiftKey: false } as KeyboardEvent,
        sc
      )
    ).toBe(false);
  });

  it('matches Option/Alt shortcut (⌥⌘D)', () => {
    const sc = findShortcut('toggle_force_dark');
    const evt = {
      key: 'd',
      code: 'KeyD',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: true,
    } as KeyboardEvent;

    expect(matchesShortcut(evt, sc)).toBe(true);
  });

  it('matches cross-platform Ctrl modifiers on primary or aliases', () => {
    const newTab = findShortcut('new_tab');
    // Windows/Linux Ctrl+T
    const evtCtrl = {
      key: 't',
      metaKey: false,
      ctrlKey: true,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtCtrl, newTab)).toBe(true);
  });

  it('matches Tab cycling shortcuts (Ctrl+Tab, ⌘⇧])', () => {
    const nextTab = findShortcut('next_tab');
    const evtTab = {
      key: 'Tab',
      metaKey: false,
      ctrlKey: true,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtTab, nextTab)).toBe(true);

    // Alias ⌘⇧]
    const evtBracket = {
      key: ']',
      metaKey: true,
      ctrlKey: false,
      shiftKey: true,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtBracket, nextTab)).toBe(true);
  });

  it('matches Zoom in combinations (⌘+ or ⌘=)', () => {
    const zoomIn = findShortcut('zoom_in');
    const evtPlus = {
      key: '+',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    const evtEqual = {
      key: '=',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtPlus, zoomIn)).toBe(true);
    expect(matchesShortcut(evtEqual, zoomIn)).toBe(true);
  });

  it('matches Markdown Copy (⌘⇧M)', () => {
    const copyMd = findShortcut('copy_url_markdown');
    const evt = {
      key: 'm',
      metaKey: true,
      ctrlKey: false,
      shiftKey: true,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evt, copyMd)).toBe(true);
  });

  it('matches Shortcuts Help modal (⌘/ or ?)', () => {
    const help = findShortcut('shortcuts_help');
    const evtSlash = {
      key: '/',
      code: 'Slash',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtSlash, help)).toBe(true);

    const evtQuestion = {
      key: '?',
      metaKey: false,
      ctrlKey: false,
      shiftKey: true,
      altKey: false,
    } as KeyboardEvent;

    expect(matchesShortcut(evtQuestion, help)).toBe(true);
  });

  it('matches Compact Mode Zen toggle (⌘⌥C)', () => {
    const sc = findShortcut('toggle_compact_mode');
    const evt = {
      key: 'c',
      code: 'KeyC',
      metaKey: true,
      ctrlKey: false,
      shiftKey: false,
      altKey: true,
    } as KeyboardEvent;

    expect(matchesShortcut(evt, sc)).toBe(true);
  });
});

describe('Input Typing Detection', () => {
  it('identifies inputs, textareas, and selects', () => {
    const input = { tagName: 'INPUT' } as unknown as EventTarget;
    const textarea = { tagName: 'TEXTAREA' } as unknown as EventTarget;
    const select = { tagName: 'select' } as unknown as EventTarget;
    const div = { tagName: 'div' } as unknown as EventTarget;
    const button = { tagName: 'BUTTON' } as unknown as EventTarget;

    expect(isTypingInInput(input)).toBe(true);
    expect(isTypingInInput(textarea)).toBe(true);
    expect(isTypingInInput(select)).toBe(true);
    expect(isTypingInInput(div)).toBe(false);
    expect(isTypingInInput(button)).toBe(false);
    expect(isTypingInInput(null)).toBe(false);
  });

  it('identifies contentEditable elements and code editors', () => {
    const editableDiv = {
      tagName: 'div',
      isContentEditable: true,
    } as unknown as EventTarget;
    expect(isTypingInInput(editableDiv)).toBe(true);

    const cmEditorChild = {
      tagName: 'div',
      closest: (sel: string) => (sel === '.cm-editor' ? {} : null),
    } as unknown as EventTarget;
    expect(isTypingInInput(cmEditorChild)).toBe(true);
  });
});
