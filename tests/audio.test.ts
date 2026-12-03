/**
 * audio 验证的针对性回归测试。
 *
 * 覆盖 P2.2 的音频边界要求：无效文件、伪装扩展名、空文件、大小和时长边界。
 *
 * 运行：node --experimental-strip-types --test tests/audio.test.ts
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import {
  MAX_FILE_BYTES,
  validateAudioFile,
  type ValidatedAudio,
} from '../src/main/audio.ts';

const FIXTURES = path.join(import.meta.dirname, 'fixtures');

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'meetingdesk-audio-'));
}

/** 生成指定时长（秒）的 WAV 文件。 */
function makeWav(target: string, seconds: number, sampleRate = 16000): void {
  const dataLen = Math.round(sampleRate * seconds) * 2;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataLen, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataLen, 40);
  fs.writeFileSync(target, buf);
}

async function expectOk(filePath: string): Promise<ValidatedAudio> {
  const result = await validateAudioFile(filePath);
  assert.equal(result.ok, true, `期望通过校验：${filePath}`);
  if (!result.ok) throw new Error('unreachable');
  return result.audio;
}

test('合法 WAV 通过校验并给出时长与哈希', async () => {
  const audio = await expectOk(path.join(FIXTURES, 'sample.wav'));
  assert.equal(audio.fileName, 'sample.wav');
  assert.equal(audio.mime, 'audio/wav');
  assert.equal(audio.durationMs, 1000);
  assert.ok(audio.bytes > 0);
  assert.match(audio.sha256, /^[0-9a-f]{64}$/);
});

test('合法 MP3 通过校验', async () => {
  const audio = await expectOk(path.join(FIXTURES, 'sample.mp3'));
  assert.equal(audio.mime, 'audio/mpeg');
  assert.ok(audio.durationMs >= 100);
});

test('未受支持的扩展名被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'sample.ogg');
  makeWav(target, 1);
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'UNSUPPORTED_AUDIO');
});

test('伪装扩展名被拒绝（WAV 内容改名为 .mp3）', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'fake.mp3');
  fs.copyFileSync(path.join(FIXTURES, 'sample.wav'), target);
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'UNSUPPORTED_AUDIO');
});

test('空文件被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'empty.wav');
  fs.writeFileSync(target, '');
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'UNSUPPORTED_AUDIO');
});

test('损坏音频被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'broken.wav');
  fs.writeFileSync(target, Buffer.from('not really a wav file at all', 'utf8'));
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'UNSUPPORTED_AUDIO');
});

test('源文件不存在时返回 SOURCE_UNAVAILABLE', async () => {
  const result = await validateAudioFile(path.join(tempDir(), 'missing.wav'));
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'SOURCE_UNAVAILABLE');
});

test('时长不足下限被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'tiny.wav');
  makeWav(target, 0.05); // 50ms < 100ms
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'FILE_LIMIT_EXCEEDED');
});

test('时长恰好为下限时通过', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'boundary.wav');
  makeWav(target, 0.1); // 100ms
  const audio = await expectOk(target);
  assert.ok(audio.durationMs >= 100);
});

test('超过大小上限被拒绝', async () => {
  const dir = tempDir();
  const target = path.join(dir, 'huge.wav');
  makeWav(target, 1);
  // 稀疏文件放大到超过上限
  const fd = fs.openSync(target, 'r+');
  fs.ftruncateSync(fd, MAX_FILE_BYTES + 1);
  fs.closeSync(fd);
  const result = await validateAudioFile(target);
  assert.equal(result.ok, false);
  if (result.ok) throw new Error('unreachable');
  assert.equal(result.rejection.code, 'FILE_LIMIT_EXCEEDED');
});

test('同一文件两次校验得到相同哈希', async () => {
  const first = await expectOk(path.join(FIXTURES, 'sample.wav'));
  const second = await expectOk(path.join(FIXTURES, 'sample.wav'));
  assert.equal(first.sha256, second.sha256);
});
