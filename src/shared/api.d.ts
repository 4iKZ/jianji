import type {
  CredentialProvider,
  CredentialStatus,
  OperationResult,
  TestKeyResult,
} from './credentials';
import type {
  CancelJobRequest,
  IpcResult,
  JobSnapshot,
  MeetingDetail,
  MeetingIdRequest,
  MeetingSummary,
  RetryJobRequest,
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
    selectFiles(): Promise<SelectionItem[]>;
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
    /** 会议摘要列表 */
    list(): Promise<IpcResult<MeetingSummary[]>>;
    /** 会议详情 */
    get(request: MeetingIdRequest): Promise<IpcResult<MeetingDetail>>;
  };
}

declare global {
  interface Window {
    meetingdesk: MeetingDeskAPI;
  }
}
