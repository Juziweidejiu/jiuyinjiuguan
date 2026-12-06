export const VALID_TTS_PROVIDERS = ['openai', 'gpt-sovits', 'fish-speech'];

const httpError = (status, message) => Object.assign(new Error(message), { status });

const clampNumber = (value, min, max, fallback) => {
  const num = Number(value);
  return Number.isFinite(num) ? Math.min(max, Math.max(min, num)) : fallback;
};

const assertValidProvider = (provider) => {
  if (!provider || typeof provider !== 'string' || !VALID_TTS_PROVIDERS.includes(provider)) {
    throw httpError(400, `Unsupported TTS provider: ${provider || '(empty)'}`);
  }
  return provider;
};

export const normalizeTtsBaseUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw httpError(400, 'TTS base URL is required');
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw httpError(400, 'Invalid TTS base URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw httpError(400, `Unsupported TTS URL protocol: ${parsed.protocol}`);
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
};

export const buildTtsUpstreamSpec = ({
  text, voice = '', provider = 'openai', url, apiKey = '',
  model = '', speed = 1.0, format = '', promptText = '', promptLang = 'zh'
} = {}) => {
  const validProvider = assertValidProvider(provider);
  const base = normalizeTtsBaseUrl(url);
  const cleanText = typeof text === 'string' ? text.trim() : '';
  if (!cleanText) throw httpError(400, 'TTS text must be non-empty');

  const clampedSpeed = clampNumber(speed, 0.7, 1.5, 1.0);
  const cleanKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  const cleanVoice = typeof voice === 'string' ? voice.trim() : '';
  const headers = { 'Content-Type': 'application/json' };

  if (validProvider === 'openai') {
    if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
    return {
      url: `${base}/v1/audio/speech`,
      method: 'POST',
      headers,
      body: { model: model || 'kokoro', input: cleanText, voice: cleanVoice || 'alloy', response_format: format || 'mp3', speed: clampedSpeed }
    };
  }
  if (validProvider === 'gpt-sovits') {
    const lang = promptLang || 'zh';
    return {
      url: `${base}/tts`,
      method: 'POST',
      headers,
      body: {
        text: cleanText, text_lang: lang, ref_audio_path: cleanVoice, prompt_lang: lang,
        prompt_text: promptText || '', speed_factor: clampedSpeed, media_type: format || 'wav', streaming_mode: false
      }
    };
  }
  if (cleanKey) headers.Authorization = `Bearer ${cleanKey}`;
  const body = { text: cleanText, format: format || 'mp3', normalize: true };
  if (cleanVoice) body.reference_id = cleanVoice;
  return { url: `${base}/v1/tts`, method: 'POST', headers, body };
};

const extractVoiceNames = (payload) => {
  const list = Array.isArray(payload) ? payload : Array.isArray(payload?.voices) ? payload.voices : [];
  return list.map((item) => (typeof item === 'string' ? item : item?.id || item?.name || item?.voice_id || '')).filter(Boolean).slice(0, 60);
};

export const probeTtsStatus = async ({ url, provider = 'openai', apiKey = '', fetchImpl = fetch } = {}) => {
  const validProvider = assertValidProvider(provider);
  const base = normalizeTtsBaseUrl(url);
  const cleanKey = typeof apiKey === 'string' ? apiKey.trim() : '';
  const headers = cleanKey && validProvider !== 'gpt-sovits' ? { Authorization: `Bearer ${cleanKey}` } : {};
  const voices = [];

  try {
    if (validProvider === 'gpt-sovits') {
      await fetchImpl(`${base}/`, { method: 'GET', signal: AbortSignal.timeout(4000) });
      return { connected: true, provider: validProvider, url: base, voices };
    }
    if (validProvider === 'openai') {
      let res = await fetchImpl(`${base}/v1/models`, { method: 'GET', headers, signal: AbortSignal.timeout(4000) });
      if (res.status === 404) res = await fetchImpl(`${base}/health`, { method: 'GET', headers, signal: AbortSignal.timeout(4000) });
      if (!res.ok) return { connected: false, provider: validProvider, url: base, voices, error: `HTTP ${res.status}` };
      try {
        const voicesRes = await fetchImpl(`${base}/v1/audio/voices`, { method: 'GET', headers, signal: AbortSignal.timeout(4000) });
        if (voicesRes.ok) voices.push(...extractVoiceNames(await voicesRes.json()));
      } catch { /* ignore optional voices endpoint */ }
      return { connected: true, provider: validProvider, url: base, voices };
    }
    let res = await fetchImpl(`${base}/v1/health`, { method: 'GET', headers, signal: AbortSignal.timeout(4000) });
    if (res.status === 404) res = await fetchImpl(`${base}/`, { method: 'GET', headers, signal: AbortSignal.timeout(4000) });
    if (!res.ok) return { connected: false, provider: validProvider, url: base, voices, error: `HTTP ${res.status}` };
    return { connected: true, provider: validProvider, url: base, voices };
  } catch (err) {
    return { connected: false, provider: validProvider, url: base, voices, error: err.message };
  }
};

export const synthesizeTtsSpeech = async ({
  text, voice, provider = 'openai', url, apiKey, model, speed = 1.0,
  format, promptText, promptLang, timeoutMs = 20000, signal, fetchImpl = fetch
} = {}) => {
  const spec = buildTtsUpstreamSpec({ text, voice, provider, url, apiKey, model, speed, format, promptText, promptLang });
  const clampedTimeout = clampNumber(timeoutMs, 3000, 45000, 20000);
  const controller = new AbortController();
  let timedOut = false;

  if (signal?.aborted) throw httpError(499, 'TTS request aborted');
  const onExternalAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onExternalAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; controller.abort(new Error('TTS request timed out')); }, clampedTimeout);

  try {
    const upstreamRes = await fetchImpl(spec.url, {
      method: spec.method, headers: spec.headers, body: JSON.stringify(spec.body), signal: controller.signal
    });
    if (!upstreamRes.ok) {
      const errDetail = (await upstreamRes.text().catch(() => '')).slice(0, 200);
      throw httpError(502, `TTS upstream failed (${upstreamRes.status}): ${errDetail || upstreamRes.statusText || 'Unknown error'}`);
    }
    const buffer = Buffer.from(await upstreamRes.arrayBuffer());
    const fallbackMime = (format || (provider === 'gpt-sovits' ? 'wav' : 'mp3')) === 'wav' ? 'audio/wav' : 'audio/mpeg';
    const contentType = upstreamRes.headers?.get?.('content-type') || fallbackMime;
    return { buffer, contentType };
  } catch (err) {
    if (err?.status) throw err;
    if (timedOut || err?.name === 'TimeoutError') throw httpError(504, 'TTS request timed out');
    if (signal?.aborted) throw httpError(499, 'TTS request aborted');
    throw httpError(502, `TTS upstream failed: ${err.message}`);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onExternalAbort);
  }
};
