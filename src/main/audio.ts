/**
 * 音频验证。
 *
 * 在主进程用 music-metadata 的 parseFile 获取真实格式与时长。
 * 扩展名、实际容器/编码与可用时长必须一致，禁止只凭扩展名或 MIME 放行。
 *
 * 校验发生在外部入口（文件选择器、拖放），业务流程只使用已校验的表示。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseFile } from 'music-metadata';
import type { ErrorCode } from '../shared/jobs.ts';

/** 单文件大小上限：128 MiB。 */
export const MAX_FILE_BYTES = 128 * 1024 * 1024;

/** 允许的最短时长：100 毫秒。 */
export const MIN_DURATION_MS = 100;

/** 允许的最长时长：3,600,000 毫秒（60 分钟）。 */
export const MAX_DURATION_MS = 3_600_000;

/** 一批最多可选文件数。 */
export const MAX_BATCH_FILES = 10;

/** 受支持的格式：扩展名 → 容器与 MIME。 */
const SUPPORTED: Record<
  string,
  { containers: string[]; mime: string; extension: string }
> = {
  '.mp3': { containers: ['MPEG'], mime: 'audio/mpeg', extension: '.mp3' },
  '.wav': { containers: ['WAVE'], mime: 'audio/wav', extension: '.wav' },
};

/** 已校验的音频文件表示。 */
export interface ValidatedAudio {
  /** 真实路径，仅主进程持有 */
  filePath: string;
  fileName: string;
  bytes: number;
  durationMs: number;
  mime: string;
  /** 已验证文件的 SHA-256，用于重试时确认源文件未变更 */
  sha256: string;
}

/** 验证失败的结果。 */
export interface AudioRejection {
  fileName: string;
  code: ErrorCode;
}

/** 计算文件 SHA-256。 */
export async function hashFile(filePath: string): Promise<string> {
  const hash = crypto.createHash('sha256');
  const stream = fs.createReadStream(filePath);
  for await (const chunk of stream) {
    hash.update(chunk as Buffer);
  }
  return hash.digest('hex');
}

/**
 * 校验单个音频文件。
 *
 * 依次检查：扩展名受支持 → 文件可读且非空 → 大小在限内 →
 * 实际容器与扩展名一致 → 可用时长在限内。
 */
export async function validateAudioFile(
  filePath: string
): Promise<{ ok: true; audio: ValidatedAudio } | { ok: false; rejection: AudioRejection }> {
  const fileName = path.basename(filePath);
  const reject = (code: ErrorCode): { ok: false; rejection: AudioRejection } => ({
    ok: false,
    rejection: { fileName, code },
  });

  const extension = path.extname(filePath).toLowerCase();
  const spec = SUPPORTED[extension];
  if (!spec) return reject('UNSUPPORTED_AUDIO');

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return reject('SOURCE_UNAVAILABLE');
  }
  if (!stat.isFile()) return reject('SOURCE_UNAVAILABLE');
  if (stat.size === 0) return reject('UNSUPPORTED_AUDIO');
  if (stat.size > MAX_FILE_BYTES) return reject('FILE_LIMIT_EXCEEDED');

  let container: string | undefined;
  let durationSeconds: number | undefined;
  try {
    const metadata = await parseFile(filePath, { duration: true, skipCovers: true });
    container = metadata.format.container;
    durationSeconds = metadata.format.duration;
  } catch {
    return reject('UNSUPPORTED_AUDIO');
  }

  // 扩展名与实际容器必须一致，防止伪装扩展名
  if (!container || !spec.containers.includes(container)) {
    return reject('UNSUPPORTED_AUDIO');
  }

  if (durationSeconds === undefined || !Number.isFinite(durationSeconds)) {
    return reject('UNSUPPORTED_AUDIO');
  }
  const durationMs = Math.round(durationSeconds * 1000);
  if (durationMs < MIN_DURATION_MS || durationMs > MAX_DURATION_MS) {
    return reject('FILE_LIMIT_EXCEEDED');
  }

  let sha256: string;
  try {
    sha256 = await hashFile(filePath);
  } catch {
    return reject('SOURCE_UNAVAILABLE');
  }

  return {
    ok: true,
    audio: {
      filePath,
      fileName,
      bytes: stat.size,
      durationMs,
      mime: spec.mime,
      sha256,
    },
  };
}

/** 由已校验文件得到对外使用的 MIME。 */
export function mimeForFile(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  return SUPPORTED[extension]?.mime ?? 'application/octet-stream';
}

/** 由已校验文件得到对外使用的扩展名。 */
export function extensionForFile(filePath: string): string {
  const extension = path.extname(filePath).toLowerCase();
  return SUPPORTED[extension]?.extension ?? '.bin';
}
