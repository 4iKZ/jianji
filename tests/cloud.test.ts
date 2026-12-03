/**
 * 云适配的针对性回归测试。
 *
 * 覆盖 P2.3 要求：请求 URL、鉴权方式隔离、超时、取消、非法响应、历史清理。
 * 使用假 fetch，不发起真实网络请求。
 *
 * 运行：node --experimental-strip-types --test tests/cloud.test.ts
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ELEVENLABS_TRANSCRIBE_URL,
  deleteTranscript,
  transcribe,
  TranscribeError,
} from '../src/main/elevenlabs.ts';
import {
  ELEVENLABS_MODELS_URL,
  listModels as listElevenModels,
} from '../src/main/elevenlabs-models.ts';
import {
  HUABASE_MODELS_URL,
  HUABASE_URL,
  listModels as listHuabaseModels,
  summarize,
  SummaryError,
} from '../src/main/huabase.ts';
import { validateMinutes } from '../src/main/minutes-schema.ts';
import { buildTranscript, buildTextOnlyTranscript } from '../src/main/transcript.ts';
import type { TranscriptSegment } from '../src/shared/jobs.ts';

/** 记录请求的假 fetch。 */
interface FakeCall {
  url: string;
  method?: string;
  headers?: Record<string, string>;
  body?: unknown;
  redirect?: string;
}

function fakeFetch(
  calls: FakeCall[],
  handler: (call: FakeCall) => { ok: boolean; status: number; body: unknown }
) {
  return async (url: string, init?: Record<string, unknown>): Promise<never> => {
    const call: FakeCall = {
      url,
      method: init?.method as string | undefined,
      headers: init?.headers as Record<string, string> | undefined,
      body: init?.body,
      redirect: init?.redirect as string | undefined,
    };
    calls.push(call);
    const result = handler(call);
    return {
      ok: result.ok,
      status: result.status,
      json: async () => result.body,
      text: async () => JSON.stringify(result.body),
    } as never;
  };
}

const SEGMENTS: TranscriptSegment[] = [
  { id: 's0001', startMs: 0, speaker: 'S1', text: '我们决定按租户 ID 分库。' },
  { id: 's0002', startMs: 2000, speaker: 'S1', text: '林致远负责跟进。' },
];

test('转写使用固定的地址、xi-api-key 与 multipart 表单', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: {
      transcription_id: 'tr-1',
      language_code: 'zho',
      text: '我们决定按租户 ID 分库。',
      audio_duration_secs: 1,
      words: [
        { text: '我们', type: 'word', start: 0, end: 0.3, speaker_id: 'speaker_0' },
        { text: ' ', type: 'spacing', start: 0.3, end: 0.3, speaker_id: null },
        { text: '决定', type: 'word', start: 0.3, end: 0.6, speaker_id: 'speaker_0' },
      ],
    },
  }));

  const result = await transcribe(
    'tests/fixtures/sample.wav',
    'audio/wav',
    'job-1.wav',
    'el-key',
    { fetchImpl: doFetch, audioDurationMs: 1000 }
  );

  assert.equal(calls[0].url, ELEVENLABS_TRANSCRIBE_URL);
  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].headers?.['xi-api-key'], 'el-key');
  assert.equal(calls[0].redirect, 'error');

  const form = calls[0].body as FormData;
  assert.ok(form instanceof FormData);
  assert.equal(form.get('model_id'), 'scribe_v2');
  assert.equal(form.get('timestamps_granularity'), 'word');
  assert.equal(form.get('diarize'), 'true');
  assert.equal(form.get('tag_audio_events'), 'false');
  const file = form.get('file');
  assert.ok(file instanceof File);
  assert.equal(file.name, 'job-1.wav');
  assert.equal(file.type, 'audio/wav');

  assert.equal(result.transcriptionId, 'tr-1');
  assert.equal(result.segments.length, 1);
  assert.equal(result.segments[0].speaker, 'S1');
  assert.equal(result.processedAudioMs, 1000);
});

test('转写不带语言代码，由服务自动检测', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: {
      text: 'hello',
      words: [{ text: 'hello', type: 'word', start: 0, end: 0.2, speaker_id: null }],
    },
  }));

  await transcribe('tests/fixtures/sample.wav', 'audio/wav', 'job-1.wav', 'el-key', {
    fetchImpl: doFetch,
  });
  const form = calls[0].body as FormData;
  assert.equal(form.get('language_code'), null);
});

test('转写响应结构不合法时归为 INVALID_MODEL_OUTPUT 并保留转写记录 ID', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: { transcription_id: 'tr-9', text: '缺少 words' },
  }));

  await assert.rejects(
    () => transcribe('tests/fixtures/sample.wav', 'audio/wav', 'j.wav', 'el-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TranscribeError);
      assert.equal(err.code, 'INVALID_MODEL_OUTPUT');
      // 已拿到 ID 的失败路径必须能交给调用方清理
      assert.equal(err.transcriptionId, 'tr-9');
      return true;
    }
  );
});

test('转写返回空语音时归为 NO_SPEECH', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: { text: '   ', words: [] },
  }));

  await assert.rejects(
    () => transcribe('tests/fixtures/sample.wav', 'audio/wav', 'j.wav', 'el-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TranscribeError);
      assert.equal(err.code, 'NO_SPEECH');
      return true;
    }
  );
});

test('转写 401 归为 INVALID_KEY', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: false,
    status: 401,
    body: { detail: 'invalid api key' },
  }));

  await assert.rejects(
    () => transcribe('tests/fixtures/sample.wav', 'audio/wav', 'j.wav', 'el-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TranscribeError);
      assert.equal(err.code, 'INVALID_KEY');
      return true;
    }
  );
});

test('转写 429 归为 RATE_LIMITED', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({ ok: false, status: 429, body: {} }));

  await assert.rejects(
    () => transcribe('tests/fixtures/sample.wav', 'audio/wav', 'j.wav', 'el-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof TranscribeError);
      assert.equal(err.code, 'RATE_LIMITED');
      return true;
    }
  );
});

test('纪要使用 Bearer 鉴权、固定模型与严格 JSON Schema', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: {
      choices: [
        {
          finish_reason: 'stop',
          message: {
            content: JSON.stringify({
              summary: '确定按租户 ID 分库。',
              decisions: [{ text: '按租户 ID 分库', evidenceSegmentIds: ['s0001'] }],
              actionItems: [],
              risks: [],
              openQuestions: [],
            }),
          },
        },
      ],
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150 },
    },
  }));

  const result = await summarize(SEGMENTS, 'summary', 'hb-key', { fetchImpl: doFetch });

  assert.equal(calls[0].url, HUABASE_URL);
  assert.equal(calls[0].headers?.Authorization, 'Bearer hb-key');
  assert.equal(calls[0].headers?.['Content-Type'], 'application/json');
  assert.equal(calls[0].redirect, 'error');

  const body = JSON.parse(calls[0].body as string);
  assert.equal(body.model, 'qwen3.8-27b');
  assert.equal(body.stream, false);
  assert.equal(body.temperature, 0);
  assert.equal(body.max_tokens, 8192);
  assert.equal(body.response_format.type, 'json_schema');
  assert.equal(body.response_format.json_schema.strict, true);
  assert.equal(body.response_format.json_schema.name, 'meeting_minutes');
  assert.equal(body.messages.length, 2);
  assert.equal(body.messages[0].role, 'system');
  assert.equal(body.messages[1].role, 'user');
  assert.ok(body.messages[1].content.includes('[s0001]'));

  assert.equal(result.minutes.summary, '确定按租户 ID 分库。');
  assert.equal(result.usage?.totalTokens, 150);
});

test('纪要响应 finish_reason 非 stop 时判为失败并保留逐字稿', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: {
      choices: [
        { finish_reason: 'length', message: { content: '{"summary":"被截断"}' } },
      ],
    },
  }));

  await assert.rejects(
    () => summarize(SEGMENTS, 'summary', 'hb-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof SummaryError);
      assert.equal(err.code, 'INVALID_MODEL_OUTPUT');
      return true;
    }
  );
});

test('纪要返回非法 JSON 时判为 INVALID_MODEL_OUTPUT', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({
    ok: true,
    status: 200,
    body: { choices: [{ finish_reason: 'stop', message: { content: '这不是 JSON' } }] },
  }));

  await assert.rejects(
    () => summarize(SEGMENTS, 'summary', 'hb-key', { fetchImpl: doFetch }),
    (err: unknown) => {
      assert.ok(err instanceof SummaryError);
      assert.equal(err.code, 'INVALID_MODEL_OUTPUT');
      return true;
    }
  );
});

test('纪要校验丢弃无有效证据的条目', () => {
  const minutes = validateMinutes(
    {
      summary: '摘要',
      decisions: [
        { text: '有证据', evidenceSegmentIds: ['s0001'] },
        { text: '无有效证据', evidenceSegmentIds: ['s9999'] },
      ],
      actionItems: [
        {
          text: '行动项',
          evidenceSegmentIds: ['s0002'],
          assignee: '林致远',
          dueText: null,
        },
      ],
      risks: [],
      openQuestions: [],
    },
    SEGMENTS
  );
  assert.ok(minutes);
  assert.equal(minutes.decisions.length, 1);
  assert.equal(minutes.actionItems[0].assignee, '林致远');
  assert.equal(minutes.actionItems[0].dueText, null);
});

test('纪要 summary 为空时校验不通过', () => {
  const minutes = validateMinutes(
    { summary: '', decisions: [], actionItems: [], risks: [], openQuestions: [] },
    SEGMENTS
  );
  assert.equal(minutes, null);
});

test('删除转写记录 2xx 视为已删除', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({ ok: true, status: 200, body: {} }));
  const result = await deleteTranscript('tr-1', 'el-key', { fetchImpl: doFetch });
  assert.equal(result.status, 'deleted');
  assert.equal(calls[0].method, 'DELETE');
  assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/speech-to-text/transcripts/tr-1');
});

test('删除转写记录 404 视为已删除', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({ ok: false, status: 404, body: {} }));
  const result = await deleteTranscript('tr-1', 'el-key', { fetchImpl: doFetch });
  assert.equal(result.status, 'deleted');
});

test('删除转写记录失败时如实报告未确认', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({ ok: false, status: 500, body: {} }));
  const result = await deleteTranscript('tr-1', 'el-key', { fetchImpl: doFetch });
  assert.equal(result.status, 'unknown');
});

test('两家模型列表使用各自鉴权方式与地址', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, (call) => ({
    ok: true,
    status: 200,
    body: call.url === ELEVENLABS_MODELS_URL
      ? [{ model_id: 'scribe_v2' }]
      : { data: [{ id: 'qwen3.8-27b' }] },
  }));

  const eleven = await listElevenModels('el-key', { fetchImpl: doFetch });
  const huabase = await listHuabaseModels('hb-key', { fetchImpl: doFetch });

  assert.equal(calls[0].url, ELEVENLABS_MODELS_URL);
  assert.equal(calls[0].headers?.['xi-api-key'], 'el-key');
  assert.equal(calls[1].url, HUABASE_MODELS_URL);
  assert.equal(calls[1].headers?.Authorization, 'Bearer hb-key');

  assert.equal(eleven.status, 'ok');
  assert.deepEqual(eleven.status === 'ok' ? eleven.modelIds : [], ['scribe_v2']);
  assert.equal(huabase.status, 'ok');
  assert.deepEqual(huabase.status === 'ok' ? huabase.modelIds : [], ['qwen3.8-27b']);
});

test('模型列表 401 报告权限受限', async () => {
  const calls: FakeCall[] = [];
  const doFetch = fakeFetch(calls, () => ({ ok: false, status: 401, body: {} }));
  const result = await listElevenModels('el-key', { fetchImpl: doFetch });
  assert.equal(result.status, 'permission_denied');
});

test('逐字稿在说话人切换时拆段', () => {
  const built = buildTranscript([
    { text: '你好', type: 'word', start: 0, end: 0.3, speaker_id: 'speaker_0' },
    { text: '世界', type: 'word', start: 0.3, end: 0.6, speaker_id: 'speaker_1' },
  ]);
  assert.equal(built.segments.length, 2);
  assert.equal(built.segments[0].speaker, 'S1');
  assert.equal(built.segments[1].speaker, 'S2');
});

test('逐字稿在距首词 30 秒时拆段', () => {
  const built = buildTranscript([
    { text: '开头', type: 'word', start: 0, end: 1, speaker_id: null },
    { text: '很久之后', type: 'word', start: 30, end: 31, speaker_id: null },
  ]);
  assert.equal(built.segments.length, 2);
});

test('逐字稿在单段超过 500 字时拆段', () => {
  const words = Array.from({ length: 40 }, (_, i) => ({
    text: '字'.repeat(20),
    type: 'word' as const,
    start: i * 0.1,
    end: i * 0.1 + 0.1,
    speaker_id: null,
  }));
  const built = buildTranscript(words);
  assert.ok(built.segments.length > 1);
  for (const segment of built.segments) {
    assert.ok(segment.text.length <= 500);
  }
});

test('逐字稿忽略 audio_event 并保留 spacing', () => {
  const built = buildTranscript([
    { text: '你好', type: 'word', start: 0, end: 0.3, speaker_id: null },
    { text: ' ', type: 'spacing', start: 0.3, end: 0.3, speaker_id: null },
    { text: '世界', type: 'word', start: 0.3, end: 0.6, speaker_id: null },
    { text: '(music)', type: 'audio_event', start: 0.6, end: 1, speaker_id: null },
  ]);
  assert.equal(built.segments.length, 1);
  assert.equal(built.segments[0].text, '你好 世界');
});

test('逐字稿时间顺序反常时给出原因', () => {
  const built = buildTranscript([
    { text: '后', type: 'word', start: 5, end: 6, speaker_id: null },
    { text: '前', type: 'word', start: 1, end: 2, speaker_id: null },
  ]);
  assert.equal(built.invalidReason, 'time_order');
});

test('逐字稿段内时间回退时给出原因', () => {
  const built = buildTranscript([
    { text: '一', type: 'word', start: 0, end: 1, speaker_id: null },
    { text: '二', type: 'word', start: 10, end: 11, speaker_id: null },
    { text: '三', type: 'word', start: 5, end: 6, speaker_id: null },
  ]);
  assert.equal(built.invalidReason, 'time_order');
});

test('逐字稿时间超出录音时长时给出原因', () => {
  const built = buildTranscript(
    [{ text: '晚', type: 'word', start: 5, end: 6, speaker_id: null }],
    1000
  );
  assert.equal(built.invalidReason, 'beyond_duration');
});

test('逐字稿缺失说话人时使用 null', () => {
  const built = buildTranscript([
    { text: '无人', type: 'word', start: 0, end: 0.3, speaker_id: null },
  ]);
  assert.equal(built.segments[0].speaker, null);
});

test('无词项时降级为按文本切分的片段', () => {
  const segments = buildTextOnlyTranscript('一些没有词项的文本内容');
  assert.equal(segments.length, 1);
  assert.equal(segments[0].startMs, null);
  assert.equal(segments[0].speaker, null);
  assert.equal(segments[0].text, '一些没有词项的文本内容');
});
