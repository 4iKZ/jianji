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

const packagedEntry = 'file:///D:/app/.vite/renderer/main_window/index.html';
const devEntry = 'http://localhost:5173/';

// 构造测试环境的帮助函数
function makeEnv({
  windowId = 1,
  mainFrameRoutingId = 10,
  expectedUrl = packagedEntry,
}: {
  windowId?: number;
  mainFrameRoutingId?: number;
  expectedUrl?: string;
} = {}) {
  return {
    mainWindow: {
      webContents: {
        id: windowId,
        mainFrame: { routingId: mainFrameRoutingId, url: expectedUrl },
      },
    },
    expectedUrl: new URL(expectedUrl),
  };
}

function makeEvent({
  senderId = 1,
  frameRoutingId = 10,
  url = packagedEntry,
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
  assert.match(validateSender(env, event) ?? '', /not expected page/);
});

test('生产环境：非预期路径被拒绝', () => {
  const env = makeEnv();
  const event = makeEvent({ url: 'file:///D:/app/other.html' });
  assert.match(validateSender(env, event) ?? '', /not expected page/);
});

test('生产环境：其他目录的同名 index.html 被拒绝', () => {
  const event = makeEvent({ url: 'file:///D:/other/index.html' });
  assert.notEqual(validateSender(makeEnv(), event), null);
});

test('生产环境：mainWindow 为 null 被拒绝', () => {
  const env = { ...makeEnv(), mainWindow: null };
  const event = makeEvent();
  assert.match(validateSender(env, event) ?? '', /not main window/);
});

test('开发环境：Forge 实际加载的 Vite 根路径通过', () => {
  const env = makeEnv({ expectedUrl: devEntry });
  const event = makeEvent({ url: devEntry });
  assert.equal(validateSender(env, event), null);
});

test('开发环境：非预期来源 origin 被拒绝', () => {
  const env = makeEnv({ expectedUrl: devEntry });
  const event = makeEvent({ url: 'http://other.example.com/' });
  assert.match(validateSender(env, event) ?? '', /not expected page/);
});

test('开发环境：同一来源的其他路径被拒绝', () => {
  const env = makeEnv({ expectedUrl: devEntry });
  const event = makeEvent({ url: new URL('/other/index.html', devEntry).href });
  assert.match(validateSender(env, event) ?? '', /not expected page/);
});

test('来源 URL 无法解析被拒绝', () => {
  const env = makeEnv();
  const event = makeEvent({ url: '::not-a-url::' });
  assert.match(validateSender(env, event) ?? '', /cannot parse sender URL/);
});
