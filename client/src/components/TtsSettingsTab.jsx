import React, { useState } from 'react';
import { TTS_PROVIDER_DEFAULTS, DEFAULT_TTS_CONFIG } from '../utils/storage';

const VOICE_HINTS = {
  openai: { label: '音色 ID', placeholder: '例如 zf_xiaoxiao / alloy' },
  'gpt-sovits': { label: '参考音频路径', placeholder: '服务端路径，例如 ref/narrator.wav' },
  'fish-speech': { label: 'Reference ID', placeholder: '模型 reference_id，留空使用默认' }
};
async function fetchWithTimeout(url, options = {}, timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(url, { ...options, signal: controller.signal }); } finally { clearTimeout(timer); }
}
async function probeDirectTts(baseUrl, provider, apiKey) {
  const headers = apiKey && provider !== 'gpt-sovits' ? { Authorization: `Bearer ${apiKey}` } : {};
  try {
    if (provider === 'openai') {
      let res = await fetchWithTimeout(`${baseUrl}/v1/models`, { headers });
      if (res.status === 404) res = await fetchWithTimeout(`${baseUrl}/health`, { headers });
      if (!res.ok) return { connected: false, voices: [], error: `HTTP ${res.status}` };
      let voices = [];
      try {
        const vRes = await fetchWithTimeout(`${baseUrl}/v1/audio/voices`, { headers });
        if (vRes.ok) {
          const vData = await vRes.json();
          const raw = Array.isArray(vData) ? vData : Array.isArray(vData?.voices) ? vData.voices : [];
          voices = raw.filter((v) => typeof v === 'string').slice(0, 60);
        }
      } catch {}
      return { connected: true, voices, mode: 'direct' };
    }
    if (provider === 'gpt-sovits') {
      await fetchWithTimeout(`${baseUrl}/`);
      return { connected: true, voices: [], mode: 'direct' };
    }
    let res = await fetchWithTimeout(`${baseUrl}/v1/health`, { headers });
    if (res.status === 404) res = await fetchWithTimeout(`${baseUrl}/`, { headers });
    return res.ok ? { connected: true, voices: [], mode: 'direct' } : { connected: false, voices: [], error: `HTTP ${res.status}` };
  } catch (err) {
    if (err.name === 'AbortError') return { connected: false, voices: [], error: '直连探测超时 (4s)' };
    return { connected: false, voices: [], error: `${err.message || 'Failed to fetch'}（请为本地 TTS 开启 CORS 或改用后端代理模式）` };
  }
}

export function TtsSettingsTab({ ttsConfig, setTtsConfig, onPreviewTts, ttsPreviewActive = false, ttsPreviewError = null }) {
  const cfg = { ...DEFAULT_TTS_CONFIG, ...(ttsConfig || {}) };
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState(null);
  const [voices, setVoices] = useState([]);
  const [showApiKey, setShowApiKey] = useState(false);
  const [chipTarget, setChipTarget] = useState('narratorVoice');

  const updateField = (key, value) => setTtsConfig((prev) => ({ ...DEFAULT_TTS_CONFIG, ...(prev || {}), [key]: value }));

  const handleProviderChange = (nextProvider) => {
    const preset = TTS_PROVIDER_DEFAULTS[nextProvider];
    if (!preset) return;
    const presetUrls = Object.values(TTS_PROVIDER_DEFAULTS).map((item) => item.defaultUrl);
    setTtsConfig((prev) => {
      const cur = { ...DEFAULT_TTS_CONFIG, ...(prev || {}) };
      const curUrl = (cur.url || '').trim();
      return { ...cur, provider: nextProvider, url: !curUrl || presetUrls.includes(curUrl) ? preset.defaultUrl : cur.url, format: preset.defaultFormat, model: preset.defaultModel };
    });
    setStatus(null);
    setVoices([]);
  };
  const handleTestConnection = async () => {
    const baseUrl = (cfg.url || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\/.+/i.test(baseUrl)) { setStatus({ connected: false, error: '请输入合法的 http:// 或 https:// 服务地址' }); return; }
    setTesting(true);
    setStatus(null);
    try {
      let result = null;
      if (cfg.directMode !== 'direct') {
        try {
          const query = `url=${encodeURIComponent(baseUrl)}&provider=${encodeURIComponent(cfg.provider)}`;
          const res = await fetch(`/api/tts/status?${query}`, { headers: cfg.apiKey ? { 'x-tts-api-key': cfg.apiKey } : {} });
          if (res.status !== 404) result = { ...(await res.json()), mode: 'proxy' };
        } catch {
          if (cfg.directMode === 'proxy') result = { connected: false, voices: [], error: '无法连接后端代理接口 /api/tts/status' };
        }
        if (!result && cfg.directMode === 'proxy') result = { connected: false, voices: [], error: '后端代理接口不可用 (404)' };
      }
      if (!result) result = await probeDirectTts(baseUrl, cfg.provider, cfg.apiKey);
      setStatus(result);
      if (Array.isArray(result.voices) && result.voices.length > 0) setVoices(result.voices);
    } finally { setTesting(false); }
  };

  const voiceHint = VOICE_HINTS[cfg.provider] || VOICE_HINTS.openai;
  const speedText = `${Number(cfg.speed ?? 1).toFixed(2).replace(/\.?0+$/, '')}x`;
  const voiceMode = cfg.voiceMode === 'dual' ? 'dual' : 'single';
  const isDualMode = voiceMode === 'dual';
  const activeChipTarget = isDualMode ? chipTarget : 'narratorVoice';

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
        <h4 className="settings-section-header" style={{ margin: 0 }}>🎙️ 本地 TTS 双声线语音配音</h4>
        <button type="button" className="hud-button hud-button-sm hud-button-blue" onClick={handleTestConnection} disabled={testing}>
          {testing ? '⚡ 检测中...' : '🔍 测试连接'}
        </button>
      </div>

      <div className="form-group checkbox-row" style={{ display: 'flex', gap: '1.25rem', flexWrap: 'wrap' }}>
        <label className="switch-label">
          <input type="checkbox" checked={Boolean(cfg.enabled)} onChange={(e) => updateField('enabled', e.target.checked)} />
          <span style={{ marginLeft: '0.45rem', fontSize: '0.85rem' }}>启用语音配音</span>
        </label>
        <label className="switch-label">
          <input type="checkbox" checked={Boolean(cfg.autoPlay)} onChange={(e) => updateField('autoPlay', e.target.checked)} />
          <span style={{ marginLeft: '0.45rem', fontSize: '0.85rem' }}>新回合自动朗读</span>
        </label>
      </div>

      <div className="form-row-2col">
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-provider">接口协议预设</label>
          <select id="tts-provider" className="hud-input" value={cfg.provider} onChange={(e) => handleProviderChange(e.target.value)}>
            {Object.entries(TTS_PROVIDER_DEFAULTS).map(([k, item]) => <option key={k} value={k}>{item.label}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-direct-mode">连接路由模式</label>
          <select id="tts-direct-mode" className="hud-input" value={cfg.directMode} onChange={(e) => updateField('directMode', e.target.value)}>
            <option value="auto">自动（优先后端代理，离线直连）</option>
            <option value="proxy">仅后端代理（推荐线上 HTTPS）</option>
            <option value="direct">仅浏览器直连（本地/允许 CORS）</option>
          </select>
        </div>
      </div>

      <div className="form-group">
        <label className="hud-label" htmlFor="tts-url">TTS 服务地址</label>
        <input id="tts-url" type="text" className="hud-input" placeholder={TTS_PROVIDER_DEFAULTS[cfg.provider]?.defaultUrl || 'http://127.0.0.1:8880'} value={cfg.url || ''} onChange={(e) => updateField('url', e.target.value)} />
      </div>

      {status && (
        <div className={`comfy-status-badge ${status.connected ? 'status-ok' : 'status-err'}`}>
          {status.connected ? (
            <div>
              <strong>🟢 TTS 服务已在线</strong> ({status.mode === 'direct' ? '浏览器直连' : '后端代理'})
              {voices.length > 0 && <span style={{ marginLeft: '0.4rem', fontSize: '0.75rem' }}>· 发现 {voices.length} 个音色</span>}
            </div>
          ) : (
            <div><strong>🔴 TTS 连接失败</strong>: {status.error || '无法建立连接'}</div>
          )}
        </div>
      )}

      {(cfg.provider === 'openai' || cfg.provider === 'fish-speech') && (
        <div className={cfg.provider === 'openai' ? 'form-row-2col' : undefined}>
          {cfg.provider === 'openai' && (
            <div className="form-group">
              <label className="hud-label" htmlFor="tts-model">模型名 (Model)</label>
              <input id="tts-model" type="text" className="hud-input" placeholder="kokoro" value={cfg.model || ''} onChange={(e) => updateField('model', e.target.value)} />
            </div>
          )}
          <div className="form-group">
            <label className="hud-label" htmlFor="tts-api-key">API Key (可选)</label>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              <input id="tts-api-key" type={showApiKey ? 'text' : 'password'} className="hud-input" placeholder="Bearer Key（本地服务可留空）" value={cfg.apiKey || ''} onChange={(e) => updateField('apiKey', e.target.value)} autoComplete="new-password" />
              <button type="button" className="hud-button" style={{ padding: '0.4rem 0.6rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }} onClick={() => setShowApiKey((v) => !v)}>
                {showApiKey ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="form-group">
        <label className="hud-label" htmlFor="tts-voice-mode">朗读模式</label>
        <select id="tts-voice-mode" className="hud-input" value={voiceMode} onChange={(e) => updateField('voiceMode', e.target.value)}>
          <option value="single">单人连贯说书（推荐 · 不切对白，不卡顿）</option>
          <option value="dual">旁白 + 对白双声线（按引号自动切分）</option>
        </select>
      </div>

      <div className={isDualMode ? 'form-row-2col' : undefined}>
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-narrator-voice">
            {isDualMode ? `旁白音色 (${voiceHint.label})` : `朗读音色（旁白/风格）(${voiceHint.label})`}
          </label>
          <input id="tts-narrator-voice" type="text" list="tts-voice-list" className="hud-input" placeholder={voiceHint.placeholder} value={cfg.narratorVoice || ''} onChange={(e) => updateField('narratorVoice', e.target.value)} />
        </div>
        {isDualMode && (
          <div className="form-group">
            <label className="hud-label" htmlFor="tts-dialogue-voice">对白音色 (留空跟随旁白)</label>
            <input id="tts-dialogue-voice" type="text" list="tts-voice-list" className="hud-input" placeholder="留空则自动跟随旁白音色" value={cfg.dialogueVoice || ''} onChange={(e) => updateField('dialogueVoice', e.target.value)} />
          </div>
        )}
      </div>

      {voices.length > 0 && (
        <div className="form-group" style={{ marginTop: '-0.25rem' }}>
          <datalist id="tts-voice-list">{voices.map((v) => <option key={v} value={v} />)}</datalist>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.3rem' }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>可用音色快捷填入：</span>
            {isDualMode && [['narratorVoice', '旁白'], ['dialogueVoice', '对白']].map(([field, label]) => (
              <button
                key={field} type="button" className="quick-res-btn"
                style={{
                  fontSize: '0.7rem', padding: '0.12rem 0.45rem',
                  background: chipTarget === field ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                  borderColor: chipTarget === field ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                  color: chipTarget === field ? 'var(--hud-cyan)' : 'var(--text-muted)'
                }}
                onClick={() => setChipTarget(field)}
              >{label}</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap', maxHeight: '76px', overflowY: 'auto' }}>
            {voices.slice(0, 24).map((voice) => (
              <button key={voice} type="button" className="quick-res-btn" style={{ fontSize: '0.72rem', padding: '0.15rem 0.45rem' }} onClick={() => updateField(activeChipTarget, voice)}>{voice}</button>
            ))}
          </div>
        </div>
      )}

      {cfg.provider === 'gpt-sovits' && (
        <>
          <div className={isDualMode ? 'form-row-2col' : undefined}>
            <div className="form-group">
              <label className="hud-label" htmlFor="tts-gs-prompt">{isDualMode ? '旁白参考文本 (可选)' : '参考文本 (可选)'}</label>
              <input id="tts-gs-prompt" type="text" className="hud-input" placeholder="旁白参考音频对应台词" value={cfg.gptSovitsPromptText || ''} onChange={(e) => updateField('gptSovitsPromptText', e.target.value)} />
            </div>
            {isDualMode && (
              <div className="form-group">
                <label className="hud-label" htmlFor="tts-gs-dlg-prompt">对白参考文本 (可选)</label>
                <input id="tts-gs-dlg-prompt" type="text" className="hud-input" placeholder="对白参考音频对应台词" value={cfg.gptSovitsDialoguePromptText || ''} onChange={(e) => updateField('gptSovitsDialoguePromptText', e.target.value)} />
              </div>
            )}
          </div>
          <div className="form-group">
            <label className="hud-label" htmlFor="tts-gs-lang">参考语种 (默认 zh)</label>
            <input id="tts-gs-lang" type="text" className="hud-input" placeholder="zh" value={cfg.gptSovitsPromptLang || ''} onChange={(e) => updateField('gptSovitsPromptLang', e.target.value)} />
          </div>
        </>
      )}
      <div className="form-row-3col">
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-speed">语速 ({speedText})</label>
          <input id="tts-speed" type="range" min="0.7" max="1.5" step="0.05" style={{ width: '100%', accentColor: 'var(--hud-cyan)' }} value={cfg.speed ?? 1.0} onChange={(e) => updateField('speed', Number(e.target.value))} />
        </div>
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-format">音频格式</label>
          <select id="tts-format" className="hud-input" value={cfg.format || 'wav'} onChange={(e) => updateField('format', e.target.value)}>
            <option value="wav">WAV（无头尾静音，最流畅推荐）</option>
            <option value="mp3">MP3</option>
            <option value="opus">OPUS</option>
          </select>
        </div>
        <div className="form-group">
          <label className="hud-label" htmlFor="tts-timeout">超时 (ms)</label>
          <input id="tts-timeout" type="number" min={3000} max={45000} step={1000} className="hud-input" value={cfg.timeoutMs ?? 20000} onChange={(e) => updateField('timeoutMs', Number(e.target.value))} />
        </div>
      </div>

      {onPreviewTts && (
        <div className="form-group" style={{ marginTop: '0.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button type="button" className="hud-button hud-button-sm" onClick={() => onPreviewTts({ ...cfg, voiceMode })} disabled={ttsPreviewActive}>
              {ttsPreviewActive ? '🔊 正在试听...' : (isDualMode ? '🎙️ 试听双声线效果' : '🎙️ 试听朗读效果')}
            </button>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {isDualMode ? '含旁白与“引号对白”切换示例' : '单人连贯说书示例'}
            </span>
          </div>
          {ttsPreviewError && <div style={{ color: 'var(--hud-red, #e06c75)', fontSize: '0.78rem', marginTop: '0.35rem' }}>⚠️ {ttsPreviewError}</div>}
        </div>
      )}
      <div className="settings-guide-card" style={{ marginTop: '0.4rem' }}>
        <span style={{ color: 'var(--hud-cyan)', fontWeight: 600 }}>💡 远程/隧道提示：</span>
        <span>可通过 <code>comfy-tunnel.ps1</code> 增加 <code>-R 127.0.0.1:端口:127.0.0.1:端口</code> 转发本地 TTS，或填写 Colab 临时公网地址。</span>
      </div>
    </>
  );
}
