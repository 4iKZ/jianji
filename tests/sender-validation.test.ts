/**
 * sender-validation 针对性回归测试。
 *
 * 覆盖返工项 2 的验收要求：
 * - 缺少 frame、子 frame、其他窗口或非预期页面应被拒绝
 * - 正常主窗口 + 主 frame + 预期页面应通过
 *
 * 运行：node --experimental-strip-types --test tests/sender-validation.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateSender } from '../src/main/sender-validation.ts';

// 构造测试环境的帮助函数
function makeEnv({
  windowId = 1,
  mainFrameRoutingId = 10,
  devServerUrl = '',
}: {
  windowId?: number;
  mainFrameRoutingId?: number;
  devServerUrl?: string;
} = {}) {
  return {
    mainWindow: {
      webContents: {
        id: windowId,
        mainFrame: { routingId: mainFrameRoutingId, url: 'file:///D:/app/.vite/index.html' },
      },
    },
    devServerUrl,
  };
}

function makeEvent({
  senderId = 1,
  frameRoutingId = 10,
  url = 'file:///D:/app/.vite/renderer/main_window/index.html',
}: {
  senderId?: number;
  frameRoutingId?: number;
  url?: string;
} = {}) {
  return {
    sender: { id: senderId },
    senderFrame: { routingId: frameRoutingId, url },
  };
}

test('生产环境：主窗口 + 主 frame + file:// index.html 通过', () => {
  const env = makeEnv();
  const event = makeEvent();
  assert.equal(validateSender(env, event), null);
});

test('生产环境：其他窗口被拒绝', () => {
  const env = makeEnv({ windowId: 1 });
  const event = makeEvent({ senderId: 999 });
  assert.match(validateSender(env, event) ?? '', /not main window/);
});

test('生产环境：子 frame 被拒绝', () => {
  const env = makeEnv({ mainFrameRoutingId: 10 });
  const event = makeEvent({ frameRoutingId: 11 });
  assert.match(validateSender(env, event) ?? '', /not main frame/);
});

test('生产环境：缺少 senderFrame 被拒绝', () => {
  const env = makeEnv();
  const event = { sender: { id: 1 }, senderFrame: null };
  assert.match(validateSender(env, event) ?? '', /not main frame/);
});

test('生产环境：非 file:// 协议被拒绝', () => {
  const env = makeEnv();
  const event = makeEvent({ url: 'http://evil.example.com/index.html' });
  assert.match(validateSender(env, event) ?? '', /not file:\/\//);
});

test('生产环境：非预期路径被拒绝', () => {
  const env = makeEnv();
  const event = makeEvent({ url: 'file:///D:/app/other.html' });
  assert.match(validateSender(env, event) ?? '', /not expected production page/);
});

test('生产环境：mainWindow 为 null 被拒绝', () => {
  const env = { mainWindow: null, devServerUrl: '' };
  const event = makeEvent();
  assert.match(validateSender(env, event) ?? '', /not main window/);
});

test('开发环境：Vite dev server 来源 + index.html 路径通过', () => {
  const env = makeEnv({ devServerUrl: 'http://localhost:5173' });
  const event = makeEvent({ url: 'http://localhost:5173/index.html' });
  assert.equal(validateSender(env, event), null);
});

test('开发环境：非预期来源 origin 被拒绝', () => {
  const env = makeEnv({ devServerUrl: 'http://localhost:5173' });
  const event = makeEvent({ url: 'http://evil.example.com/index.html' });
  assert.match(validateSender(env, event) ?? '', /dev origin mismatch/);
});

test('开发环境：路径不以 index.html 结尾被拒绝', () => {
  const env = makeEnv({ devServerUrl: 'http://localhost:5173' });
  const event = makeEvent({ url: 'http://localhost:5173/not-index' });
  assert.match(validateSender(env, event) ?? '', /not expected dev page/);
});

test('开发环境：devServerUrl 配置非法被拒绝', () => {
  const env = makeEnv({ devServerUrl: 'not a url' });
  const event = makeEvent({ url: 'http://localhost:5173/index.html' });
  assert.match(validateSender(env, event) ?? '', /invalid dev server URL config/);
});

test('来源 URL 无法解析被拒绝', () => {
  const env = makeEnv();
  const event = makeEvent({ url: '::not-a-url::' });
  assert.match(validateSender(env, event) ?? '', /cannot parse sender URL/);
});
