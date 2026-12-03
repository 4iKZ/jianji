/**
 * Electron 主进程入口。
 *
 * 职责：窗口管理、安全设置、CSP、凭据 IPC、外部导航与新窗口拦截。
 * 真实的云处理（Gemini 转写/纪要）和本地存储在 P2 接入。
 *
 * 安全约束（遵循 Electron 安全指南）：
 * - contextIsolation: true，预加载运行在隔离世界
 * - sandbox: true，nodeIntegration: false
 * - 生产环境限制 CSP、外部导航和新窗口
 * - 所有 IPC handler 校验发送窗口和参数
 * - 渲染进程用文本渲染模型输出，模型内容不进入脚本或 HTML 执行环境
 */
import { app, BrowserWindow, session, ipcMain } from 'electron';
import path from 'node:path';
import { IPC } from '../shared/ipc-channels';
import type {
  CredentialStatus,
  OperationResult,
  TestKeyResult,
} from '../shared/credentials';
import { CredentialStore } from './credentials';
import { validateSender } from './sender-validation';

// @electron-forge/plugin-vite 在构建时注入的常量。
// 渲染进程名为 main_window → MAIN_WINDOW_VITE_DEV_SERVER_URL / MAIN_WINDOW_VITE_NAME
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

const credentialStore = new CredentialStore();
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
        const allowed = new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin;
        const target = new URL(url).origin;
        if (target !== allowed) {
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

  // 加载渲染进程入口
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    void win.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    void win.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    );
  }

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
  const isDev = !app.isPackaged;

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

/**
 * 注册 IPC 处理器。
 *
 * 每个 handler 统一校验：
 * - 发送者必须是主窗口（防止其他窗口或 frame 调用）
 * - 发送 frame 必须是主 frame（防止子 frame 调用）
 * - 来源页面必须是预期入口（生产：本地打包页面；开发：Vite dev server）
 * - 参数类型与长度
 *
 * 缺少 frame、子 frame、其他窗口或非预期页面应被拒绝，
 * 且不能读取状态或修改凭据。
 */
function registerIpcHandlers(): void {
  // 构造校验环境：传入当前主窗口引用与 dev server URL
  const validationEnv = (): Parameters<typeof validateSender>[0] => ({
    mainWindow: mainWindow as Parameters<typeof validateSender>[0]['mainWindow'],
    devServerUrl: MAIN_WINDOW_VITE_DEV_SERVER_URL ?? '',
  });

  ipcMain.handle(
    IPC.GET_CREDENTIAL_STATUS,
    (event): CredentialStatus => {
      if (validateSender(validationEnv(), event)) return { configured: false };
      return { configured: credentialStore.isConfigured() };
    }
  );

  ipcMain.handle(
    IPC.SAVE_API_KEY,
    (event, apiKey: unknown): OperationResult => {
      const err = validateSender(validationEnv(), event);
      if (err) return { success: false, error: err };
      if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return { success: false, error: 'invalid_input' };
      }
      const ok = credentialStore.save(apiKey);
      return ok
        ? { success: true }
        : { success: false, error: 'save_failed' };
    }
  );

  ipcMain.handle(
    IPC.CLEAR_API_KEY,
    (event): OperationResult => {
      const err = validateSender(validationEnv(), event);
      if (err) return { success: false, error: err };
      const ok = credentialStore.clear();
      return ok
        ? { success: true }
        : { success: false, error: 'clear_failed' };
    }
  );

  ipcMain.handle(
    IPC.TEST_API_KEY,
    (event, apiKey: unknown): TestKeyResult => {
      const err = validateSender(validationEnv(), event);
      if (err) return { ok: false, category: 'unknown', message: err };
      if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
        return {
          ok: false,
          category: 'invalid_format',
          message: '密钥不能为空',
        };
      }
      const key = apiKey.trim();

      // P1 阶段：仅做本地格式校验。
      if (!key.startsWith('AIza') || key.length < 20) {
        return {
          ok: false,
          category: 'invalid_format',
          message: '密钥格式不正确，Gemini API 密钥通常以 AIza 开头',
        };
      }

      return {
        ok: true,
        category: 'ok',
        message:
          '密钥格式校验通过（当前为本地格式检查，真实连通性测试将在接入 Gemini 后提供）',
      };
    }
  );
}

// 单实例锁：防止多开
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    setupContentSecurityPolicy();
    registerIpcHandlers();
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
