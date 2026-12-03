/**
 * 文件选择登记表。
 *
 * 保留最近一次选取的 ID 映射：真实路径只留在主进程，
 * 渲染进程只拿到 selectionId、文件名、大小、时长和 MIME。
 */
import type { ValidatedAudio } from './audio.ts';

/** 选择项的公开表示。 */
export interface SelectionEntry {
  selectionId: string;
  fileName: string;
  bytes: number;
  durationMs: number;
  mime: string;
}

/** 主进程内部保存的选择项，含真实路径与哈希。 */
interface InternalSelection extends SelectionEntry {
  filePath: string;
  sha256: string;
}

export class SelectionRegistry {
  private readonly entries = new Map<string, InternalSelection>();

  /** 登记一个已校验的文件。 */
  add(selectionId: string, audio: ValidatedAudio): SelectionEntry {
    const entry: InternalSelection = {
      selectionId,
      fileName: audio.fileName,
      bytes: audio.bytes,
      durationMs: audio.durationMs,
      mime: audio.mime,
      filePath: audio.filePath,
      sha256: audio.sha256,
    };
    this.entries.set(selectionId, entry);
    return {
      selectionId,
      fileName: entry.fileName,
      bytes: entry.bytes,
      durationMs: entry.durationMs,
      mime: entry.mime,
    };
  }

  /** 读取选择项的公开表示。 */
  get(selectionId: string): SelectionEntry | null {
    const entry = this.entries.get(selectionId);
    if (!entry) return null;
    return {
      selectionId: entry.selectionId,
      fileName: entry.fileName,
      bytes: entry.bytes,
      durationMs: entry.durationMs,
      mime: entry.mime,
    };
  }

  /** 读取选择项的内部信息，含真实路径与哈希。 */
  getInternal(selectionId: string): InternalSelection | null {
    return this.entries.get(selectionId) ?? null;
  }

  /** 判断某选择项是否已被提交过，用于重复提交复用同一任务。 */
  has(selectionId: string): boolean {
    return this.entries.has(selectionId);
  }

  /** 清空登记。仅在应用退出或用户重新选择时使用。 */
  clear(): void {
    this.entries.clear();
  }
}
