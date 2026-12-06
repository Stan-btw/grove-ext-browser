/**
 * Host SDK — Extensible Browser action registry.
 *
 * Lives in `lib/extensions/` so that ANY extension (first-party or Marketplace)
 * can contribute actions to the Browser toolbar, page context menu, and tab
 * context menu without `views/browser/` importing or depending on other extensions.
 */

import type {
  BrowserAction,
  BrowserActionContext,
  BrowserActionSurface,
  BrowserActionTarget,
  GroveExtension,
} from '../types';

type RegistryListener = () => void;

const dynamicActions = new Map<string, BrowserAction>();
const listeners = new Set<RegistryListener>();
let version = 0;

function notifyListeners() {
  version += 1;
  listeners.forEach((listener) => listener());
}

export function registerBrowserAction(action: BrowserAction): () => void {
  dynamicActions.set(action.id, action);
  notifyListeners();
  return () => {
    if (dynamicActions.delete(action.id)) {
      notifyListeners();
    }
  };
}

export function registerBrowserActions(actions: readonly BrowserAction[]): () => void {
  for (const action of actions) {
    dynamicActions.set(action.id, action);
  }
  notifyListeners();
  return () => {
    let changed = false;
    for (const action of actions) {
      if (dynamicActions.delete(action.id)) {
        changed = true;
      }
    }
    if (changed) notifyListeners();
  };
}

export function unregisterBrowserAction(id: string): boolean {
  const removed = dynamicActions.delete(id);
  if (removed) notifyListeners();
  return removed;
}

export function subscribeBrowserActions(listener: RegistryListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getBrowserActionsRegistryVersion(): number {
  return version;
}

function isHttpUrl(url?: string | null): boolean {
  return Boolean(url && /^https?:\/\//i.test(url.trim()));
}

function matchesTarget(target: BrowserActionTarget, ctx: BrowserActionContext): boolean {
  switch (target) {
    case 'image':
      return isHttpUrl(ctx.imageUrl);
    case 'link':
      return isHttpUrl(ctx.linkUrl);
    case 'selection':
      return Boolean(ctx.selectionText && ctx.selectionText.trim().length > 0);
    case 'page':
    default:
      return isHttpUrl(ctx.url);
  }
}

export function matchesBrowserAction(
  action: BrowserAction,
  surface: BrowserActionSurface,
  ctx: BrowserActionContext
): boolean {
  if (!action.surfaces.includes(surface)) return false;

  if (action.isAvailable) {
    try {
      if (!action.isAvailable()) return false;
    } catch {
      return false;
    }
  }

  const matcher = action.match;
  const httpOnly = matcher?.httpOnly ?? true;
  const targets = matcher?.targets ?? ['page'];

  if (httpOnly && targets.includes('page') && targets.length === 1 && !isHttpUrl(ctx.url)) {
    return false;
  }

  if (!targets.some((t) => matchesTarget(t, ctx))) {
    return false;
  }

  if (action.when) {
    try {
      return Boolean(action.when(ctx));
    } catch {
      return false;
    }
  }

  return true;
}

export function resolveBrowserActionLabel(
  action: BrowserAction,
  ctx: BrowserActionContext
): string {
  const active = isBrowserActionActive(action, ctx);
  if (active && action.activeLabel) return action.activeLabel;
  return typeof action.label === 'function' ? action.label(ctx) : action.label;
}

export function isBrowserActionActive(
  action: BrowserAction,
  ctx: BrowserActionContext
): boolean {
  if (!action.isActive) return false;
  try {
    return Boolean(action.isActive(ctx));
  } catch {
    return false;
  }
}

export function resolveBrowserActions(
  surface: BrowserActionSurface,
  ctx: BrowserActionContext,
  opts?: {
    extensions?: readonly GroveExtension[];
    enabledExtensionIds?: ReadonlySet<string> | null;
    alwaysEnabledIds?: ReadonlySet<string>;
  }
): BrowserAction[] {
  const byId = new Map<string, BrowserAction>();

  if (opts?.extensions) {
    for (const ext of opts.extensions) {
      if (!ext.browserActions) continue;
      for (const action of ext.browserActions) {
        byId.set(action.id, action);
      }
    }
  }

  for (const action of dynamicActions.values()) {
    byId.set(action.id, action);
  }

  const enabledSet = opts?.enabledExtensionIds ?? null;
  const alwaysEnabled = opts?.alwaysEnabledIds;

  const matched = Array.from(byId.values()).filter((action) => {
    if (
      enabledSet &&
      !enabledSet.has(action.extensionId) &&
      !(alwaysEnabled && alwaysEnabled.has(action.extensionId))
    ) {
      return false;
    }
    return matchesBrowserAction(action, surface, ctx);
  });

  matched.sort((a, b) => {
    const prioDiff = (a.priority ?? 50) - (b.priority ?? 50);
    if (prioDiff !== 0) return prioDiff;
    return resolveBrowserActionLabel(a, ctx).localeCompare(
      resolveBrowserActionLabel(b, ctx),
      'fr'
    );
  });

  return matched;
}
