/**
 * IPC 处理器注册。
 *
 * 从 main.ts 拆出。每个 handler 统一校验：
 * - 发送者必须是主窗口（防止其他窗口或 frame 调用）
 * - 发送 frame 必须是主 frame（防止子 frame 调用）
 * - 来源页面必须是预期入口（生产：本地打包页面；开发：Vite dev server）
 * - 参数类型与长度
 *
 * 缺少 frame、子 frame、其他窗口或非预期页面应被拒绝，
 * 且不能读取状态或修改凭据。
 */
import { BrowserWindow, dialog, ipcMain } from 'electron';
import crypto from 'node:crypto';
import { IPC } from '../shared/ipc-channels.ts';
import type {
  CredentialProvider,
  CredentialStatus,
  OperationResult,
  TestKeyCategory,
  TestKeyResult,
} from '../shared/credentials.ts';
import type {
  IpcResult,
  JobSnapshot,
  MeetingDetail,
  MeetingSummary,
  SelectionItem,
  SubmitJobResult,
} from '../shared/jobs.ts';
import { MAX_BATCH_FILES, validateAudioFile } from './audio.ts';
import { normalizeKey, type CredentialStore } from './credentials.ts';
import { listModels as listElevenModels } from './elevenlabs-models.ts';
import { listModels as listHuabaseModels, HUABASE_MODEL_ID } from './huabase.ts';
import {
  parseCancelRequest,
  parseMeetingIdRequest,
  parseRetryRequest,
  parseSubmitRequest,
} from './ipc-params.ts';
import type { JobQueue } from './job-queue.ts';
import type { JobStore } from './job-store.ts';
import { validateSender } from './sender-validation.ts';
import type { SelectionRegistry } from './selection.ts';

/** 注册 handler 所需的上下文。 */
export interface IpcContext {
  mainWindow: BrowserWindow | null;
  expectedUrl: URL;
  credentials: CredentialStore;
  jobStore: JobStore;
  jobQueue: JobQueue;
  selections: SelectionRegistry;
}

/** 合法的凭据服务标识。 */
const CREDENTIAL_PROVIDERS: CredentialProvider[] = ['elevenlabs', 'huabase'];

function isProvider(value: unknown): value is CredentialProvider {
  return typeof value === 'string' && CREDENTIAL_PROVIDERS.includes(value as CredentialProvider);
}

/** 注册全部 IPC 处理器。 */
export function registerIpcHandlers(ctx: IpcContext): void {
  const validationEnv = (): Parameters<typeof validateSender>[0] => ({
    mainWindow: ctx.mainWindow,
    expectedUrl: ctx.expectedUrl,
  });

  ipcMain.handle(
    IPC.GET_CREDENTIAL_STATUS,
    (event): CredentialStatus => {
      if (validateSender(validationEnv(), event)) {
        return { elevenlabs: false, huabase: false };
      }
      return ctx.credentials.status();
    }
  );

  ipcMain.handle(
    IPC.SAVE_API_KEY,
    (event, provider: unknown, apiKey: unknown): OperationResult => {
      const err = validateSender(validationEnv(), event);
      if (err) return { success: false, error: err };
      if (!isProvider(provider)) return { success: false, error: 'invalid_provider' };
      if (!normalizeKey(apiKey)) return { success: false, error: 'invalid_input' };
      const ok = ctx.credentials.save(provider, apiKey as string);
      return ok ? { success: true } : { success: false, error: 'save_failed' };
    }
  );

  ipcMain.handle(
    IPC.CLEAR_API_KEY,
    (event, provider: unknown): OperationResult => {
      const err = validateSender(validationEnv(), event);
      if (err) return { success: false, error: err };
      if (!isProvider(provider)) return { success: false, error: 'invalid_provider' };
      const ok = ctx.credentials.clear(provider);
      return ok ? { success: true } : { success: false, error: 'clear_failed' };
    }
  );

  ipcMain.handle(
    IPC.TEST_API_KEY,
    async (event, provider: unknown, apiKey: unknown): Promise<TestKeyResult> => {
      const err = validateSender(validationEnv(), event);
      if (err) return { ok: false, category: 'unknown', message: err };
      if (!isProvider(provider)) {
        return { ok: false, category: 'invalid_format', message: '未知的服务' };
      }
      const key = normalizeKey(apiKey);
      if (!key) {
        return { ok: false, category: 'invalid_format', message: '密钥不能为空' };
      }

      // 只查询模型列表：不上传文件、不生成内容、不更改密钥。
      const expectedModel = provider === 'elevenlabs' ? 'scribe_v2' : HUABASE_MODEL_ID;
      const result =
        provider === 'elevenlabs'
          ? await listElevenModels(key)
          : await listHuabaseModels(key);

      if (result.status === 'permission_denied') {
        return {
          ok: false,
          category: 'unauthorized',
          message: '模型列表接口拒绝访问，可能是密钥无效或权限不足',
        };
      }
      if (result.status === 'error') {
        const category: TestKeyCategory =
          result.code === 'NETWORK'
            ? 'network'
            : result.code === 'QUOTA_EXHAUSTED'
              ? 'quota_exhausted'
              : result.code === 'TIMEOUT'
                ? 'network'
                : 'unknown';
        return {
          ok: false,
          category,
          message: '模型列表查询失败，尚未验证音频转写或严格 Schema 能力',
        };
      }
      if (!result.modelIds.includes(expectedModel)) {
        return {
          ok: false,
          category: 'unknown',
          message: `模型列表可读，但未找到模型 ${expectedModel}，能力待实测`,
        };
      }
      return {
        ok: true,
        category: 'ok',
        message: '密钥可用，模型列表可读。音频转写与严格 Schema 能力仍待实测',
      };
    }
  );

  ipcMain.handle(IPC.JOBS_SELECT_FILES, async (event): Promise<SelectionItem[]> => {
    if (validateSender(validationEnv(), event)) return [];

    const result = await dialog.showOpenDialog(ctx.mainWindow!, {
      title: '选择要转写的录音',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: '音频文件', extensions: ['mp3', 'wav'] }],
    });
    if (result.canceled) return [];

    // 只保留最近一次选取的 ID 映射，旧路径不再留在主进程
    ctx.selections.clear();
    const items: SelectionItem[] = [];
    for (const filePath of result.filePaths.slice(0, MAX_BATCH_FILES)) {
      const validated = await validateAudioFile(filePath);
      if (validated.ok) {
        const selectionId = crypto.randomUUID();
        items.push(ctx.selections.add(selectionId, validated.audio));
      } else {
        items.push({
          fileName: validated.rejection.fileName,
          code: validated.rejection.code,
        });
      }
    }
    return items;
  });

  ipcMain.handle(
    IPC.JOBS_SUBMIT,
    (event, request: unknown): IpcResult<SubmitJobResult[]> => {
      if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
      const parsed = parseSubmitRequest(request);
      if (!parsed.ok) return { ok: false, code: parsed.code };
      const outcome = ctx.jobQueue.submit(parsed.request);
      return { ok: true, data: outcome.results };
    }
  );

  ipcMain.handle(IPC.JOBS_LIST, (event): IpcResult<JobSnapshot[]> => {
    if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
    return { ok: true, data: ctx.jobQueue.list() };
  });

  ipcMain.handle(
    IPC.JOBS_CANCEL,
    (event, request: unknown): IpcResult<null> => {
      if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
      const parsed = parseCancelRequest(request);
      if (!parsed.ok) return { ok: false, code: parsed.code };
      const result = ctx.jobQueue.cancel(parsed.request);
      if (!result.ok) return { ok: false, code: result.code };
      return { ok: true, data: null };
    }
  );

  ipcMain.handle(
    IPC.JOBS_RETRY,
    (event, request: unknown): IpcResult<null> => {
      if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
      const parsed = parseRetryRequest(request);
      if (!parsed.ok) return { ok: false, code: parsed.code };
      const result = ctx.jobQueue.retry(parsed.request);
      if (!result.ok) return { ok: false, code: result.code };
      return { ok: true, data: null };
    }
  );

  ipcMain.handle(IPC.MEETINGS_LIST, (event): IpcResult<MeetingSummary[]> => {
    if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
    return { ok: true, data: ctx.jobStore.listMeetingSummaries() };
  });

  ipcMain.handle(
    IPC.MEETINGS_GET,
    (event, request: unknown): IpcResult<MeetingDetail> => {
      if (validateSender(validationEnv(), event)) return { ok: false, code: 'UNAUTHORIZED' };
      const parsed = parseMeetingIdRequest(request);
      if (!parsed.ok) return { ok: false, code: parsed.code };
      const meeting = ctx.jobStore.readMeeting(parsed.request.meetingId);
      if (!meeting) return { ok: false, code: 'NOT_FOUND' };
      return {
        ok: true,
        data: {
          meetingId: meeting.meetingId,
          title: meeting.title,
          fileName: meeting.fileName,
          createdAt: meeting.createdAt,
          durationMs: meeting.durationMs,
          headline: meeting.minutes.summary.slice(0, 80),
          transcript: meeting.transcript,
          minutes: meeting.minutes,
          generation: meeting.generation,
        },
      };
    }
  );
}
