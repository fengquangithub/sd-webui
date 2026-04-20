import { useEffect, useCallback, useRef } from 'react';

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  handler: (e: KeyboardEvent) => void;
  description?: string;
  preventDefault?: boolean;
}

export interface ShortcutCategory {
  name: string;
  shortcuts: ShortcutConfig[];
}

/**
 * 全局快捷键管理 Hook
 */
export function useShortcuts() {
  const shortcutsRef = useRef<ShortcutConfig[]>([]);
  const enabledRef = useRef(true);

  // 注册快捷键
  const registerShortcut = useCallback((config: ShortcutConfig) => {
    shortcutsRef.current.push(config);

    return () => {
      shortcutsRef.current = shortcutsRef.current.filter((s) => s !== config);
    };
  }, []);

  // 批量注册快捷键
  const registerShortcuts = useCallback(
    (configs: ShortcutConfig[]) => {
      configs.forEach((config) => registerShortcut(config));
    },
    [registerShortcut],
  );

  // 启用/禁用快捷键
  const setEnabled = useCallback((enabled: boolean) => {
    enabledRef.current = enabled;
  }, []);

  // 检查是否在输入框中
  const isInputFocused = useCallback(() => {
    const activeElement = document.activeElement;
    return (
      activeElement?.tagName === 'INPUT' ||
      activeElement?.tagName === 'TEXTAREA' ||
      activeElement?.tagName === 'SELECT' ||
      activeElement?.getAttribute('contenteditable') === 'true'
    );
  }, []);

  // 键盘事件处理
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 如果快捷键被禁用，跳过
      if (!enabledRef.current) {return;}

      // 如果在输入框中，跳过普通快捷键（但保留 Ctrl/Cmd 组合键）
      if (isInputFocused() && !e.ctrlKey && !e.metaKey && !e.altKey) {
        return;
      }

      // 查找匹配的快捷键
      const matched = shortcutsRef.current.find((shortcut) => {
        // 检查主键
        if (e.key.toLowerCase() !== shortcut.key.toLowerCase()) {
          return false;
        }

        // 检查修饰键
        if ((shortcut.ctrl || false) !== (e.ctrlKey || e.metaKey)) {
          return false;
        }
        if ((shortcut.shift || false) !== e.shiftKey) {
          return false;
        }
        if ((shortcut.alt || false) !== e.altKey) {
          return false;
        }

        return true;
      });

      // 执行匹配的快捷键
      if (matched) {
        if (matched.preventDefault !== false) {
          e.preventDefault();
        }
        matched.handler(e);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return {
    registerShortcut,
    registerShortcuts,
    setEnabled,
  };
}

/**
 * 默认快捷键配置
 */
export const DEFAULT_SHORTCUTS: ShortcutCategory[] = [
  {
    name: '生成控制',
    shortcuts: [
      {
        key: 'Enter',
        ctrl: true,
        handler: () => console.log('开始生成'),
        description: '开始生成',
      },
      {
        key: 'Escape',
        handler: () => console.log('中止生成'),
        description: '中止生成 / 关闭对话框',
      },
    ],
  },
  {
    name: '参数操作',
    shortcuts: [
      {
        key: 's',
        ctrl: true,
        handler: () => console.log('保存预设'),
        description: '保存预设',
      },
      {
        key: 'r',
        handler: () => console.log('重置参数'),
        description: '重置参数',
      },
    ],
  },
];

export default useShortcuts;
