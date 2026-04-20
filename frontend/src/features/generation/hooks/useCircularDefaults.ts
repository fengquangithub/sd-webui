import { useMemo } from 'react';

import { useSettingsStore } from '@/shared/stores/settingsStore';

/**
 * 从系统设置中读取循环填充参数的默认值
 * @returns 包含 circular、circularX、circularY 的对象
 */
export function useCircularDefaults() {
  const { getSetting } = useSettingsStore();

  return useMemo(() => {
    return {
      circular: getSetting('performanceOptimization.circular') === 'true',
      circularX: getSetting('performanceOptimization.circularX') === 'true',
      circularY: getSetting('performanceOptimization.circularY') === 'true',
    };
  }, [getSetting]);
}
