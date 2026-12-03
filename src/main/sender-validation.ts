/**
 * 发送方校验 —— 供 IPC handler 主子 frame 与页面来源校验使用。
 *
 * 抽成纯函数以便针对性回归测试。校验规则：
 * 1. 发送窗口必须是当前主窗口
 * 2. 发送 frame 必须是主 frame（拒绝子 frame / iframe）
 * 3. 来源页面必须与主进程配置的入口 URL 一致
 *
 * 返回 null 表示通过；否则返回拒绝原因字符串。
 */

export interface SenderValidationEnv {
  /** 当前主窗口；null 表示尚未创建窗口 */
  mainWindow: { webContents: { id: number; mainFrame: WebFrameLike } } | null;
  expectedUrl: URL;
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

  return url.href === env.expectedUrl.href ? null : 'rejected: not expected page';
}
