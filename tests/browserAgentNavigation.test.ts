import { describe, it, expect, vi } from 'vitest';
import { detectRelevantCategories } from '../../src/renderer/src/lib/ai/tools';
import { browserTools, describeActiveBrowserTab } from '../../src/renderer/src/lib/ai/tools/browser';
import { searchGroveCliCommands, GROVE_CLI_COMMANDS } from '../../src/renderer/src/lib/groveCliCommands';

vi.mock('@tauri-apps/api/webviewWindow', () => ({
  WebviewWindow: {
    getByLabel: vi.fn().mockResolvedValue({ show: vi.fn(), setFocus: vi.fn() }),
  },
}));

describe('Browser Agent Navigation & Intent Detection', () => {
  it('detects web category for browsing and navigation queries', () => {
    const queries = [
      'navigue sur apple.com',
      'va sur github.com',
      'ouvre le site lemonde.fr',
      'visite https://news.ycombinator.com',
      'peux-tu ouvrir le navigateur sur google.com',
      'browse to doc.rust-lang.org',
      'consulte ce site https://tauri.app',
      'parcours mes likes sur X',
      'regarde mes signets sur Twitter',
      'extrais les tweets de ma timeline',
    ];

    for (const q of queries) {
      const categories = detectRelevantCategories(q);
      expect(categories, `Query "${q}" should detect category "web"`).not.toBeNull();
      expect(categories?.has('web'), `Query "${q}" must contain "web"`).toBe(true);
    }

    const browserUrlQuery = detectRelevantCategories(
      'ok niquel, tu peut ouvrir le browser a cette adresse ? : https://www.liquid.ai/blog/lfm3'
    );
    expect(browserUrlQuery?.has('web')).toBe(true);
    expect(browserUrlQuery?.has('system')).toBe(false);
  });

  it('exposes browser_navigate tool with correct category and signature', () => {
    const navTool = browserTools.find((t) => t.name === 'browser_navigate');
    expect(navTool).toBeDefined();
    expect(navTool?.category).toBe('web');
    expect(navTool?.promptLine).toContain('browser_navigate {"url": "https://..."}');
  });

  it('handles invalid or empty URLs gracefully in browser_navigate', async () => {
    const navTool = browserTools.find((t) => t.name === 'browser_navigate');
    expect(navTool).toBeDefined();
    if (!navTool) return;

    // Empty URL
    const res = await navTool.execute({ url: '' }, {} as any);
    expect(res).toContain('Error: Missing URL parameter.');
  });

  it('navigates the tab the backend reports as active, not the first one', async () => {
    const navTool = browserTools.find((t) => t.name === 'browser_navigate');
    expect(navTool).toBeDefined();
    if (!navTool) return;

    const navigate = vi.fn().mockResolvedValue(undefined);
    const getActiveTab = vi.fn().mockResolvedValue(42);
    const listTabs = vi
      .fn()
      .mockResolvedValue([{ id: 1, url: 'https://first.example' }, { id: 42 }]);
    const originalWindow = (globalThis as any).window;
    (globalThis as any).window = {
      grove: { browser: { navigate, getActiveTab, listTabs } },
    };
    try {
      const res = await navTool.execute({ url: 'example.com' }, {} as any);
      expect(navigate).toHaveBeenCalledWith(42, 'https://example.com');
      expect(res).toContain('Navigating');
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  it('returns the value produced by evalActive', async () => {
    const originalWindow = (globalThis as any).window;
    const evalActive = vi.fn().mockResolvedValue('Hello from the page');
    (globalThis as any).window = { grove: { browser: { evalActive } } };
    try {
      const readTool = browserTools.find((t) => t.name === 'browser_read_page');
      expect(readTool).toBeDefined();
      const res = await readTool!.execute({ selector: 'body' }, {} as any);
      expect(res).toBe('Hello from the page');
      expect(evalActive).toHaveBeenCalledOnce();
      expect(evalActive.mock.calls[0][0]).toContain("document.querySelector('body')");
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  it('auto-scrolls and deduplicates virtualized feed items in browser_extract_feed', async () => {
    const originalWindow = (globalThis as any).window;
    const evalActive = vi
      .fn()
      // Step 1 extract: tweets 1 & 2
      .mockResolvedValueOnce({
        pageUrl: 'https://x.com/stanley/likes',
        pageTitle: 'Posts liked by Stanley (@stanley) / X',
        atBottom: false,
        items: [
          {
            key: 'https://x.com/alice/status/1',
            author: 'Alice @alice',
            text: 'First liked tweet about Rust',
            time: '2026-10-20',
            url: 'https://x.com/alice/status/1',
          },
          {
            key: 'https://x.com/bob/status/2',
            author: 'Bob @bob',
            text: 'Second liked tweet about WebKit',
            time: '2026-10-19',
            url: 'https://x.com/bob/status/2',
          },
        ],
      })
      // Step 1 scroll
      .mockResolvedValueOnce(680)
      // Step 2 extract: virtualized DOM recycled tweet 1, kept tweet 2, added tweet 3
      .mockResolvedValueOnce({
        pageUrl: 'https://x.com/stanley/likes',
        pageTitle: 'Posts liked by Stanley (@stanley) / X',
        atBottom: false,
        items: [
          {
            key: 'https://x.com/bob/status/2',
            author: 'Bob @bob',
            text: 'Second liked tweet about WebKit',
            time: '2026-10-19',
            url: 'https://x.com/bob/status/2',
          },
          {
            key: 'https://x.com/carol/status/3',
            author: 'Carol @carol',
            text: 'Third liked tweet about Tauri',
            time: '2026-10-18',
            url: 'https://x.com/carol/status/3',
          },
        ],
      });

    (globalThis as any).window = { grove: { browser: { evalActive } } };
    try {
      const feedTool = browserTools.find((t) => t.name === 'browser_extract_feed');
      expect(feedTool).toBeDefined();
      const res = await feedTool!.execute({ limit: 3, steps: 4, delayMs: 0 }, {} as any);
      expect(res).toContain('Extracted 3 item(s) from "Posts liked by Stanley (@stanley) / X"');
      expect(res).toContain('1. **Alice @alice** (2026-10-20) — First liked tweet about Rust [https://x.com/alice/status/1]');
      expect(res).toContain('2. **Bob @bob** (2026-10-19) — Second liked tweet about WebKit [https://x.com/bob/status/2]');
      expect(res).toContain('3. **Carol @carol** (2026-10-18) — Third liked tweet about Tauri [https://x.com/carol/status/3]');
      // Stopped as soon as limit (3) was reached: 2 extracts + 1 scroll = 3 evalActive calls
      expect(evalActive).toHaveBeenCalledTimes(3);
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  it('describes the active browser tab for the system prompt', async () => {
    const originalWindow = (globalThis as any).window;
    (globalThis as any).window = {
      grove: {
        browser: {
          getActiveTab: vi.fn().mockResolvedValue(7),
          getTabState: vi
            .fn()
            .mockResolvedValue({ id: 7, url: 'https://x.com/i/history/likes', title: 'Historique / X' }),
        },
      },
    };
    try {
      const line = await describeActiveBrowserTab();
      expect(line).toContain('https://x.com/i/history/likes');
      expect(line).toContain('"Historique / X"');
      expect(line).toContain('do not navigate first');
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  it('returns an empty description when the browser is closed or has no tab', async () => {
    const originalWindow = (globalThis as any).window;
    (globalThis as any).window = {
      grove: { browser: { getActiveTab: vi.fn().mockResolvedValue(null), getTabState: vi.fn() } },
    };
    try {
      expect(await describeActiveBrowserTab()).toBe('');
      (globalThis as any).window = {
        grove: { browser: { getActiveTab: vi.fn().mockRejectedValue(new Error('no window')), getTabState: vi.fn() } },
      };
      expect(await describeActiveBrowserTab()).toBe('');
      (globalThis as any).window = {};
      expect(await describeActiveBrowserTab()).toBe('');
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });

  it('includes grove browser command in CLI definitions', () => {
    const browserCmd = GROVE_CLI_COMMANDS.find((c) => c.name === 'browser');
    expect(browserCmd).toBeDefined();
    expect(browserCmd?.syntax).toBe('grove browser [url]');
    expect(browserCmd?.terms).toContain('browser');
    expect(browserCmd?.terms).toContain('navigateur');

    const searchResults = searchGroveCliCommands('grove browser');
    expect(searchResults.some((r) => r.title === 'grove browser')).toBe(true);
  });

  it('exposes browser_screenshot, browser_console_logs, and browser_handoff tools', async () => {
    const screenshotTool = browserTools.find((t) => t.name === 'browser_screenshot');
    const logsTool = browserTools.find((t) => t.name === 'browser_console_logs');
    const handoffTool = browserTools.find((t) => t.name === 'browser_handoff');

    expect(screenshotTool).toBeDefined();
    expect(logsTool).toBeDefined();
    expect(handoffTool).toBeDefined();

    // Verify browser_handoff emits notification
    const originalWindow = (globalThis as any).window;
    const mockAddNotification = vi.fn().mockResolvedValue(undefined);
    (globalThis as any).window = {
      grove: {
        notifications: { add: mockAddNotification },
      },
    };

    try {
      const res = await handoffTool?.execute(
        { reason: 'Solve Cloudflare verification', instructions: 'Click the verify checkbox' },
        {} as any
      );
      expect(res).toContain('Human handoff initiated');
      expect(mockAddNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'agent_handoff',
          level: 'warning',
        })
      );
    } finally {
      (globalThis as any).window = originalWindow;
    }
  });
});
