/**
 * Electron 主进程入口。
 *
 * 职责：窗口管理、安全设置、CSP、任务队列装配、外部导航与新窗口拦截。
 * IPC 处理器在 ipc-handlers.ts 注册。
 *
 * 安全约束（遵循 Electron 安全指南）：
 * - contextIsolation: true，预加载运行在隔离世界
 * - sandbox: true，nodeIntegration: false
 * - 生产环境限制 CSP、外部导航和新窗口
 * - 所有 IPC handler 校验发送窗口、主 frame、页面来源和参数
 * - 渲染进程用文本渲染模型输出，模型内容不进入脚本或 HTML 执行环境
 */
import { app, BrowserWindow, session } from 'electron';
import squirrelStartup from 'electron-squirrel-startup';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CredentialStore } from './credentials.ts';
import { registerIpcHandlers } from './ipc-handlers.ts';
import { JobQueue } from './job-queue.ts';
import { JobStore } from './job-store.ts';
import { SelectionRegistry } from './selection.ts';

// @electron-forge/plugin-vite 在构建时注入的常量。
// 渲染进程名为 main_window → MAIN_WINDOW_VITE_DEV_SERVER_URL / MAIN_WINDOW_VITE_NAME
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

const rendererEntryUrl = MAIN_WINDOW_VITE_DEV_SERVER_URL
  ? new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL)
  : pathToFileURL(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));

const credentialStore = new CredentialStore();
const jobStore = new JobStore(app.getPath('userData'));
const selections = new SelectionRegistry();
const jobQueue = new JobQueue({
  store: jobStore,
  selections,
  getKey: (provider) => credentialStore.load(provider),
});

let mainWindow: BrowserWindow | null = null;

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show: false,
    backgroundColor: '#F7FAF6',
    title: '简记 MeetingDesk',
    webPreferences: {
      preload: path.join(__dirname, '../build/preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // 拦截所有新窗口打开请求 —— 禁止渲染进程弹出外部链接或新窗口
  win.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });

  // 拦截外部导航 —— 开发模式仅允许导航到 Vite dev server，生产模式禁止所有外部导航
  win.webContents.on('will-navigate', (event, url) => {
    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
      // 开发模式：允许导航到 dev server 自身（HMR 刷新）
      try {
        const target = new URL(url).origin;
        if (target !== rendererEntryUrl.origin) {
          event.preventDefault();
        }
      } catch {
        event.preventDefault();
      }
    } else {
      // 生产模式：禁止所有外部导航
      event.preventDefault();
    }
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  void win.loadURL(rendererEntryUrl.href);

  return win;
}

/**
 * 设置 Content-Security-Policy。
 *
 * 生产环境：严格 CSP，仅允许同源资源。
 *   - connect-src 'self'：云请求由主进程发起，渲染进程不需要直接联网
 *   - 字体/图标随包分发，font-src 不需要 https
 * 开发环境：放宽以支持 Vite HMR（eval、inline、ws）。
 */
function setupContentSecurityPolicy(): void {
  // 以 Forge 注入的开发地址为准：开发环境需要 Vite HMR 的内联脚本与 eval
  const isDev = Boolean(MAIN_WINDOW_VITE_DEV_SERVER_URL);

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const csp = isDev
      ? [
          "default-src 'self'",
          "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "img-src 'self' data:",
          "connect-src 'self' ws: http://localhost:* http://127.0.0.1:*",
          "media-src 'self' blob:",
          "object-src 'none'",
          "base-uri 'self'",
        ].join('; ')
      : [
          "default-src 'self'",
          "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "font-src 'self' data:",
          "img-src 'self' data:",
          "connect-src 'self'",
          "media-src 'self' blob:",
          "object-src 'none'",
          "base-uri 'self'",
          "frame-src 'none'",
        ].join('; ');

    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

// 安装器正在维护快捷方式时，等待其结束，不启动常规窗口。
const gotLock = !squirrelStartup && app.requestSingleInstanceLock();
if (!gotLock) {
  if (!squirrelStartup) app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupContentSecurityPolicy();
    registerIpcHandlers({
      get mainWindow() {
        return mainWindow;
      },
      expectedUrl: rendererEntryUrl,
      credentials: credentialStore,
      jobStore,
      jobQueue,
      selections,
    });

    // 启动时只修复状态并处理待删除的转写记录，不自动开始收费任务
    jobStore.init();
    jobStore.reconcile();
    void jobQueue.processPendingCleanups().catch(() => {
      // 清理结果无法落盘时保留记录，下次启动再试
    });

    mainWindow = createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        mainWindow = createWindow();
      }
    });
  });
}

app.on('window-all-closed', () => {
  // Windows/Linux 关闭所有窗口时退出应用
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
