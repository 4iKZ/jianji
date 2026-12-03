import type {
  CredentialProvider,
  CredentialStatus,
  OperationResult,
  TestKeyResult,
} from './credentials';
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
} from './jobs';

/**
 * 渲染进程通过 contextBridge 访问的受限 API。
 * 预加载脚本将此接口暴露到 window.meetingdesk。
 * 禁止暴露通用 IPC、文件任意读写、通用网络或密钥读取接口。
 */
export interface MeetingDeskAPI {
  /** 两家服务的密钥管理 */
  credentials: {
    /** 查询各服务密钥是否已配置 */
    getStatus(): Promise<CredentialStatus>;
    /** 保存密钥（加密落盘，仅回传成功与否） */
    save(provider: CredentialProvider, apiKey: string): Promise<OperationResult>;
    /** 清除已保存的密钥 */
    clear(provider: CredentialProvider): Promise<OperationResult>;
    /** 测试密钥可用性（仅回传分类结果） */
    test(provider: CredentialProvider, apiKey: string): Promise<TestKeyResult>;
  };
  /** 任务队列 */
  jobs: {
    /** 打开原生多选对话框，返回已校验的文件 */
    selectFiles(): Promise<SelectFilesResult>;
    /** 校验拖放的文件；路径由 preload 转换，不进入渲染进程 */
    selectDroppedFiles(files: File[]): Promise<SelectFilesResult>;
    /** 为需要重选源文件的重试打开单选对话框；取消返回 null */
    selectRetryFile(): Promise<SelectionItem | null>;
    /** 提交选中的文件 */
    submit(request: SubmitJobsRequest): Promise<IpcResult<SubmitJobResult[]>>;
    /** 任务快照列表 */
    list(): Promise<IpcResult<JobSnapshot[]>>;
    /** 取消任务 */
    cancel(request: CancelJobRequest): Promise<IpcResult<null>>;
    /** 重试任务 */
    retry(request: RetryJobRequest): Promise<IpcResult<null>>;
  };
  /** 会议记录 */
  meetings: {
    /** 会议摘要列表与损坏记录数量 */
    list(): Promise<IpcResult<MeetingListData>>;
    /** 会议详情 */
    get(request: MeetingIdRequest): Promise<IpcResult<MeetingDetail>>;
    /** 勾选或取消勾选行动项 */
    setActionItemDone(request: ActionItemDoneRequest): Promise<IpcResult<null>>;
    /** 删除会议及其本地任务草稿 */
    remove(request: MeetingIdRequest): Promise<IpcResult<null>>;
    /** 通过原生另存为导出 Markdown */
    exportMarkdown(request: ExportMarkdownRequest): Promise<IpcResult<ExportMarkdownResult>>;
  };
}

declare global {
  interface Window {
    meetingdesk: MeetingDeskAPI;
  }
}
