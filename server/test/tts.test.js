import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../index.js';
import {
  VALID_TTS_PROVIDERS, normalizeTtsBaseUrl, buildTtsUpstreamSpec, probeTtsStatus, synthesizeTtsSpeech
} from '../utils/ttsProxy.js';

let server;
let baseUrl;
let mockServer;
let mockUrl;
let mockHandler = (_req, res) => { res.writeHead(404).end('not found'); };

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => { baseUrl = `http://127.0.0.1:${server.address().port}`; resolve(); });
  });
  await new Promise((resolve) => {
    mockServer = http.createServer((req, res) => mockHandler(req, res));
    mockServer.listen(0, '127.0.0.1', () => { mockUrl = `http://127.0.0.1:${mockServer.address().port}`; resolve(); });
  });
});

after(async () => {
  await Promise.all([
    new Promise((resolve) => (server ? server.close(resolve) : resolve())),
    new Promise((resolve) => (mockServer ? mockServer.close(resolve) : resolve()))
  ]);
});

test('normalizeTtsBaseUrl validates protocols and trims trailing slashes', () => {
  assert.deepEqual(VALID_TTS_PROVIDERS, ['openai', 'gpt-sovits', 'fish-speech']);
  assert.equal(normalizeTtsBaseUrl('http://127.0.0.1:8880///'), 'http://127.0.0.1:8880');
  assert.equal(normalizeTtsBaseUrl('https://tts.example.com/api/'), 'https://tts.example.com/api');
  assert.throws(() => normalizeTtsBaseUrl('ftp://127.0.0.1:8880'), /Unsupported TTS URL protocol/);
  assert.throws(() => normalizeTtsBaseUrl('javascript:alert(1)'), /Unsupported TTS URL protocol/);
  assert.throws(() => normalizeTtsBaseUrl('   '), /required/);
});

test('buildTtsUpstreamSpec maps openai, gpt-sovits, and fish-speech protocols', () => {
  const openaiSpec = buildTtsUpstreamSpec({
    provider: 'openai', url: 'http://127.0.0.1:8880/', text: '黑衣人冷哼一声。',
    voice: 'zf_xiaoxiao', apiKey: 'sk-test', speed: 2.5
  });
  assert.equal(openaiSpec.url, 'http://127.0.0.1:8880/v1/audio/speech');
  assert.equal(openaiSpec.headers.Authorization, 'Bearer sk-test');
  assert.deepEqual(openaiSpec.body, { model: 'kokoro', input: '黑衣人冷哼一声。', voice: 'zf_xiaoxiao', response_format: 'mp3', speed: 1.5 });

  const sovitsSpec = buildTtsUpstreamSpec({
    provider: 'gpt-sovits', url: 'http://127.0.0.1:9880', text: '剑气纵横。',
    voice: 'ref.wav', promptText: '参考台词', promptLang: 'zh', speed: 0.3
  });
  assert.equal(sovitsSpec.url, 'http://127.0.0.1:9880/tts');
  assert.deepEqual(sovitsSpec.body, {
    text: '剑气纵横。', text_lang: 'zh', ref_audio_path: 'ref.wav', prompt_lang: 'zh',
    prompt_text: '参考台词', speed_factor: 0.7, media_type: 'wav', streaming_mode: false
  });

  const fishNoVoice = buildTtsUpstreamSpec({
    provider: 'fish-speech', url: 'http://127.0.0.1:8080', text: '你好', voice: '', apiKey: 'fish-key'
  });
  assert.equal(fishNoVoice.url, 'http://127.0.0.1:8080/v1/tts');
  assert.equal(fishNoVoice.headers.Authorization, 'Bearer fish-key');
  assert.equal('reference_id' in fishNoVoice.body, false);
  assert.deepEqual(fishNoVoice.body, { text: '你好', format: 'mp3', normalize: true });

  assert.throws(() => buildTtsUpstreamSpec({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '   ' }), /non-empty/);
  assert.throws(() => buildTtsUpstreamSpec({ provider: 'unknown', url: 'http://127.0.0.1:8880', text: 'hi' }), /Unsupported TTS provider/);
});

test('probeTtsStatus handles openai fallback, gpt-sovits, fish-speech, and disconnects', async () => {
  const openaiRes = await probeTtsStatus({
    url: 'http://127.0.0.1:8880', provider: 'openai',
    fetchImpl: async (u) => {
      if (u.endsWith('/v1/models')) return new Response('no', { status: 404 });
      if (u.endsWith('/health')) return new Response('ok', { status: 200 });
      if (u.endsWith('/v1/audio/voices')) return Response.json({ voices: Array.from({ length: 70 }, (_, i) => `v_${i}`) });
      return new Response('', { status: 404 });
    }
  });
  assert.equal(openaiRes.connected, true);
  assert.equal(openaiRes.voices.length, 60);

  const sovitsOk = await probeTtsStatus({
    url: 'http://127.0.0.1:9880', provider: 'gpt-sovits',
    fetchImpl: async () => new Response('not found', { status: 404 })
  });
  assert.equal(sovitsOk.connected, true);

  const fishOk = await probeTtsStatus({
    url: 'http://127.0.0.1:8080', provider: 'fish-speech',
    fetchImpl: async (u) => new Response('ok', { status: u.endsWith('/v1/health') ? 404 : 200 })
  });
  assert.equal(fishOk.connected, true);

  const failed = await probeTtsStatus({
    url: 'http://127.0.0.1:9880', provider: 'gpt-sovits',
    fetchImpl: async () => { throw new Error('ECONNREFUSED'); }
  });
  assert.equal(failed.connected, false);
  assert.match(failed.error, /ECONNREFUSED/);
});

test('synthesizeTtsSpeech handles success, upstream 500 -> 502, and timeout -> 504', async () => {
  const audioBytes = Uint8Array.from([1, 2, 3, 4]);
  const ok = await synthesizeTtsSpeech({
    provider: 'openai', url: 'http://127.0.0.1:8880', text: '测试语音',
    fetchImpl: async () => new Response(audioBytes, { status: 200, headers: { 'content-type': 'audio/mpeg' } })
  });
  assert.equal(ok.contentType, 'audio/mpeg');
  assert.deepEqual(ok.buffer, Buffer.from(audioBytes));

  await assert.rejects(
    () => synthesizeTtsSpeech({
      provider: 'openai', url: 'http://127.0.0.1:8880', text: '测试失败',
      fetchImpl: async () => new Response('boom', { status: 500 })
    }),
    (err) => err.status === 502 && /500/.test(err.message)
  );

  await assert.rejects(
    () => synthesizeTtsSpeech({
      provider: 'openai', url: 'http://127.0.0.1:8880', text: '测试超时', timeoutMs: 1000,
      fetchImpl: (_u, opts) => new Promise((_r, reject) => {
        opts.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      })
    }),
    (err) => err.status === 504
  );
});

test('synthesizeTtsSpeech defaults timeoutMs to 20000 and clamps within [3000, 45000]', async () => {
  const recordedDelays = [];
  const origSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, delay, ...args) => {
    recordedDelays.push(delay);
    return origSetTimeout(fn, delay, ...args);
  };
  try {
    const okFetch = async () => new Response(Uint8Array.from([1]), { status: 200, headers: { 'content-type': 'audio/wav' } });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '默认', fetchImpl: okFetch });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '三万', timeoutMs: 30000, fetchImpl: okFetch });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '上限', timeoutMs: 45000, fetchImpl: okFetch });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '超上限', timeoutMs: 90000, fetchImpl: okFetch });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '非法值', timeoutMs: 'bad', fetchImpl: okFetch });
    await synthesizeTtsSpeech({ provider: 'openai', url: 'http://127.0.0.1:8880', text: '过小', timeoutMs: 500, fetchImpl: okFetch });
  } finally {
    globalThis.setTimeout = origSetTimeout;
  }
  assert.deepEqual(recordedDelays, [20000, 30000, 45000, 45000, 20000, 3000]);
});

test('GET /api/tts/status and POST /api/tts/speak end-to-end routes', async () => {
  const badStatus = await fetch(`${baseUrl}/api/tts/status?url=ftp://bad&provider=openai`);
  assert.equal(badStatus.status, 400);
  assert.equal((await badStatus.json()).connected, false);

  let capturedAuth = '';
  mockHandler = (req, res) => {
    if (req.url === '/v1/models') {
      capturedAuth = req.headers.authorization || '';
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ data: [] }));
    }
    if (req.url === '/v1/audio/voices') {
      return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(['alloy', 'zf_xiaoxiao']));
    }
    if (req.url === '/v1/audio/speech') {
      return res.writeHead(200, { 'Content-Type': 'audio/mpeg' }).end(Buffer.from('MOCK_MP3_DATA'));
    }
    res.writeHead(404).end();
  };

  const statusRes = await fetch(`${baseUrl}/api/tts/status?url=${encodeURIComponent(mockUrl)}&provider=openai`, {
    headers: { 'x-tts-api-key': 'secret-key' }
  });
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.connected, true);
  assert.deepEqual(statusJson.voices, ['alloy', 'zf_xiaoxiao']);
  assert.equal(capturedAuth, 'Bearer secret-key');

  const badSpeak = await fetch(`${baseUrl}/api/tts/speak`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '  ', url: mockUrl, provider: 'openai' })
  });
  assert.equal(badSpeak.status, 400);

  const speakRes = await fetch(`${baseUrl}/api/tts/speak`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: '剑来！', url: mockUrl, provider: 'openai', voice: 'zf_xiaoxiao' })
  });
  assert.equal(speakRes.status, 200);
  assert.equal(speakRes.headers.get('content-type'), 'audio/mpeg');
  assert.equal(Buffer.from(await speakRes.arrayBuffer()).toString(), 'MOCK_MP3_DATA');
});
