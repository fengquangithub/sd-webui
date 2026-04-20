import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { visualizer } from 'rollup-plugin-visualizer';
import { defineConfig } from 'vite';
import tsconfigPaths from 'vite-tsconfig-paths';

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    tsconfigPaths(),
    // Bundle 分析工具（生产构建时生成分析报告）
    visualizer({
      filename: 'dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:7860',
        changeOrigin: true,
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (_proxyReq, req, _res) => {
            // SSE连接需要特殊处理
            if (req.url?.includes('/sse')) {
              _res.setHeader('Connection', 'keep-alive');
              _res.setHeader('Cache-Control', 'no-cache');
              _res.setHeader('Content-Type', 'text/event-stream');
            }
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // 对于SSE，禁用缓冲
            if (req.url?.includes('/sse')) {
              proxyRes.headers['transfer-encoding'] = 'chunked';
              proxyRes.headers['x-accel-buffering'] = 'no';
            }
          });
        },
        ws: false, // SSE不需要WebSocket升级
      },
      '/ws': {
        target: 'ws://localhost:7860',
        ws: true,
      },
    },
  },
  build: {
    // 目标浏览器
    target: 'esnext',
    // 禁用大小限制警告
    chunkSizeWarningLimit: 1000,
    // Rollup 选项
    rollupOptions: {
      // 输出文件命名
      output: {
        // 手动拆分 chunk - 使用函数形式
        manualChunks(id) {
          if (id.includes('node_modules')) {
            // React 相关依赖单独打包
            if (['react', 'react-dom', 'react-router-dom'].some((pkg) => id.includes(pkg))) {
              return 'react-vendor';
            }
            // UI 组件库单独打包
            if (['react-window', 'react-virtualized-auto-sizer'].some((pkg) => id.includes(pkg))) {
              return 'ui-vendor';
            }
          }
        },
      },
    },
    // 压缩选项
    minify: 'terser',
    terserOptions: {
      compress: {
        // 移除 console.log
        drop_console: true,
        // 移除 debugger
        drop_debugger: true,
        // 移除纯函数调用
        pure_funcs: ['formatProdErrorMessage'],
      },
    },
  },
  // 预加载关键资源
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router-dom'],
  },
});
