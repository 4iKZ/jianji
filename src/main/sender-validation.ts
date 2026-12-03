/**
 * 发送方校验 —— 供 IPC handler 主子 frame 与页面来源校验使用。
 *
 * 抽成纯函数以便针对性回归测试。校验规则：
 * 1. 发送窗口必须是当前主窗口
 * 2. 发送 frame 必须是主 frame（拒绝子 frame / iframe）
 * 3. 来源页面必须是预期入口
 *    - 开发环境：Forge 启动的 Vite dev server origin，路径以 /index.html 结尾
 *    - 生产环境：file:// 协议，路径以 /index.html 结尾
 *
 * 返回 null 表示通过；否则返回拒绝原因字符串。
 */

export interface SenderValidationEnv {
  /** 当前主窗口；null 表示尚未创建窗口 */
  mainWindow: { webContents: { id: number; mainFrame: WebFrameLike } } | null;
  /** 开发环境 dev server URL；空字符串表示生产环境 */
  devServerUrl: string;
}

/** 最小 WebFrame 结构（仅用 routingId 和 url 判断主 frame 与来源） */
export interface WebFrameLike {
  routingId: number | null | undefined;
  url: string;
}

/** IPC 事件中与校验相关的字段 */
export interface IpcEventLike {
  sender: { id: number };
  senderFrame: WebFrameLike | null;
}

const ALLOWED_PATH = '/index.html';

export function validateSender(
  env: SenderValidationEnv,
  event: IpcEventLike
): string | null {
  // 1. 发送窗口必须是当前主窗口
  if (env.mainWindow === null || event.sender.id !== env.mainWindow.webContents.id) {
    return 'rejected: not main window';
  }

  // 2. 发送 frame 必须是主 frame（防止子 frame / iframe 调用）
  const mainFrame = env.mainWindow.webContents.mainFrame;
  if (
    !mainFrame ||
    !event.senderFrame ||
    event.senderFrame.routingId !== mainFrame.routingId
  ) {
    return 'rejected: not main frame';
  }

  // 3. 来源页面必须指向预期入口
  let url: URL;
  try {
    url = new URL(event.senderFrame.url);
  } catch {
    return 'rejected: cannot parse sender URL';
  }

  if (env.devServerUrl) {
    // 开发环境：来源必须是 Vite dev server origin
    let allowedOrigin: string;
    try {
      allowedOrigin = new URL(env.devServerUrl).origin;
    } catch {
      return 'rejected: invalid dev server URL config';
    }
    if (url.origin !== allowedOrigin) {
      return 'rejected: dev origin mismatch';
    }
    if (!url.pathname.endsWith(ALLOWED_PATH)) {
      return 'rejected: not expected dev page';
    }
  } else {
    // 生产环境：必须加载本地打包的 index.html（file:// 协议）
    if (url.protocol !== 'file:') {
      return 'rejected: not file:// in production';
    }
    if (!url.pathname.endsWith(ALLOWED_PATH)) {
      return 'rejected: not expected production page';
    }
  }

  return null; // 校验通过
}
