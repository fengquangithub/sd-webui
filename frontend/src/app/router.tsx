import { AppLayout } from '@components/layout';
import { Spinner } from '@shared/components/ui/Spinner';
import { type FC, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
const Txt2ImgPage = lazy(() =>
  import('@pages/Txt2ImgPage').then((module) => ({ default: module.Txt2ImgPage })),
);
const Img2ImgPage = lazy(() =>
  import('@pages/Img2ImgPage').then((module) => ({ default: module.Img2ImgPage })),
);
const InpaintPage = lazy(() =>
  import('@pages/InpaintPage').then((module) => ({ default: module.InpaintPage })),
);
const UpscalePage = lazy(() =>
  import('@pages/UpscalePage').then((module) => ({ default: module.UpscalePage })),
);
const ModelsPage = lazy(() =>
  import('@features/models/pages/ModelsPage').then((module) => ({ default: module.ModelsPage })),
);
const HistoryPage = lazy(() =>
  import('@features/history/pages/HistoryPage').then((module) => ({ default: module.HistoryPage })),
);
const PresetsPage = lazy(() =>
  import('@features/presets/pages/PresetsPage').then((module) => ({ default: module.PresetsPage })),
);
const QueuePage = lazy(() =>
  import('@features/queue/pages/QueuePage').then((module) => ({ default: module.QueuePage })),
);
const SettingsPage = lazy(() =>
  import('@features/settings/pages/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);
const MonitorPage = lazy(() =>
  import('@features/monitor/pages/MonitorPage').then((module) => ({ default: module.default })),
);
const ServerLogsPage = lazy(() =>
  import('@features/logs/pages/ServerLogsPage').then((module) => ({ default: module.ServerLogsPage })),
);
const VideoGenPage = lazy(() =>
  import('@pages/VideoGenPage').then((module) => ({ default: module.VideoGenPage })),
);
const QuantizePage = lazy(() =>
  import('@pages/QuantizePage').then((module) => ({ default: module.QuantizePage })),
);

/**
 * 页面加载占位组件
 */
const PageLoader: FC = () => (
  <div className="flex h-full items-center justify-center">
    <Spinner size="lg" />
  </div>
);

/**
 * 应用路由配置
 */
export const AppRouter: FC = () => {
  return (
    <BrowserRouter>
      <AppLayout>
        <Suspense fallback={<PageLoader />}>
          <Routes>
                {/* 默认跳转到文生图 */}
                <Route path="/" element={<Navigate to="/txt2img" replace />} />

                {/* 功能页面 */}
                <Route path="/txt2img" element={<Txt2ImgPage />} />
                <Route path="/img2img" element={<Img2ImgPage />} />
                <Route path="/inpaint" element={<InpaintPage />} />
                <Route path="/upscale" element={<UpscalePage />} />
                <Route path="/video-gen" element={<VideoGenPage />} />
                <Route path="/quantize" element={<QuantizePage />} />
                <Route path="/models" element={<ModelsPage />} />
                <Route path="/history" element={<HistoryPage />} />
                <Route path="/presets" element={<PresetsPage />} />
                <Route path="/queue" element={<QueuePage />} />
                <Route path="/monitor" element={<MonitorPage />} />
                <Route path="/logs" element={<ServerLogsPage />} />
                <Route path="/settings" element={<SettingsPage />} />

                {/* 404 */}
                <Route
                  path="*"
                  element={
                    <div className="flex h-full items-center justify-center">
                      <div className="text-center">
                        <h1 className="mb-4 text-6xl font-bold text-gray-300 dark:text-gray-700">
                          404
                        </h1>
                        <p className="text-gray-600 dark:text-gray-400">页面未找到</p>
                      </div>
                    </div>
                  }
                />
          </Routes>
        </Suspense>
      </AppLayout>
    </BrowserRouter>
  );
};
