const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
}

// 创建一个 512x512 的蓝色背景图片
const width = 512;
const height = 512;

// 创建 SVG 内容
const svgContent = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#4F8FEA;stop-opacity:1" />
      <stop offset="100%" style="stop-color:#2E5C8A;stop-opacity:1" />
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="64" fill="url(#grad)"/>
  <text x="256" y="320" font-family="Arial, sans-serif" font-size="200" font-weight="bold" fill="white" text-anchor="middle">SD</text>
</svg>
`;

async function generateIcons() {
    console.log('Generating icons...');
    
    // 先创建 SVG 文件
    fs.writeFileSync(path.join(iconsDir, 'icon.svg'), svgContent);
    
    // 使用 sharp 转换为 PNG
    const sizes = [
        { file: '32x32.png', size: 32 },
        { file: '128x128.png', size: 128 },
        { file: '128x128@2x.png', size: 256 },
        { file: '512x512.png', size: 512 },
    ];
    
    for (const { file, size } of sizes) {
        await sharp(Buffer.from(svgContent))
            .resize(size, size)
            .png()
            .toFile(path.join(iconsDir, file));
        console.log(`Created ${file}`);
    }
    
    // 创建 icns 需要的工具不在 sharp 中，我们先创建最大的 PNG
    // macOS 可以用 png 转 icns
    console.log('\nIcons generated successfully!');
    console.log('Note: For .icns and .ico files, you may need additional tools');
}

generateIcons().catch(console.error);
