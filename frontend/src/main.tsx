import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './index.css';
import { AppRouter } from './app/router.tsx';
import { ShortcutsProvider } from './shared/components/ShortcutsProvider';
import { initializeSettings } from './shared/stores/settingsStore';

// 初始化全局设置
initializeSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ShortcutsProvider>
      <AppRouter />
    </ShortcutsProvider>
  </StrictMode>,
);
