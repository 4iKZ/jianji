/**
 * 渲染进程访问主进程 API 的封装。
 *
 * 在 Electron 中通过 preload 暴露的 window.meetingdesk 访问。
 * 在浏览器开发模式（npm run dev，非 Electron）下 window.meetingdesk 不存在，
 * 返回明确的降级结果，便于纯前端调试而不崩溃。
 */
import type {
  CredentialStatus,
  OperationResult,
  TestKeyResult,
} from '../shared/credentials';

const isElectron = typeof window !== 'undefined' && !!window.meetingdesk;

export const api = {
  isElectron,
  credentials: {
    async getStatus(): Promise<CredentialStatus> {
      if (!isElectron) return { configured: false };
      return window.meetingdesk.credentials.getStatus();
    },
    async save(apiKey: string): Promise<OperationResult> {
      if (!isElectron)
        return { success: false, error: 'not_in_electron' };
      return window.meetingdesk.credentials.save(apiKey);
    },
    async clear(): Promise<OperationResult> {
      if (!isElectron)
        return { success: false, error: 'not_in_electron' };
      return window.meetingdesk.credentials.clear();
    },
    async test(apiKey: string): Promise<TestKeyResult> {
      if (!isElectron)
        return {
          ok: false,
          category: 'unknown',
          message: '浏览器模式下无法测试密钥，请在 Electron 中运行',
        };
      return window.meetingdesk.credentials.test(apiKey);
    },
  },
};
