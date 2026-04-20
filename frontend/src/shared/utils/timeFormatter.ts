/**
 * 将秒数格式化为可读的时间字符串（智能显示）
 * - 只有秒："15秒"
 * - 有分钟："2分30秒"
 * - 有小时："1时30分45秒"
 * - 有天："1天2时30分"
 * @param seconds 秒数
 * @returns 格式化的时间字符串
 */
export function formatDuration(seconds: number): string {
  if (seconds < 0 || isNaN(seconds)) {
    return '0秒';
  }

  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts: string[] = [];

  // 只显示非零的高位单位
  if (days > 0) {
    parts.push(`${days}天`);
  }
  if (hours > 0) {
    parts.push(`${hours}时`);
  }
  if (minutes > 0) {
    parts.push(`${minutes}分`);
  }
  // 秒始终显示（除非总时间为0且已有其他单位）
  if (secs > 0 || parts.length === 0) {
    parts.push(`${secs}秒`);
  }

  return parts.join('');
}
