import type { CredentialStatus, OperationResult, TestKeyResult } from './credentials';

/**
 * 渲染进程通过 contextBridge 访问的受限 API。
 * 预加载脚本将此接口暴露到 window.meetingdesk。
 * 禁止暴露通用 IPC、文件任意读写、通用网络或密钥读取接口。
 */
export interface MeetingDeskAPI {
  /** Gemini API 密钥管理 */
  credentials: {
    /** 查询密钥是否已配置 */
    getStatus(): Promise<CredentialStatus>;
    /** 保存密钥（加密落盘，仅回传成功与否） */
    save(apiKey: string): Promise<OperationResult>;
    /** 清除已保存的密钥 */
    clear(): Promise<OperationResult>;
    /** 测试密钥可用性（仅回传分类结果） */
    test(apiKey: string): Promise<TestKeyResult>;
  };
}

declare global {
  interface Window {
    meetingdesk: MeetingDeskAPI;
  }
}
