import type { BrowserAction } from '../types';
import { extractDomain } from './browserUtils';

export const NATIVE_BROWSER_ACTIONS: BrowserAction[] = [
  {
    id: 'browser.add-quicklink',
    extensionId: 'browser',
    label: 'Ajouter aux Quicklinks',
    description: 'Accéder à ce site directement depuis la barre de recherche Grove',
    icon: 'quicklink',
    surfaces: ['page-menu', 'tab-menu'],
    priority: 60,
    match: { targets: ['page'] },
    isAvailable: () => typeof window !== 'undefined' && Boolean(window.grove?.quicklinks?.add),
    run: async (ctx) => {
      try {
        await window.grove.quicklinks.add({
          name: ctx.title || extractDomain(ctx.url),
          url: ctx.url,
        });
        ctx.notify('Ajouté aux Quicklinks du Launcher');
      } catch {
        ctx.notify("Impossible d'ajouter aux Quicklinks");
      }
    },
  },
  {
    id: 'browser.share-airdrop',
    extensionId: 'browser',
    label: 'Partager (AirDrop…)',
    description: 'Partager ce lien via AirDrop ou le menu de partage macOS',
    icon: 'share',
    surfaces: ['page-menu', 'tab-menu'],
    priority: 70,
    match: { targets: ['page', 'link'] },
    isAvailable: () => typeof window !== 'undefined' && Boolean(window.grove?.remoteShare?.airdrop),
    run: async (ctx) => {
      const target = ctx.linkUrl && /^https?:\/\//i.test(ctx.linkUrl) ? ctx.linkUrl : ctx.url;
      try {
        await window.grove.remoteShare.airdrop(target, true);
      } catch {
        ctx.notify('Partage AirDrop indisponible');
      }
    },
  },
];
