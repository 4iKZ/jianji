/**
 * 渲染层与主进程共用的显示格式化。
 *
 * 主进程用于导出文件名与正文，渲染层用于列表和详情展示；
 * 时间戳一律按本地时区显示，存储仍使用 UTC ISO 8601。
 */

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** 毫秒时长 → HH:MM:SS / MM:SS；缺失时返回「时长未知」。 */
export function formatDurationMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '时长未知';
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours > 0
    ? `${hours}:${pad2(minutes)}:${pad2(seconds)}`
    : `${pad2(minutes)}:${pad2(seconds)}`;
}

/** 逐字稿时间位置 → HH:MM:SS / MM:SS；缺失时返回「时间未知」。 */
export function formatTimestamp(ms: number | null): string {
  return ms === null ? '时间未知' : formatDurationMs(ms);
}

/** UTC ISO 时间 → 本地「YYYY-MM-DD HH:mm」。 */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '日期未知';
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(
    date.getHours()
  )}:${pad2(date.getMinutes())}`;
}

/** 字节数 → 便于展示的 KB / MB。 */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '大小未知';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
