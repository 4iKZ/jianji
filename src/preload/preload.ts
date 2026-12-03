/**
 * 预加载脚本。
 *
 * 通过 contextBridge 暴露受限 API 到渲染进程的 window.meetingdesk。
 * 安全约束：
 * - 开启 contextIsolation，预加载运行在隔离世界
 * - 开启沙箱，nodeIntegration 关闭
 * - 只暴露具体操作（查询状态、保存、清除、测试密钥），不暴露通用 IPC / 文件读写 / 网络接口
 * - 密钥内容绝不回传渲染进程
 */
import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '../shared/ipc-channels';

const api = {
  credentials: {
    getStatus: () => ipcRenderer.invoke(IPC.GET_CREDENTIAL_STATUS),
    save: (apiKey: string) => ipcRenderer.invoke(IPC.SAVE_API_KEY, apiKey),
    clear: () => ipcRenderer.invoke(IPC.CLEAR_API_KEY),
    test: (apiKey: string) => ipcRenderer.invoke(IPC.TEST_API_KEY, apiKey),
  },
};

contextBridge.exposeInMainWorld('meetingdesk', api);
