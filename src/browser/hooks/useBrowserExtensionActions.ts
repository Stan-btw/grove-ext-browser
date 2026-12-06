import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { REGISTERED_EXTENSIONS } from '../../ui/extensionRegistryStub';
import type {
  BrowserAction,
  BrowserActionContext,
  BrowserActionIcon as BrowserActionIconName,
  BrowserActionSurface,
} from '../../types';
import {
  getBrowserActionsRegistryVersion,
  isBrowserActionActive,
  registerBrowserActions,
  resolveBrowserActionLabel,
  resolveBrowserActions,
  subscribeBrowserActions,
} from '../../ui/browserActionsRegistry';
import { NATIVE_BROWSER_ACTIONS } from '../nativeBrowserActions';

const ALWAYS_ENABLED_EXTENSION_IDS = new Set<string>(['browser']);

let nativeRegistered = false;

export interface ResolvedToolbarAction {
  id: string;
  label: string;
  icon: BrowserActionIconName;
  active: boolean;
  onClick: () => void;
}

export function useBrowserExtensionActions() {
  if (!nativeRegistered) {
    nativeRegistered = true;
    registerBrowserActions(NATIVE_BROWSER_ACTIONS);
  }

  const registryVersion = useSyncExternalStore(
    subscribeBrowserActions,
    getBrowserActionsRegistryVersion,
    getBrowserActionsRegistryVersion
  );

  const [enabledExtensionIds, setEnabledExtensionIds] = useState<Set<string> | null>(null);
  const [stateTick, setStateTick] = useState(0);

  const bumpState = useCallback(() => setStateTick((t) => t + 1), []);

  useEffect(() => {
    let active = true;
    const loadEnabled = async () => {
      try {
        const list = await window.grove?.extensions?.list?.();
        if (!active || !Array.isArray(list)) return;
        const disabledInDisk = new Set<string>();
        const enabled = new Set<string>(['browser']);
        for (const ext of list) {
          if (ext.enabled) enabled.add(ext.id);
          else disabledInDisk.add(ext.id);
        }
        for (const ext of REGISTERED_EXTENSIONS) {
          if (!disabledInDisk.has(ext.id)) {
            enabled.add(ext.id);
          }
        }
        setEnabledExtensionIds(enabled);
      } catch {
        // Outside Tauri or before bridge init: fall back to `isAvailable()` checks.
      }
    };

    void loadEnabled();
    const onFocus = () => {
      void loadEnabled();
      bumpState();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('storage', bumpState);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('storage', bumpState);
    };
  }, [bumpState]);

  const getActionsFor = useCallback(
    (surface: BrowserActionSurface, ctx: BrowserActionContext): BrowserAction[] => {
      void registryVersion;
      void stateTick;
      return resolveBrowserActions(surface, ctx, {
        extensions: REGISTERED_EXTENSIONS,
        enabledExtensionIds,
        alwaysEnabledIds: ALWAYS_ENABLED_EXTENSION_IDS,
      });
    },
    [registryVersion, stateTick, enabledExtensionIds]
  );

  const getToolbarActions = useCallback(
    (ctx: BrowserActionContext): ResolvedToolbarAction[] => {
      const actions = getActionsFor('toolbar', ctx);
      return actions.map((action) => {
        const active = isBrowserActionActive(action, ctx);
        return {
          id: action.id,
          label: resolveBrowserActionLabel(action, ctx),
          icon: active && action.activeIcon ? action.activeIcon : action.icon,
          active,
          onClick: () => {
            void Promise.resolve(action.run(ctx)).finally(bumpState);
          },
        };
      });
    },
    [getActionsFor, bumpState]
  );

  return {
    getActionsFor,
    getToolbarActions,
    refreshActionStates: bumpState,
  };
}
