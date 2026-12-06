import React from 'react';
import { defineExtension } from '@grove/sdk';
import { BrowserView } from './browser/BrowserView';

export default defineExtension({
  id: 'browser',
  DashboardView: () => <BrowserView />,
  windows: {
    browser: () => <BrowserView />,
  },
});
