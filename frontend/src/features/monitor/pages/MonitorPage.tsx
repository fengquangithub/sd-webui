import React from 'react';

import { ResourceMonitor } from '../components/ResourceMonitor';

/**
 * 资源监控页面
 */
const MonitorPage: React.FC = () => {
  return (
    <div className="h-full overflow-auto">
      <ResourceMonitor compact={false} />
    </div>
  );
};

export default MonitorPage;
