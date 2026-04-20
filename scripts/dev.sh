#!/bin/bash

set -e

echo "🚀 Starting development servers..."

# 启动后端服务
echo "📦 Starting server..."
cd server
bun run src/app.ts &
SERVER_PID=$!

# 等待后端启动
sleep 2

# 启动前端服务
echo "🎨 Starting frontend..."
cd ../frontend
bun run dev &
FRONTEND_PID=$!

echo "✅ Development servers started!"
echo "   Frontend: http://localhost:5173"
echo "   Server: http://localhost:7860"
echo ""
echo "Press Ctrl+C to stop all servers"

# 等待所有进程
wait
