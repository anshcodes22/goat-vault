import { loader } from '@monaco-editor/react';

// Serve Monaco assets from local /monaco/vs so the desktop app works 100% offline
loader.config({
  paths: {
    vs: '/monaco/vs',
  },
});
