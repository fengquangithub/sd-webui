import React, { useEffect, useState } from 'react';

import { useShortcuts, DEFAULT_SHORTCUTS, type ShortcutConfig } from '../hooks/useShortcuts';

interface ShortcutsProviderProps {
  children: React.ReactNode;
}

/**
 * 快捷键上下文 Provider
 */
export const ShortcutsProvider: React.FC<ShortcutsProviderProps> = ({ children }) => {
  const { registerShortcuts, setEnabled } = useShortcuts();
  const [showHelp, setShowHelp] = useState(false);

  // 注册全局快捷键
  useEffect(() => {
    // 注册帮助快捷键 (?)
    const helpShortcut: ShortcutConfig = {
      key: '?',
      handler: () => setShowHelp((prev) => !prev),
      description: '打开快捷键帮助',
    };

    registerShortcuts([helpShortcut]);

    // 注册默认快捷键
    DEFAULT_SHORTCUTS.forEach((category: { shortcuts: any[] }) => {
      category.shortcuts.forEach((shortcut: any) => {
        registerShortcuts([shortcut]);
      });
    });
  }, [registerShortcuts]);

  // 根据焦点状态启用/禁用快捷键
  useEffect(() => {
    const handleFocusChange = () => {
      const activeElement = document.activeElement;
      const isInput =
        activeElement?.tagName === 'INPUT' ||
        activeElement?.tagName === 'TEXTAREA' ||
        activeElement?.tagName === 'SELECT' ||
        activeElement?.getAttribute('contenteditable') === 'true';

      setEnabled(!isInput);
    };

    document.addEventListener('focusin', handleFocusChange);
    document.addEventListener('focusout', handleFocusChange);

    return () => {
      document.removeEventListener('focusin', handleFocusChange);
      document.removeEventListener('focusout', handleFocusChange);
    };
  }, [setEnabled]);

  return <>{children}</>;
};

export default ShortcutsProvider;
