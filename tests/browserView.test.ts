import { describe, expect, it } from 'vitest';
import {
  extractDomain,
  formatDisplayUrl,
  isPreferencesUrl,
  isNewTabUrl,
  isInternalBrowserUrl,
  newTabUrl,
  internalPageTitle,
  isSecure,
  normalizeUrl,
  faviconHost,
  isCompactDismissInsideSidebar,
} from '../../src/renderer/src/views/browser/BrowserView';
import {
  parseNavProbe,
  resolveLiveNavigation,
  shouldPersistBrowserSession,
  shouldUseCompactLayout,
} from '../../src/renderer/src/views/browser/browserUtils';
import {
  responsiveSidebarWidth,
  responsiveCompactWidth,
  compactSidebarOverlayWidth,
  clampCompactSidebarWidth,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_TABS_MAX_WIDTH,
  COMPACT_SIDEBAR_CHROME,
  COMPACT_SIDEBAR_MIN_WIDTH,
  COMPACT_SIDEBAR_MAX_WIDTH,
} from '../../src/renderer/src/views/browser/browserUtils';

describe('BrowserView URL helpers', () => {
  it('normalizes naked domains into https URLs', () => {
    expect(normalizeUrl('github.com')).toBe('https://github.com');
    expect(normalizeUrl('sub.example.co.uk')).toBe('https://sub.example.co.uk');
  });

  it('keeps existing http/https protocols', () => {
    expect(normalizeUrl('https://example.com')).toBe('https://example.com');
    expect(normalizeUrl('http://localhost:3000')).toBe('http://localhost:3000');
  });

  it('converts queries with spaces into search URLs on the default engine', () => {
    // Defaults to DuckDuckGo: a fresh install should not report every search to
    // Google, and a caller that forgets to pass the configured engine must not
    // silently fall back to Google either.
    expect(normalizeUrl('what is rust')).toBe('https://duckduckgo.com/?q=what%20is%20rust');
  });

  it('still honours an explicitly configured engine', () => {
    expect(normalizeUrl('what is rust', 'google')).toBe(
      'https://www.google.com/search?q=what%20is%20rust'
    );
    expect(normalizeUrl('what is rust', 'kagi')).toBe('https://kagi.com/search?q=what%20is%20rust');
  });

  it('returns default fallback on empty query', () => {
    expect(normalizeUrl('')).toBe('https://duckduckgo.com');
    expect(normalizeUrl('   ')).toBe('https://duckduckgo.com');
    expect(normalizeUrl('', 'google', undefined, 'https://example.com')).toBe(
      'https://example.com'
    );
  });

  it('extracts clean domain without www prefix', () => {
    expect(extractDomain('https://www.google.com/search?q=test')).toBe('google.com');
    expect(extractDomain('https://github.com/Stan-btw/Grove')).toBe('github.com');
    expect(extractDomain('not a url')).toBe('not a url');
  });

  it('formats display URL with domain and path without protocol or www', () => {
    expect(formatDisplayUrl('https://www.github.com/Stan-btw/Grove')).toBe(
      'github.com/Stan-btw/Grove'
    );
    expect(formatDisplayUrl('https://example.com/')).toBe('example.com');
  });

  it('keeps query and fragment so different pages are distinguishable', () => {
    expect(formatDisplayUrl('https://example.com/search?q=rust&page=2#results')).toBe(
      'example.com/search?q=rust&page=2#results'
    );
  });

  it('detects secure protocol accurately', () => {
    expect(isSecure('https://example.com')).toBe(true);
    expect(isSecure('http://example.com')).toBe(false);
    expect(isSecure('invalid')).toBe(false);
  });

  it('supports DuckDuckGo, Bing, Brave, Ecosia, Kagi, Perplexity search engines', () => {
    expect(normalizeUrl('grove tauri', 'duckduckgo')).toBe(
      'https://duckduckgo.com/?q=grove%20tauri'
    );
    expect(normalizeUrl('grove tauri', 'bing')).toBe('https://www.bing.com/search?q=grove%20tauri');
    expect(normalizeUrl('grove tauri', 'brave')).toBe(
      'https://search.brave.com/search?q=grove%20tauri'
    );
    expect(normalizeUrl('grove tauri', 'ecosia')).toBe(
      'https://www.ecosia.org/search?q=grove%20tauri'
    );
    expect(normalizeUrl('grove tauri', 'kagi')).toBe('https://kagi.com/search?q=grove%20tauri');
    expect(normalizeUrl('grove tauri', 'perplexity')).toBe(
      'https://www.perplexity.ai/search?q=grove%20tauri'
    );
  });

  it('supports custom search engine templates', () => {
    expect(normalizeUrl('tauri app', 'custom', 'https://find.example.com/?search=%s')).toBe(
      'https://find.example.com/?search=tauri%20app'
    );
  });

  it('respects custom homepage on empty input', () => {
    expect(normalizeUrl('', 'google', '', 'https://duckduckgo.com')).toBe('https://duckduckgo.com');
    expect(normalizeUrl('   ', 'google', '', 'about:blank')).toBe('about:blank');
  });

  it('recognises local hosts, ports and IPv4 addresses', () => {
    expect(normalizeUrl('localhost:3000')).toBe('http://localhost:3000');
    expect(normalizeUrl('localhost:3000/app')).toBe('http://localhost:3000/app');
    expect(normalizeUrl('localhost')).toBe('http://localhost');
    expect(normalizeUrl('127.0.0.1:8080')).toBe('http://127.0.0.1:8080');
    expect(normalizeUrl('192.168.1.10')).toBe('http://192.168.1.10');
    expect(normalizeUrl('[::1]:3000')).toBe('http://[::1]:3000');
  });

  it('keeps sentences containing dots and spaces as searches', () => {
    expect(normalizeUrl('Bonjour. Comment ça va ?')).toBe(
      'https://duckduckgo.com/?q=Bonjour.%20Comment%20%C3%A7a%20va%20%3F'
    );
    expect(normalizeUrl('what.is this')).toBe(
      'https://duckduckgo.com/?q=what.is%20this'
    );
    // A dotted string whose last label is not a TLD stays a query.
    expect(normalizeUrl('version 1.2')).toBe(
      'https://duckduckgo.com/?q=version%201.2'
    );
  });

  it('preserves about:blank without forcing https', () => {
    expect(normalizeUrl('about:blank')).toBe('about:blank');
  });

  it('preserves and recognizes internal preferences URLs', () => {
    expect(normalizeUrl('about:preferences')).toBe('about:preferences');
    expect(normalizeUrl('about:settings')).toBe('about:settings');
    expect(isPreferencesUrl('about:preferences')).toBe(true);
    expect(isPreferencesUrl('about:settings')).toBe(true);
    expect(isPreferencesUrl('about:preferences?tab=privacy')).toBe(true);
    expect(isPreferencesUrl('about:settings#history')).toBe(true);
    expect(isPreferencesUrl('https://example.com')).toBe(false);
    expect(isPreferencesUrl('about:blank')).toBe(false);
    // A bare prefix must not turn an unrelated URL into the settings page.
    expect(isPreferencesUrl('about:preferences-foo')).toBe(false);
    expect(isPreferencesUrl('about:settingsx')).toBe(false);
  });

  it('exposes adblock and compact overlay methods on browser bridge interface', async () => {
    const { browser } = await import('../../src/renderer/src/tauriBridge/browser');
    expect(typeof browser.getAdblockState).toBe('function');
    expect(typeof browser.toggleAdblock).toBe('function');
    expect(typeof browser.getContentRules).toBe('function');
    expect(typeof browser.saveContentRules).toBe('function');
    expect(typeof browser.setCompactOverlay).toBe('function');
  });

  it('resolves the host to fetch a favicon from, with fallback on about:* and invalid URLs', () => {
    expect(faviconHost('https://github.com/Stan-btw')).toBe('github.com');
    expect(faviconHost('http://en.wikipedia.org/wiki/Rust')).toBe('en.wikipedia.org');
    expect(faviconHost('https://github.com:8443/a?b#c')).toBe('github.com');
    expect(faviconHost('about:blank')).toBeNull();
    expect(faviconHost('about:preferences')).toBeNull();
    expect(faviconHost('')).toBeNull();
    expect(faviconHost(undefined)).toBeNull();
    expect(faviconHost('not-a-valid-url')).toBeNull();
  });

  it('never routes favicon lookups through a third party', () => {
    // A regression guard: favicons used to resolve via
    // https://www.google.com/s2/favicons?domain=<host>, which reported every
    // visited domain to Google on every render.
    expect(faviconHost('https://github.com')).not.toMatch(/google|duckduckgo|bing/);
    expect(faviconHost('https://github.com')).not.toContain('://');
  });
});

describe('Live navigation probe', () => {
  it('accepts the object returned by browser_eval_active', () => {
    expect(parseNavProbe({ url: 'https://example.com/a', title: 'A' })).toEqual({
      url: 'https://example.com/a',
      title: 'A',
    });
  });

  it('accepts a JSON string from older builds', () => {
    expect(parseNavProbe('{"url":"https://example.com","title":"Example"}')).toEqual({
      url: 'https://example.com',
      title: 'Example',
    });
  });

  it('returns null for missing, malformed or URL-less payloads', () => {
    expect(parseNavProbe(null)).toBeNull();
    expect(parseNavProbe(undefined)).toBeNull();
    expect(parseNavProbe('not json')).toBeNull();
    expect(parseNavProbe({ title: 'No URL' })).toBeNull();
    expect(parseNavProbe({ url: '' })).toBeNull();
    expect(parseNavProbe({ url: 'https://example.com' })).toEqual({
      url: 'https://example.com',
      title: '',
    });
  });
});

describe('Live navigation resolution', () => {
  const oldUrl = 'https://old.example/page';
  const target = 'https://target.example/next';
  const at = 1_000;

  it('keeps the pending target while the probe still reports the old page', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: oldUrl,
        tabUrl: target,
        tabLoading: true,
        pending: { url: target, at },
        now: at + 200,
      })
    ).toEqual({ url: target, clearPending: false });
  });

  it('adopts the probe and clears the marker once the target commits', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: target,
        tabUrl: target,
        tabLoading: true,
        pending: { url: target, at },
        now: at + 400,
      })
    ).toEqual({ url: target, clearPending: true });
  });

  it('follows the live page when no navigation is pending (SPA)', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: target,
        tabUrl: oldUrl,
        tabLoading: false,
        pending: null,
      })
    ).toEqual({ url: target, clearPending: false });
  });

  it('settles on wherever the load ended (redirect or failure)', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: oldUrl,
        tabUrl: target,
        tabLoading: false,
        pending: { url: target, at },
        now: at + 400,
      })
    ).toEqual({ url: oldUrl, clearPending: true });
  });

  it('stops waiting after the timeout so a failed navigation cannot stick', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: oldUrl,
        tabUrl: target,
        tabLoading: true,
        pending: { url: target, at },
        now: at + 11_000,
      })
    ).toEqual({ url: oldUrl, clearPending: true });
  });

  it('falls back to the backend URL when the probe is unavailable', () => {
    expect(
      resolveLiveNavigation({
        probeUrl: null,
        tabUrl: target,
        tabLoading: false,
        pending: null,
      })
    ).toEqual({ url: target, clearPending: false });
  });
});

describe('Responsive sidebar width', () => {
  it('uses the design width on roomy windows', () => {
    expect(responsiveSidebarWidth(1200)).toBe(SIDEBAR_TABS_MAX_WIDTH);
    expect(responsiveSidebarWidth(1600)).toBe(SIDEBAR_TABS_MAX_WIDTH);
  });

  it('shrinks with the window instead of eating half the page', () => {
    expect(responsiveSidebarWidth(900)).toBeLessThan(SIDEBAR_TABS_MAX_WIDTH);
    expect(responsiveSidebarWidth(900)).toBeGreaterThanOrEqual(SIDEBAR_MIN_WIDTH);
  });

  it('never goes below the readable floor on the smallest allowed window', () => {
    expect(responsiveSidebarWidth(400)).toBe(SIDEBAR_MIN_WIDTH);
    expect(responsiveSidebarWidth(320)).toBe(SIDEBAR_MIN_WIDTH);
  });

  it('keeps the sidebar width identical when switching to compact mode', () => {
    for (const width of [320, 400, 800, 900, 1200, 1600]) {
      expect(responsiveCompactWidth(width)).toBe(responsiveSidebarWidth(width));
    }
    expect(responsiveCompactWidth(1200)).toBe(SIDEBAR_TABS_MAX_WIDTH);
    expect(responsiveCompactWidth(400)).toBe(SIDEBAR_MIN_WIDTH);
  });

  it('reserves the card margins when sizing the native compact overlay', () => {
    expect(compactSidebarOverlayWidth(1200)).toBe(
      SIDEBAR_TABS_MAX_WIDTH + COMPACT_SIDEBAR_CHROME
    );
    expect(compactSidebarOverlayWidth(400)).toBe(SIDEBAR_MIN_WIDTH + COMPACT_SIDEBAR_CHROME);
  });
});

describe('Compact mode click-outside dismiss', () => {
  // No DOM environment here (no jsdom dependency), so `closest` is stubbed to
  // assert which ancestor selector the helper probes and how it reads it.
  const stub = (matcher: string | null) =>
    ({
      closest: (sel: string) => (sel === matcher ? {} : null),
    }) as unknown as EventTarget;

  it('treats a target inside the tagged sidebar as inside', () => {
    expect(isCompactDismissInsideSidebar(stub('[data-browser-sidebar]'))).toBe(true);
  });

  it('treats a target outside the sidebar as outside', () => {
    expect(isCompactDismissInsideSidebar(stub(null))).toBe(false);
  });

  it('treats the collapsed hover strip as outside so it reveals instead of dismissing', () => {
    // The strip is a bare <aside> with no data-browser-sidebar, so the probe
    // finds nothing and the click must fall through to reveal, not dismiss.
    expect(isCompactDismissInsideSidebar(stub(null))).toBe(false);
  });

  it('handles null and non-element targets without throwing', () => {
    expect(isCompactDismissInsideSidebar(null)).toBe(false);
    // A bare EventTarget has no closest(); must not throw.
    expect(isCompactDismissInsideSidebar({} as unknown as EventTarget)).toBe(false);
  });
});

describe('Compact layout with renderer overlays', () => {
  it('keeps the compact chrome while the page is displayed', () => {
    expect(shouldUseCompactLayout(true, false)).toBe(true);
  });

  it('uses the standard layout for preferences and history', () => {
    expect(shouldUseCompactLayout(true, true)).toBe(false);
  });

  it('never turns standard mode into compact', () => {
    expect(shouldUseCompactLayout(false, false)).toBe(false);
    expect(shouldUseCompactLayout(false, true)).toBe(false);
  });
});

describe('Browser session persistence guard', () => {
  it('never writes before hydration, even when restore is enabled', () => {
    expect(shouldPersistBrowserSession(false, undefined)).toBe(false);
    expect(shouldPersistBrowserSession(false, true)).toBe(false);
  });

  it('writes after hydration unless the user disabled restore', () => {
    expect(shouldPersistBrowserSession(true, undefined)).toBe(true);
    expect(shouldPersistBrowserSession(true, true)).toBe(true);
    expect(shouldPersistBrowserSession(true, false)).toBe(false);
  });
});

describe('Compact sidebar resize bounds', () => {
  it('clamps custom widths within the allowed range', () => {
    expect(clampCompactSidebarWidth(120)).toBe(COMPACT_SIDEBAR_MIN_WIDTH);
    expect(clampCompactSidebarWidth(320.4)).toBe(320);
    expect(clampCompactSidebarWidth(900)).toBe(COMPACT_SIDEBAR_MAX_WIDTH);
  });

  it('uses custom width plus chrome when provided to compactSidebarOverlayWidth', () => {
    expect(compactSidebarOverlayWidth(1200, 340)).toBe(340 + COMPACT_SIDEBAR_CHROME);
    expect(compactSidebarOverlayWidth(1200, 100)).toBe(
      COMPACT_SIDEBAR_MIN_WIDTH + COMPACT_SIDEBAR_CHROME
    );
    expect(compactSidebarOverlayWidth(1200, null)).toBe(
      responsiveCompactWidth(1200) + COMPACT_SIDEBAR_CHROME
    );
  });
});

describe('New tab page helpers', () => {
  it('recognises the built-in home hub', () => {
    expect(isNewTabUrl('about:newtab')).toBe(true);
    expect(isNewTabUrl('about:home#top')).toBe(true);
    expect(isNewTabUrl('about:newtab?x=1')).toBe(true);
    expect(isNewTabUrl('about:blank')).toBe(false);
    expect(isNewTabUrl('about:newtab-foo')).toBe(false);
  });

  it('treats preferences and the home hub as internal pages', () => {
    expect(isInternalBrowserUrl('about:newtab')).toBe(true);
    expect(isInternalBrowserUrl('about:preferences')).toBe(true);
    expect(isInternalBrowserUrl('https://example.com')).toBe(false);
  });

  it('resolves the configured new-tab target', () => {
    expect(newTabUrl(null)).toBe('about:newtab');
    expect(newTabUrl({ browserNewTabPage: 'home' })).toBe('about:newtab');
    expect(newTabUrl({ browserNewTabPage: 'blank' })).toBe('about:blank');
    expect(
      newTabUrl({ browserNewTabPage: 'homepage', browserHomepage: 'https://example.com' })
    ).toBe('https://example.com');
  });

  it('gives internal pages a human title', () => {
    expect(internalPageTitle('about:newtab')).toBe('New Tab');
    expect(internalPageTitle('about:preferences')).toBe('Settings');
    expect(internalPageTitle('https://example.com')).toBe('');
  });
});
