/**
 * 渲染进程访问主进程 API 的封装。
 *
 * 在 Electron 中通过 preload 暴露的 window.meetingdesk 访问。
 * 在浏览器开发模式（npm run dev，非 Electron）下 window.meetingdesk 不存在，
 * 返回明确的降级结果，便于纯前端调试而不崩溃。
 */
import type {
  CredentialProvider,
  CredentialStatus,
  OperationResult,
  TestKeyResult,
} from '../shared/credentials';
import type {
  ActionItemDoneRequest,
  CancelJobRequest,
  ExportMarkdownRequest,
  ExportMarkdownResult,
  IpcResult,
  JobSnapshot,
  MeetingDetail,
  MeetingIdRequest,
  MeetingListData,
  RetryJobRequest,
  SelectFilesResult,
  SelectionItem,
  SubmitJobResult,
  SubmitJobsRequest,
} from '../shared/jobs';

const isElectron = typeof window !== 'undefined' && !!window.meetingdesk;

/** 浏览器模式下的统一降级结果。 */
const notAvailable = { ok: false, code: 'INVALID_INPUT' } as const;

export const api = {
  isElectron,
  credentials: {
    async getStatus(): Promise<CredentialStatus> {
      if (!isElectron) return { elevenlabs: false, huabase: false };
      return window.meetingdesk.credentials.getStatus();
    },
    async save(
      provider: CredentialProvider,
      apiKey: string
    ): Promise<OperationResult> {
      if (!isElectron) return { success: false, error: 'not_in_electron' };
      return window.meetingdesk.credentials.save(provider, apiKey);
    },
    async clear(provider: CredentialProvider): Promise<OperationResult> {
      if (!isElectron) return { success: false, error: 'not_in_electron' };
      return window.meetingdesk.credentials.clear(provider);
    },
    async test(
      provider: CredentialProvider,
      apiKey: string
    ): Promise<TestKeyResult> {
      if (!isElectron) {
        return {
          ok: false,
          category: 'unknown',
          message: '浏览器模式下无法测试密钥，请在 Electron 中运行',
        };
      }
      return window.meetingdesk.credentials.test(provider, apiKey);
    },
  },
  jobs: {
    async selectFiles(): Promise<SelectFilesResult> {
      if (!isElectron) return { items: [] };
      return window.meetingdesk.jobs.selectFiles();
    },
    async selectDroppedFiles(files: File[]): Promise<SelectFilesResult> {
      if (!isElectron) return { items: [] };
      return window.meetingdesk.jobs.selectDroppedFiles(files);
    },
    async selectRetryFile(): Promise<SelectionItem | null> {
      if (!isElectron) return null;
      return window.meetingdesk.jobs.selectRetryFile();
    },
    async submit(request: SubmitJobsRequest): Promise<IpcResult<SubmitJobResult[]>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.jobs.submit(request);
    },
    async list(): Promise<IpcResult<JobSnapshot[]>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.jobs.list();
    },
    async cancel(request: CancelJobRequest): Promise<IpcResult<null>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.jobs.cancel(request);
    },
    async retry(request: RetryJobRequest): Promise<IpcResult<null>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.jobs.retry(request);
    },
  },
  meetings: {
    async list(): Promise<IpcResult<MeetingListData>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.meetings.list();
    },
    async get(request: MeetingIdRequest): Promise<IpcResult<MeetingDetail>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.meetings.get(request);
    },
    async setActionItemDone(request: ActionItemDoneRequest): Promise<IpcResult<null>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.meetings.setActionItemDone(request);
    },
    async remove(request: MeetingIdRequest): Promise<IpcResult<null>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.meetings.remove(request);
    },
    async exportMarkdown(
      request: ExportMarkdownRequest
    ): Promise<IpcResult<ExportMarkdownResult>> {
      if (!isElectron) return notAvailable;
      return window.meetingdesk.meetings.exportMarkdown(request);
    },
  },
};
