#!/bin/bash

set -e

echo "🔨 Building project..."

# 构建前端
echo "🎨 Building frontend..."
cd frontend
bun run build
cd ..

# 构建后端
echo "📦 Building server..."
cd server
bun run build
cd ..

echo "✅ Build complete!"
