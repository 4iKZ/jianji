/**
 * IPC 参数校验的针对性回归测试。
 *
 * 覆盖 P2.3 权限边界：拒绝非法参数、未知 ID 与越界批次。
 *
 * 运行：node --experimental-strip-types --test tests/ipc-params.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  isUuid,
  parseActionItemDoneRequest,
  parseCancelRequest,
  parseDroppedPaths,
  parseExportMarkdownRequest,
  parseMeetingIdRequest,
  parseRetryRequest,
  parseSubmitRequest,
} from '../src/main/ipc-params.ts';

const UUID = '11111111-1111-4111-8111-111111111111';

test('合法 UUID 被识别', () => {
  assert.equal(isUuid(UUID), true);
  assert.equal(isUuid('not-a-uuid'), false);
  assert.equal(isUuid('../../etc/passwd'), false);
  assert.equal(isUuid(''), false);
  assert.equal(isUuid(123), false);
});

test('提交请求：合法参数通过', () => {
  const parsed = parseSubmitRequest({
    selectionIds: ['sel-1'],
    focus: 'summary',
    consent: true,
  });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.request.focus, 'summary');
});

test('提交请求：consent 不为 true 时拒绝', () => {
  const parsed = parseSubmitRequest({
    selectionIds: ['sel-1'],
    focus: 'summary',
    consent: false,
  });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'INVALID_INPUT');
});

test('提交请求：非法 focus 被拒绝', () => {
  const parsed = parseSubmitRequest({
    selectionIds: ['sel-1'],
    focus: 'unknown',
    consent: true,
  });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'INVALID_INPUT');
});

test('提交请求：空选择列表被拒绝', () => {
  const parsed = parseSubmitRequest({ selectionIds: [], focus: 'summary', consent: true });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'INVALID_INPUT');
});

test('提交请求：超过一批上限时报告 FILE_LIMIT_EXCEEDED', () => {
  const selectionIds = Array.from({ length: 11 }, (_, i) => `sel-${i}`);
  const parsed = parseSubmitRequest({ selectionIds, focus: 'summary', consent: true });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'FILE_LIMIT_EXCEEDED');
});

test('提交请求：非对象参数被拒绝', () => {
  assert.equal(parseSubmitRequest(null).ok, false);
  assert.equal(parseSubmitRequest('submit').ok, false);
  assert.equal(parseSubmitRequest(undefined).ok, false);
});

test('取消请求：非法 jobId 被拒绝', () => {
  assert.equal(parseCancelRequest({ jobId: '../escape' }).ok, false);
  assert.equal(parseCancelRequest({ jobId: '' }).ok, false);
  assert.equal(parseCancelRequest({}).ok, false);
  assert.equal(parseCancelRequest({ jobId: UUID }).ok, true);
});

test('重试请求：必须重新确认云处理', () => {
  const parsed = parseRetryRequest({ jobId: UUID, consent: false });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'INVALID_INPUT');
});

test('重试请求：合法参数通过并保留可选的选择 ID', () => {
  const parsed = parseRetryRequest({ jobId: UUID, consent: true, selectionId: 'sel-9' });
  assert.equal(parsed.ok, true);
  if (!parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.request.selectionId, 'sel-9');
});

test('重试请求：非法选择 ID 被拒绝', () => {
  const parsed = parseRetryRequest({ jobId: UUID, consent: true, selectionId: 123 });
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'INVALID_INPUT');
});

test('会议详情请求：非法 meetingId 被拒绝', () => {
  assert.equal(parseMeetingIdRequest({ meetingId: '../secrets' }).ok, false);
  assert.equal(parseMeetingIdRequest({ meetingId: UUID }).ok, true);
});

test('行动项勾选请求：校验 UUID、非负整数下标与布尔值', () => {
  assert.equal(parseActionItemDoneRequest({ meetingId: UUID, actionIndex: 0, done: true }).ok, true);
  assert.equal(parseActionItemDoneRequest({ meetingId: UUID, actionIndex: -1, done: true }).ok, false);
  assert.equal(parseActionItemDoneRequest({ meetingId: UUID, actionIndex: 1.5, done: true }).ok, false);
  assert.equal(parseActionItemDoneRequest({ meetingId: UUID, actionIndex: 0, done: 'yes' }).ok, false);
  assert.equal(parseActionItemDoneRequest({ meetingId: '../x', actionIndex: 0, done: true }).ok, false);
});

test('Markdown 导出请求：校验 UUID 与布尔选项', () => {
  assert.equal(
    parseExportMarkdownRequest({ meetingId: UUID, includeTranscript: false }).ok,
    true
  );
  assert.equal(
    parseExportMarkdownRequest({ meetingId: UUID, includeTranscript: 'no' }).ok,
    false
  );
  assert.equal(
    parseExportMarkdownRequest({ meetingId: 'x', includeTranscript: true }).ok,
    false
  );
});

test('拖放路径：拒绝非字符串、空路径与超限批次', () => {
  assert.equal(parseDroppedPaths(['C:\\a.wav']).ok, true);
  assert.equal(parseDroppedPaths(['C:\\a.wav', 123]).ok, false);
  assert.equal(parseDroppedPaths(['']).ok, false);
  assert.equal(parseDroppedPaths('C:\\a.wav').ok, false);
  const tooMany = Array.from({ length: 11 }, (_, i) => `C:\\${i}.wav`);
  const parsed = parseDroppedPaths(tooMany);
  assert.equal(parsed.ok, false);
  if (parsed.ok) throw new Error('unreachable');
  assert.equal(parsed.code, 'FILE_LIMIT_EXCEEDED');
});
