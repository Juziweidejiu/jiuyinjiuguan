import fs from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { resolveChunkVoice, buildDirectTtsRequest, createTtsPlayer } from './ttsPlayer.js';

const baseCfg = {
  enabled: true, autoPlay: true, provider: 'openai', url: 'http://127.0.0.1:8880/',
  directMode: 'auto', apiKey: 'sk-test', model: 'kokoro',
  narratorVoice: 'zf_xiaoxiao', dialogueVoice: '', speed: 1.1, format: 'mp3', timeoutMs: 5000
};

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
};

const makeAudioMock = (instances = []) => class MockAudio {
  constructor(src) {
    this.src = src;
    this.paused = false;
    this.onended = null;
    this.onerror = null;
    this.play = vi.fn(() => Promise.resolve());
    this.pause = vi.fn(() => { this.paused = true; });
    instances.push(this);
  }
};

describe('buildDirectTtsRequest & resolveChunkVoice', () => {
  it('按旁白/对白切换音色并在 dialogueVoice 为空时回落 narratorVoice', () => {
    expect(resolveChunkVoice(baseCfg, { role: 'dialogue', text: '住手' })).toBe('zf_xiaoxiao');
    const twoVoiceCfg = { ...baseCfg, dialogueVoice: 'zm_yunjian' };
    expect(resolveChunkVoice(twoVoiceCfg, { role: 'narrator', text: '夜风呼啸' })).toBe('zf_xiaoxiao');
    expect(resolveChunkVoice(twoVoiceCfg, { role: 'dialogue', text: '来者何人' })).toBe('zm_yunjian');
  });

  it('正确构造 openai / gpt-sovits / fish-speech 三种直连请求', () => {
    const oa = buildDirectTtsRequest(baseCfg, { role: 'narrator', text: '夜色深沉。' });
    expect(oa).toEqual({
      endpoint: 'http://127.0.0.1:8880/v1/audio/speech',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sk-test' },
      body: { model: 'kokoro', input: '夜色深沉。', voice: 'zf_xiaoxiao', response_format: 'mp3', speed: 1.1 }
    });

    const gs = buildDirectTtsRequest({
      ...baseCfg, provider: 'gpt-sovits', url: 'http://127.0.0.1:9880', format: 'wav',
      dialogueVoice: 'dlg.wav', gptSovitsPromptText: '旁白参考', gptSovitsDialoguePromptText: '', gptSovitsPromptLang: 'zh'
    }, { role: 'dialogue', text: '拔剑吧' });
    expect(gs.endpoint).toBe('http://127.0.0.1:9880/tts');
    expect(gs.headers.Authorization).toBeUndefined();
    expect(gs.body).toEqual({
      text: '拔剑吧', text_lang: 'zh', ref_audio_path: 'dlg.wav', prompt_lang: 'zh',
      prompt_text: '旁白参考', speed_factor: 1.1, media_type: 'wav', streaming_mode: false
    });

    const fsReq = buildDirectTtsRequest({ ...baseCfg, provider: 'fish-speech', url: 'http://127.0.0.1:8080' }, { role: 'narrator', text: '风起' });
    expect(fsReq).toEqual({
      endpoint: 'http://127.0.0.1:8080/v1/tts',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sk-test' },
      body: { text: '风起', format: 'mp3', normalize: true, reference_id: 'zf_xiaoxiao' }
    });
  });
});

describe('createTtsPlayer', () => {
  it('auto 模式下代理 404 自动回落直连并播放；502 不重复直连', async () => {
    const audios = [];
    const revoked = [];
    const fetchImpl = vi.fn(async (url) => {
      if (url === '/api/tts/speak') return { ok: false, status: 404 };
      return { ok: true, status: 200, blob: async () => new Blob(['ok']) };
    });
    const player = createTtsPlayer({
      fetchImpl, AudioImpl: makeAudioMock(audios),
      createObjectURL: () => 'blob:chunk-0', revokeObjectURL: (u) => revoked.push(u)
    });

    const playPromise = player.playText({ text: '黑衣人缓缓转身。', messageKey: 'm1', ttsConfig: baseCfg });
    await vi.waitFor(() => expect(audios.length).toBe(1));
    expect(fetchImpl).toHaveBeenNthCalledWith(1, '/api/tts/speak', expect.any(Object));
    expect(fetchImpl).toHaveBeenNthCalledWith(2, 'http://127.0.0.1:8880/v1/audio/speech', expect.any(Object));
    audios[0].onended();
    expect(await playPromise).toEqual({ started: true });
    expect(revoked).toEqual(['blob:chunk-0']);
    expect(player.getState().status).toBe('idle');

    const failFetch = vi.fn(async () => ({ ok: false, status: 502 }));
    const p2 = createTtsPlayer({ fetchImpl: failFetch, AudioImpl: makeAudioMock(), createObjectURL: () => 'blob:x', revokeObjectURL: () => {} });
    const res2 = await p2.playText({ text: '代理报错测试', ttsConfig: baseCfg, isManual: true });
    expect(res2.started).toBe(false);
    expect(failFetch).toHaveBeenCalledTimes(1);
    expect(p2.getState().status).toBe('error');
  });

  it('并发预加载限制在 2 路，第 0 段到达即播且按序释放 ObjectURL', async () => {
    const reqs = [deferred(), deferred(), deferred(), deferred()];
    const audios = [];
    const revoked = [];
    let reqIdx = 0;
    const fetchImpl = vi.fn(() => reqs[reqIdx++].promise);
    const player = createTtsPlayer({
      fetchImpl, AudioImpl: makeAudioMock(audios),
      createObjectURL: (() => { let n = 0; return () => `blob:${n++}`; })(),
      revokeObjectURL: (u) => revoked.push(u)
    });

    const text = '第一段旁白足够长以免被合并。\n“第二段对白也足够长不会合并。”\n第三段旁白同样保持独立长度。\n“第四段对白压轴出场收尾。”';
    const run = player.playText({ text, messageKey: 'm2', ttsConfig: { ...baseCfg, voiceMode: 'dual', directMode: 'direct' } });
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2));

    reqs[0].resolve({ ok: true, blob: async () => new Blob(['0']) });
    await vi.waitFor(() => expect(audios.length).toBe(1));
    expect(audios[0].src).toBe('blob:0');
    expect(fetchImpl).toHaveBeenCalledTimes(3);

    reqs[1].resolve({ ok: true, blob: async () => new Blob(['1']) });
    reqs[2].resolve({ ok: true, blob: async () => new Blob(['2']) });
    await Promise.resolve();
    expect(fetchImpl).toHaveBeenCalledTimes(3);

    audios[0].onended();
    await vi.waitFor(() => expect(audios.length).toBe(2));
    expect(revoked).toContain('blob:0');
    expect(audios[1].src).toBe('blob:1');
    expect(fetchImpl).toHaveBeenCalledTimes(4);

    reqs[3].resolve({ ok: true, blob: async () => new Blob(['3']) });
    audios[1].onended();
    await vi.waitFor(() => expect(audios.length).toBe(3));
    audios[2].onended();
    await vi.waitFor(() => expect(audios.length).toBe(4));
    audios[3].onended();
    expect(await run).toEqual({ started: true });
    expect(revoked).toEqual(['blob:0', 'blob:1', 'blob:2', 'blob:3']);
  });

  it('stop() 立即中止在途 AbortSignal、停播 Audio 并释放已缓存 ObjectURL', async () => {
    const signals = [];
    const audios = [];
    const revoked = [];
    const events = [];
    const pend1 = deferred();
    let idx = 0;
    const fetchImpl = vi.fn((_, opts) => {
      signals.push(opts.signal);
      return idx++ === 0 ? Promise.resolve({ ok: true, blob: async () => new Blob(['0']) }) : pend1.promise;
    });
    const player = createTtsPlayer({
      fetchImpl, AudioImpl: makeAudioMock(audios),
      createObjectURL: () => 'blob:active-0', revokeObjectURL: (u) => revoked.push(u)
    });
    const unsub = player.subscribe((s) => events.push(s.status));

    const run = player.playText({ text: '第一段足够长的旁白文本。\n“第二段足够长的对白文本。”', messageKey: 'm3', ttsConfig: { ...baseCfg, voiceMode: 'dual', directMode: 'direct' } });
    await vi.waitFor(() => expect(audios.length).toBe(1));
    player.stop();
    expect(signals[1].aborted).toBe(true);
    expect(audios[0].pause).toHaveBeenCalled();
    expect(revoked).toContain('blob:active-0');
    expect(player.getState()).toEqual({ status: 'idle', messageKey: null, activeChunkIndex: -1, totalChunks: 0, error: null });
    expect(events[events.length - 1]).toBe('idle');
    unsub();
    pend1.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    await run;
  });

  it('自动模式失败静默归 idle；手动模式直连 TypeError 给出 CORS 与代理提示；绝不使用 speechSynthesis', async () => {
    const autoPlayer = createTtsPlayer({ fetchImpl: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')), AudioImpl: makeAudioMock() });
    expect(await autoPlayer.playText({ text: '黑衣人冷笑。', ttsConfig: { ...baseCfg, enabled: false } })).toEqual({ started: false, reason: 'disabled' });
    const autoRes = await autoPlayer.playText({ text: '黑衣人冷笑。', ttsConfig: { ...baseCfg, directMode: 'direct' }, isManual: false });
    expect(autoRes.started).toBe(false);
    expect(autoPlayer.getState()).toEqual({ status: 'idle', messageKey: null, activeChunkIndex: -1, totalChunks: 0, error: null });

    const manualStates = [];
    const manualRes = await autoPlayer.playText({
      text: '黑衣人冷笑。', messageKey: 'm4', ttsConfig: { ...baseCfg, directMode: 'direct' }, isManual: true,
      onStateChange: (s) => manualStates.push(s)
    });
    expect(manualRes.started).toBe(false);
    expect(autoPlayer.getState().status).toBe('error');
    expect(autoPlayer.getState().error).toContain('CORS');
    expect(autoPlayer.getState().error).toContain('代理');
    expect(manualStates.at(-1).status).toBe('error');

    const resume = vi.fn(() => Promise.resolve());
    const start = vi.fn();
    class MockCtx {
      constructor() { this.state = 'suspended'; this.destination = {}; this.resume = resume; }
      createBuffer() { return {}; }
      createBufferSource() { return { buffer: null, connect: vi.fn(), start }; }
    }
    const unlockPlayer = createTtsPlayer({ AudioContextImpl: MockCtx });
    unlockPlayer.unlock();
    expect(resume).toHaveBeenCalled();
    expect(start).toHaveBeenCalledWith(0);

    const srcCode = fs.readFileSync(new URL('./ttsPlayer.js', import.meta.url), 'utf8');
    expect(srcCode).not.toMatch(/speechSynthesis/i);
  });

  it('voiceMode: dual 按旁白/对白切换音色；timeoutMs 默认 20000 且支持至 45000', async () => {
    const payloads = [];
    const audios = [];
    const fetchImpl = vi.fn(async (_url, opts) => {
      payloads.push(JSON.parse(opts.body));
      return { ok: true, status: 200, blob: async () => new Blob(['ok']) };
    });
    const player = createTtsPlayer({
      fetchImpl, AudioImpl: makeAudioMock(audios),
      createObjectURL: (() => { let n = 0; return () => `blob:d-${n++}`; })(),
      revokeObjectURL: () => {}
    });

    const dualRun = player.playText({
      text: '黑衣人冷笑。\n“拔剑吧！”',
      ttsConfig: { ...baseCfg, voiceMode: 'dual', directMode: 'proxy', dialogueVoice: 'zm_yunjian', timeoutMs: 45000 }
    });
    await vi.waitFor(() => expect(audios.length).toBe(1));
    audios[0].onended();
    await vi.waitFor(() => expect(audios.length).toBe(2));
    audios[1].onended();
    expect(await dualRun).toEqual({ started: true });
    expect(payloads).toHaveLength(2);
    expect(payloads[0].voice).toBe('zf_xiaoxiao');
    expect(payloads[1].voice).toBe('zm_yunjian');
    expect(payloads[0].timeoutMs).toBe(45000);

    payloads.length = 0;
    const { timeoutMs: _omit, ...noTimeoutCfg } = baseCfg;
    const defaultRun = player.playText({ text: '测试默认超时。', ttsConfig: { ...noTimeoutCfg, directMode: 'proxy' } });
    await vi.waitFor(() => expect(audios.length).toBe(3));
    audios[2].onended();
    await defaultRun;
    expect(payloads[0].timeoutMs).toBe(20000);

    payloads.length = 0;
    const clampRun = player.playText({ text: '测试超时上限。', ttsConfig: { ...baseCfg, directMode: 'proxy', timeoutMs: 90000 } });
    await vi.waitFor(() => expect(audios.length).toBe(4));
    audios[3].onended();
    await clampRun;
    expect(payloads[0].timeoutMs).toBe(45000);
  });

  it('voiceMode: single 或未设置时遇到引号对白不切分，统一用 narratorVoice 合成', async () => {
    const payloads = [];
    const audios = [];
    const fetchImpl = vi.fn(async (_url, opts) => {
      payloads.push(JSON.parse(opts.body));
      return { ok: true, status: 200, blob: async () => new Blob(['ok']) };
    });
    const player = createTtsPlayer({
      fetchImpl, AudioImpl: makeAudioMock(audios),
      createObjectURL: (() => { let n = 0; return () => `blob:s-${n++}`; })(),
      revokeObjectURL: () => {}
    });

    const text = '黑衣人缓缓转身，目光森寒：“来者何人，报上名来！”夜风掠过檐角。';
    const singleRun = player.playText({
      text,
      ttsConfig: { ...baseCfg, voiceMode: 'single', directMode: 'proxy', dialogueVoice: 'zm_yunjian' }
    });
    await vi.waitFor(() => expect(audios.length).toBe(1));
    audios[0].onended();
    expect(await singleRun).toEqual({ started: true });
    expect(payloads).toHaveLength(1);
    expect(payloads[0].voice).toBe('zf_xiaoxiao');

    payloads.length = 0;
    const omittedRun = player.playText({
      text,
      ttsConfig: { ...baseCfg, directMode: 'proxy', dialogueVoice: 'zm_yunjian' }
    });
    await vi.waitFor(() => expect(audios.length).toBe(2));
    audios[1].onended();
    expect(await omittedRun).toEqual({ started: true });
    expect(payloads).toHaveLength(1);
    expect(payloads[0].voice).toBe('zf_xiaoxiao');
  });
});
