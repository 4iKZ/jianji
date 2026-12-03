/**
 * 预加载脚本。
 *
 * 通过 contextBridge 暴露受限 API 到渲染进程的 window.meetingdesk。
 * 安全约束：
 * - 开启 contextIsolation，预加载运行在隔离世界
 * - 开启沙箱，nodeIntegration 关闭
 * - 只暴露具体操作，不暴露通用 IPC / 文件读写 / 网络接口
 * - 密钥内容绝不回传渲染进程
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc-channels.ts';

const api = {
  credentials: {
    getStatus: () => ipcRenderer.invoke(IPC.GET_CREDENTIAL_STATUS),
    save: (provider: string, apiKey: string) =>
      ipcRenderer.invoke(IPC.SAVE_API_KEY, provider, apiKey),
    clear: (provider: string) => ipcRenderer.invoke(IPC.CLEAR_API_KEY, provider),
    test: (provider: string, apiKey: string) =>
      ipcRenderer.invoke(IPC.TEST_API_KEY, provider, apiKey),
  },
  jobs: {
    selectFiles: () => ipcRenderer.invoke(IPC.JOBS_SELECT_FILES),
    submit: (request: unknown) => ipcRenderer.invoke(IPC.JOBS_SUBMIT, request),
    list: () => ipcRenderer.invoke(IPC.JOBS_LIST),
    cancel: (request: unknown) => ipcRenderer.invoke(IPC.JOBS_CANCEL, request),
    retry: (request: unknown) => ipcRenderer.invoke(IPC.JOBS_RETRY, request),
  },
  meetings: {
    list: () => ipcRenderer.invoke(IPC.MEETINGS_LIST),
    get: (request: unknown) => ipcRenderer.invoke(IPC.MEETINGS_GET, request),
  },
};

contextBridge.exposeInMainWorld('meetingdesk', api);
