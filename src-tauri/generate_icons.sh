#!/bin/bash
# 简单的图标生成脚本 - 使用 ImageMagick 或 sips 创建占位图标

ICONS_DIR="icons"
mkdir -p "$ICONS_DIR"

# 检查是否有 sips (macOS 自带)
if command -v sips &> /dev/null; then
    # 创建一个简单的蓝色正方形作为占位图标
    # 由于 sips 无法创建新图像，我们使用一个备用方案
    
    # 创建一个 SVG 图标
    cat > "$ICONS_DIR/icon.svg" << 'SVGEOF'
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="64" fill="#4F8FEA"/>
  <text x="256" y="300" font-family="Arial, sans-serif" font-size="200" font-weight="bold" fill="white" text-anchor="middle">SD</text>
</svg>
SVGEOF
    
    echo "SVG icon created. Converting to PNG formats..."
    
    # 如果有 ImageMagick，转换为 PNG
    if command -v convert &> /dev/null; then
        convert -background none "$ICONS_DIR/icon.svg" -resize 32x32 "$ICONS_DIR/32x32.png"
        convert -background none "$ICONS_DIR/icon.svg" -resize 128x128 "$ICONS_DIR/128x128.png"
        convert -background none "$ICONS_DIR/icon.svg" -resize 256x256 "$ICONS_DIR/128x128@2x.png"
        convert -background none "$ICONS_DIR/icon.svg" -resize 512x512 "$ICONS_DIR/icon.ico"
        echo "PNG icons created with ImageMagick"
    else
        echo "ImageMagick not found. Please install with: brew install imagemagick"
        echo "Or manually create icons in the icons/ directory"
    fi
else
    echo "sips not available. Creating placeholder..."
fi

echo "Icon generation complete!"
