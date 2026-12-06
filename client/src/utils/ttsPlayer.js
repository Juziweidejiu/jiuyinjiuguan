import { segmentNarrativeToVoiceChunks } from './ttsSegmenter.js';

const VALID_PROVIDERS = ['openai', 'gpt-sovits', 'fish-speech'];
const PROXY_FALLBACK_STATUSES = new Set([404, 405, 501]);
const CONCURRENCY = 2;
const IDLE_STATE = Object.freeze({ status: 'idle', messageKey: null, activeChunkIndex: -1, totalChunks: 0, error: null });

const clampNum = (v, min, max, fb) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Number(v))) : fb);
const createAbortError = (msg = 'Aborted') => Object.assign(new Error(msg), { name: 'AbortError' });

const normalizeBaseUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) throw new Error('TTS 服务地址不能为空');
  let parsed;
  try { parsed = new URL(rawUrl.trim()); } catch { throw new Error('TTS 服务地址格式无效'); }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error(`不支持的 TTS 地址协议: ${parsed.protocol}`);
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
};

export function resolveChunkVoice(ttsConfig = {}, chunk = {}) {
  const narrator = typeof ttsConfig?.narratorVoice === 'string' ? ttsConfig.narratorVoice.trim() : '';
  const dialogue = typeof ttsConfig?.dialogueVoice === 'string' ? ttsConfig.dialogueVoice.trim() : '';
  return chunk?.role === 'dialogue' ? (dialogue || narrator) : narrator;
}

const resolvePromptText = (cfg = {}, chunk = {}) => (
  chunk?.role === 'dialogue' ? (cfg?.gptSovitsDialoguePromptText || cfg?.gptSovitsPromptText || '') : (cfg?.gptSovitsPromptText || '')
);

/** 构造直连模式 TTS 请求参数，与服务端 ttsProxy.js 协议映射一致。 */
export function buildDirectTtsRequest(ttsConfig = {}, chunk = {}) {
  const provider = ttsConfig?.provider || 'openai';
  if (!VALID_PROVIDERS.includes(provider)) throw new Error(`Unsupported TTS provider: ${provider}`);
  const base = normalizeBaseUrl(ttsConfig?.url);
  const text = typeof chunk?.text === 'string' ? chunk.text.trim() : '';
  if (!text) throw new Error('TTS text must be non-empty');

  const voice = resolveChunkVoice(ttsConfig, chunk);
  const speed = clampNum(ttsConfig?.speed, 0.7, 1.5, 1.0);
  const apiKey = typeof ttsConfig?.apiKey === 'string' ? ttsConfig.apiKey.trim() : '';
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey && provider !== 'gpt-sovits') headers.Authorization = `Bearer ${apiKey}`;

  if (provider === 'openai') {
    return { endpoint: `${base}/v1/audio/speech`, headers, body: { model: ttsConfig?.model || 'kokoro', input: text, voice: voice || 'alloy', response_format: ttsConfig?.format || 'mp3', speed } };
  }
  if (provider === 'gpt-sovits') {
    const lang = ttsConfig?.gptSovitsPromptLang || 'zh';
    return { endpoint: `${base}/tts`, headers, body: { text, text_lang: lang, ref_audio_path: voice, prompt_lang: lang, prompt_text: resolvePromptText(ttsConfig, chunk), speed_factor: speed, media_type: ttsConfig?.format || 'wav', streaming_mode: false } };
  }
  const body = { text, format: ttsConfig?.format || 'mp3', normalize: true };
  if (voice) body.reference_id = voice;
  return { endpoint: `${base}/v1/tts`, headers, body };
}

const formatTtsError = (err, modeUsed) => {
  if (modeUsed === 'direct' && (err?.name === 'TypeError' || /failed to fetch|network|cors/i.test(err?.message || ''))) {
    return '直连 TTS 失败（可能被浏览器 CORS 拦截），请为本地 TTS 开启 CORS 或改用后端代理模式。';
  }
  return err?.isTimeout ? 'TTS 合成超时，请检查本地服务状态或适当调大超时时间。' : (err?.message || 'TTS 播放失败');
};

const fetchWithTimeout = async (fetchImpl, endpoint, options, sessionSignal, timeoutMs) => {
  if (!fetchImpl) throw new Error('当前环境不支持 fetch');
  if (sessionSignal.aborted) throw createAbortError();
  const reqCtrl = new AbortController();
  let timedOut = false;
  const onAbort = () => reqCtrl.abort(sessionSignal.reason);
  sessionSignal.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; reqCtrl.abort(new Error('TTS request timed out')); }, timeoutMs);
  try { return await fetchImpl(endpoint, { ...options, signal: reqCtrl.signal }); } catch (err) {
    if (timedOut) throw Object.assign(new Error('TTS request timed out'), { isTimeout: true });
    if (sessionSignal.aborted || err?.name === 'AbortError') throw createAbortError(err?.message);
    throw err;
  } finally { clearTimeout(timer); sessionSignal.removeEventListener('abort', onAbort); }
};

const readAudioBlob = async (res) => {
  if (typeof res.blob === 'function') return res.blob();
  if (typeof res.arrayBuffer === 'function') return new Blob([await res.arrayBuffer()]);
  throw new Error('TTS 响应缺少音频数据');
};

/** 创建双声线音频队列播放器实例（支持依赖注入）。 */
export function createTtsPlayer(deps = {}) {
  const fetchImpl = deps.fetchImpl || (typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : null);
  const AudioImpl = deps.AudioImpl ?? (typeof Audio !== 'undefined' ? Audio : globalThis.Audio);
  const AudioContextImpl = deps.AudioContextImpl ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
  const createObjectURL = deps.createObjectURL ?? globalThis.URL?.createObjectURL?.bind(globalThis.URL);
  const revokeObjectURL = deps.revokeObjectURL ?? globalThis.URL?.revokeObjectURL?.bind(globalThis.URL);

  let state = { ...IDLE_STATE };
  const listeners = new Set();
  const activeObjectUrls = new Set();
  let activeOnStateChange = null, sessionId = 0, abortController = null, currentAudio = null, cancelPlayback = null, audioCtx = null;

  const emitState = (patch) => { state = { ...state, ...patch }; const snap = { ...state }; activeOnStateChange?.(snap); for (const fn of listeners) fn(snap); };
  const releaseUrl = (url) => { if (!url) return; activeObjectUrls.delete(url); try { revokeObjectURL?.(url); } catch { /* ignore */ } };
  const cleanupAudio = () => {
    if (!currentAudio) return;
    const audio = currentAudio;
    currentAudio = null;
    audio.onended = null; audio.onerror = null;
    try { audio.pause?.(); audio.src = ''; } catch { /* ignore */ }
  };
  const unlock = () => {
    try {
      if (!AudioContextImpl) return;
      if (!audioCtx) audioCtx = new AudioContextImpl();
      if (audioCtx.state === 'suspended') audioCtx.resume?.().catch?.(() => {});
      if (typeof audioCtx.createBuffer === 'function' && typeof audioCtx.createBufferSource === 'function') {
        const src = audioCtx.createBufferSource();
        src.buffer = audioCtx.createBuffer(1, 1, 22050);
        if (audioCtx.destination) src.connect(audioCtx.destination);
        src.start?.(0);
      }
    } catch { /* ignore */ }
  };
  const stop = () => {
    sessionId += 1;
    if (abortController) { abortController.abort(); abortController = null; }
    if (cancelPlayback) { const cancel = cancelPlayback; cancelPlayback = null; cancel(); }
    cleanupAudio();
    for (const url of [...activeObjectUrls]) releaseUrl(url);
    emitState({ ...IDLE_STATE });
    activeOnStateChange = null;
  };
  const playAudioUrl = (url, signal) => new Promise((resolve, reject) => {
    if (signal.aborted) return reject(createAbortError());
    if (!AudioImpl) return reject(new Error('当前环境不支持 Audio 播放'));
    const audio = new AudioImpl(url);
    currentAudio = audio;
    let settled = false;
    const settle = (fn, arg) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener('abort', onAbort);
      audio.onended = null; audio.onerror = null;
      if (cancelPlayback === onAbort) cancelPlayback = null;
      if (currentAudio === audio) currentAudio = null;
      fn(arg);
    };
    const onAbort = () => { try { audio.pause?.(); audio.src = ''; } catch { /* ignore */ } settle(reject, createAbortError()); };
    cancelPlayback = onAbort;
    signal.addEventListener('abort', onAbort, { once: true });
    audio.onended = () => settle(resolve);
    audio.onerror = () => settle(reject, new Error('音频解码或播放失败'));
    try { const ret = audio.play?.(); if (ret?.then) ret.catch((e) => settle(reject, e || new Error('音频播放被拦截'))); } catch (e) { settle(reject, e); }
  });

  const playText = async ({ text, messageKey = null, ttsConfig, isManual = false, onStateChange } = {}) => {
    stop();
    if (!isManual && (!ttsConfig?.enabled || !ttsConfig?.autoPlay)) return { started: false, reason: 'disabled' };
    const singleVoice = ttsConfig?.voiceMode !== 'dual';
    const chunks = segmentNarrativeToVoiceChunks(text, { singleVoice, maxChunkLength: singleVoice ? 220 : 180 });
    if (chunks.length === 0) return { started: false, reason: 'empty' };

    const mySessionId = sessionId;
    const myAbort = new AbortController();
    abortController = myAbort;
    activeOnStateChange = typeof onStateChange === 'function' ? onStateChange : null;
    const timeoutMs = clampNum(ttsConfig?.timeoutMs, 3000, 45000, 20000);
    const directMode = ['auto', 'proxy', 'direct'].includes(ttsConfig?.directMode) ? ttsConfig.directMode : 'auto';
    let proxyUnavailable = false;

    const requestChunk = async (chunk) => {
      let modeUsed = directMode === 'direct' || (directMode === 'auto' && proxyUnavailable) ? 'direct' : 'proxy';
      try {
        if (modeUsed === 'proxy') {
          const payload = {
            text: chunk.text, voice: resolveChunkVoice(ttsConfig, chunk), provider: ttsConfig?.provider || 'openai', url: ttsConfig?.url || '', apiKey: ttsConfig?.apiKey || '',
            model: ttsConfig?.model || '', speed: clampNum(ttsConfig?.speed, 0.7, 1.5, 1.0), format: ttsConfig?.format || '', promptText: resolvePromptText(ttsConfig, chunk), promptLang: ttsConfig?.gptSovitsPromptLang || 'zh', timeoutMs
          };
          try {
            const res = await fetchWithTimeout(fetchImpl, '/api/tts/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }, myAbort.signal, timeoutMs);
            if (res.ok) return { blob: await readAudioBlob(res), modeUsed };
            if (directMode === 'auto' && PROXY_FALLBACK_STATUSES.has(res.status)) proxyUnavailable = true;
            else throw new Error(`TTS 代理返回错误 (${res.status})`);
          } catch (err) {
            if (directMode === 'auto' && err?.name !== 'AbortError' && !err?.isTimeout && !String(err?.message || '').startsWith('TTS 代理返回错误')) proxyUnavailable = true;
            else throw err;
          }
        }
        modeUsed = 'direct';
        const req = buildDirectTtsRequest(ttsConfig, chunk);
        const res = await fetchWithTimeout(fetchImpl, req.endpoint, { method: 'POST', headers: req.headers, body: JSON.stringify(req.body) }, myAbort.signal, timeoutMs);
        if (!res.ok) throw new Error(`TTS 服务返回错误 (${res.status})`);
        return { blob: await readAudioBlob(res), modeUsed };
      } catch (err) { return { error: err, modeUsed }; }
    };

    const slots = new Array(chunks.length);
    let nextFetch = 0, inFlight = 0, curIdx = 0, playingStarted = false;
    const schedule = () => {
      if (mySessionId !== sessionId || myAbort.signal.aborted) return;
      while (inFlight < CONCURRENCY && nextFetch < chunks.length && (nextFetch - curIdx - (playingStarted ? 1 : 0)) < CONCURRENCY) {
        const idx = nextFetch++;
        inFlight += 1;
        slots[idx] = requestChunk(chunks[idx]).then((res) => {
          inFlight -= 1;
          if (res.blob && mySessionId === sessionId && !myAbort.signal.aborted) {
            if (!createObjectURL) return { error: new Error('当前环境不支持 createObjectURL'), modeUsed: res.modeUsed };
            const url = createObjectURL(res.blob);
            activeObjectUrls.add(url);
            schedule();
            return { url, modeUsed: res.modeUsed };
          }
          schedule();
          return res;
        });
      }
    };
    const failSession = (idx, err, modeUsed) => {
      const msg = formatTtsError(err, modeUsed);
      if (mySessionId === sessionId) {
        myAbort.abort();
        if (abortController === myAbort) abortController = null;
        cleanupAudio();
        for (const url of [...activeObjectUrls]) releaseUrl(url);
        if (isManual) emitState({ status: 'error', messageKey, activeChunkIndex: idx, totalChunks: chunks.length, error: msg });
        else { emitState({ ...IDLE_STATE }); activeOnStateChange = null; }
      }
      return { started: false, reason: 'error', error: msg };
    };

    emitState({ status: 'loading', messageKey, activeChunkIndex: 0, totalChunks: chunks.length, error: null });
    schedule();
    for (let i = 0; i < chunks.length; i += 1) {
      curIdx = i; playingStarted = false; schedule();
      const result = await slots[i];
      if (mySessionId !== sessionId || myAbort.signal.aborted) { if (result?.url) releaseUrl(result.url); return { started: true, reason: 'aborted' }; }
      if (result?.error) return failSession(i, result.error, result.modeUsed);
      playingStarted = true; schedule();
      emitState({ status: 'playing', messageKey, activeChunkIndex: i, totalChunks: chunks.length, error: null });
      try { await playAudioUrl(result.url, myAbort.signal); } catch (err) {
        releaseUrl(result.url);
        if (mySessionId !== sessionId || myAbort.signal.aborted || err?.name === 'AbortError') return { started: true, reason: 'aborted' };
        return failSession(i, err, result.modeUsed);
      }
      releaseUrl(result.url);
    }
    if (mySessionId === sessionId) {
      if (abortController === myAbort) abortController = null;
      emitState({ ...IDLE_STATE });
      activeOnStateChange = null;
    }
    return { started: true };
  };
  return {
    unlock, stop, playText, getState: () => ({ ...state }),
    subscribe: (fn) => { if (typeof fn !== 'function') return () => {}; listeners.add(fn); return () => listeners.delete(fn); }
  };
}

export const ttsPlayer = createTtsPlayer();
