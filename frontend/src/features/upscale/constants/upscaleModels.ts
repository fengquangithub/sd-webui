/**
 * 超分模型配置常量
 * 基于 Real-ESRGAN 官方模型
 */

export interface UpscaleModel {
  id: string;
  name: string;
  description: string;
  scale: '2x' | '4x';
  downloadUrl: string;
  fileName: string; // 用于在目录中匹配的文件名
  category: 'general' | 'anime' | 'video'; // 通用/动漫/视频
}

export const UPSCALE_MODELS: UpscaleModel[] = [
  // 2x 模型
  {
    id: 'realesrgan-x2plus',
    name: 'RealESRGAN x2 Plus',
    description: '轻量模型，适合快速放大，速度更快',
    scale: '2x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/RealESRGAN_x2plus.pth',
    fileName: 'RealESRGAN_x2plus.pth',
    category: 'general',
  },
  // 4x 通用模型
  {
    id: 'realesrgan-x4plus',
    name: 'RealESRGAN x4 Plus',
    description: '通用模型，适合大多数图片',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth',
    fileName: 'RealESRGAN_x4plus.pth',
    category: 'general',
  },
  {
    id: 'realesrnet-x4plus',
    name: 'RealESRNet x4 Plus',
    description: '高质量模型，使用 MSE 损失，细节更好（效果偏平滑）',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.1/RealESRNet_x4plus.pth',
    fileName: 'RealESRNet_x4plus.pth',
    category: 'general',
  },
  {
    id: 'esrgan-official',
    name: 'ESRGAN Official',
    description: '官方 ESRGAN 模型',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.1/ESRGAN_SRx4_DF2KOST_official-ff704c30.pth',
    fileName: 'ESRGAN_SRx4_DF2KOST_official-ff704c30.pth',
    category: 'general',
  },
  {
    id: 'realesr-general-x4v3',
    name: 'Real-ESR General x4v3',
    description: '轻量小型模型，支持 x1/x2/x3/x4 可变放大',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-general-x4v3.pth',
    fileName: 'realesr-general-x4v3.pth',
    category: 'general',
  },
  // 4x 动漫模型
  {
    id: 'realesrgan-x4plus-anime',
    name: 'RealESRGAN x4 Plus Anime',
    description: '专为动漫/插画优化的模型',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth',
    fileName: 'RealESRGAN_x4plus_anime_6B.pth',
    category: 'anime',
  },
  {
    id: 'realesr-animevideov3',
    name: 'Real-ESR Anime Video v3',
    description: '动漫视频模型，支持 x1/x2/x3/x4 可变放大',
    scale: '4x',
    downloadUrl: 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0/realesr-animevideov3.pth',
    fileName: 'realesr-animevideov3.pth',
    category: 'video',
  },
];
