/** 错误码与供应商 → 用户可读的中文提示。 */
import type { ErrorCode, Provider } from '../../shared/jobs';

export function providerName(provider?: Provider): string {
  if (provider === 'elevenlabs') return 'ElevenLabs';
  if (provider === 'huabase') return '华贝';
  return '云服务';
}

export function errorMessage(code: ErrorCode, provider?: Provider): string {
  switch (code) {
    case 'UNSUPPORTED_AUDIO':
      return '不支持该音频，仅支持 MP3 / WAV';
    case 'FILE_LIMIT_EXCEEDED':
      return '超过限制：单文件最大 128 MiB、时长 60 分钟、一批最多 10 个';
    case 'SOURCE_UNAVAILABLE':
      return '找不到原录音文件，请重新选择';
    case 'MISSING_KEY':
      return `缺少 ${providerName(provider)} API 密钥，请先到「应用设置」配置`;
    case 'INVALID_KEY':
      return `${providerName(provider)} 密钥无效或权限不足`;
    case 'REGION_RESTRICTED':
      return `${providerName(provider)} 在当前网络区域不可用`;
    case 'QUOTA_EXHAUSTED':
      return `${providerName(provider)} 额度已耗尽`;
    case 'RATE_LIMITED':
      return `${providerName(provider)} 请求过于频繁，请稍后重试`;
    case 'NETWORK':
      return `无法连接 ${providerName(provider)}，请检查网络`;
    case 'TIMEOUT':
      return `${providerName(provider)} 请求超时`;
    case 'NO_SPEECH':
      return '录音中没有识别到有效语音';
    case 'INVALID_MODEL_OUTPUT':
      return '模型输出不符合要求，可重试';
    case 'STORAGE_ERROR':
      return '本地存储操作失败，请检查磁盘后重试';
    case 'NOT_FOUND':
      return '记录不存在或已被删除';
    case 'TOO_LATE':
      return '任务已进入保存阶段，无法取消';
    case 'UNAUTHORIZED':
      return '请求被安全策略拒绝';
    case 'INVALID_INPUT':
      return '请求参数无效，请重新选择文件';
    default:
      return '服务处理失败，请稍后重试';
  }
}
