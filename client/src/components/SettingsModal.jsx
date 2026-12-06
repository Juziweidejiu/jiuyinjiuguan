import React, { useState, useEffect, useRef } from 'react';
import { getStoredLLMConfig, saveLLMConfig, fetchAndSyncConfig, DEFAULT_COMFY_CONFIG, DEFAULT_TTS_CONFIG, Z_IMAGE_TURBO_WORKFLOW, HIGH_QUALITY_ILLUSTRIOUS_WORKFLOW } from '../utils/storage';
import { TtsSettingsTab } from './TtsSettingsTab';

export function SettingsModal({ isOpen, onClose, onSave, onPreviewTts, ttsPreviewActive, ttsPreviewError }) {
  const [activeTab, setActiveTab] = useState('llm'); // 'llm' | 'display' | 'comfy' | 'tts'

  // LLM states
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelName, setModelName] = useState('');
  const [compressThreshold, setCompressThreshold] = useState(12);
  const [showApiKey, setShowApiKey] = useState(false);

  // Display & Typography states
  const [chatFontSize, setChatFontSize] = useState(17);
  const [chatLineHeight, setChatLineHeight] = useState(1.85);
  const [chatFontFamily, setChatFontFamily] = useState('sans');

  // Tracker states
  const [trackerApiKey, setTrackerApiKey] = useState('');
  const [trackerBaseUrl, setTrackerBaseUrl] = useState('');
  const [trackerModelName, setTrackerModelName] = useState('');
  const [showTrackerApiKey, setShowTrackerApiKey] = useState(false);

  // ComfyUI states
  const [comfyConfig, setComfyConfig] = useState(DEFAULT_COMFY_CONFIG);
  const [comfyTesting, setComfyTesting] = useState(false);
  const [comfyStatus, setComfyStatus] = useState(null); // { connected, system, checkpoints, error }

  // TTS states
  const [ttsConfig, setTtsConfig] = useState(DEFAULT_TTS_CONFIG);

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      const applyConfigToForm = (config) => {
        setApiKey(config.apiKey);
        setBaseUrl(config.baseUrl);
        setModelName(config.modelName);
        setCompressThreshold(config.compressThreshold || 12);
        setChatFontSize(config.chatFontSize || 17);
        setChatLineHeight(config.chatLineHeight || 1.85);
        setChatFontFamily(config.chatFontFamily || 'sans');
        setTrackerApiKey(config.trackerConfig?.apiKey || '');
        setTrackerBaseUrl(config.trackerConfig?.baseUrl || '');
        setTrackerModelName(config.trackerConfig?.modelName || '');
        setComfyConfig(config.comfyConfig || DEFAULT_COMFY_CONFIG);
        setTtsConfig(config.ttsConfig || DEFAULT_TTS_CONFIG);
      };

      const initialConfig = getStoredLLMConfig();
      applyConfigToForm(initialConfig);
      setSaveSuccess(false);
      setIsSaving(false);
      setComfyStatus(null);

      let cancelled = false;
      fetchAndSyncConfig().then((synced) => {
        if (cancelled) return;
        applyConfigToForm(synced);
        const targetUrl = synced.comfyConfig?.url || 'http://127.0.0.1:8188';
        fetch(`/api/comfyui/status?url=${encodeURIComponent(targetUrl)}`)
          .then(res => res.json())
          .then(data => {
            if (cancelled) return;
            setComfyStatus(data);
            if (data.connected && data.checkpoints && data.checkpoints.length > 0) {
              if (!synced.comfyConfig?.checkpoint || !data.checkpoints.includes(synced.comfyConfig.checkpoint)) {
                setComfyConfig(prev => ({ ...prev, checkpoint: data.checkpoints[0] }));
              }
            }
          })
          .catch(() => {});
      });

      return () => {
        cancelled = true;
      };
    } else {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestComfyConnection = async () => {
    setComfyTesting(true);
    setComfyStatus(null);
    try {
      const targetUrl = comfyConfig.url || 'http://127.0.0.1:8188';
      const res = await fetch(`/api/comfyui/status?url=${encodeURIComponent(targetUrl)}`);
      const data = await res.json();
      setComfyStatus(data);
      if (data.connected && data.checkpoints && data.checkpoints.length > 0) {
        if (!comfyConfig.checkpoint || !data.checkpoints.includes(comfyConfig.checkpoint)) {
          setComfyConfig(prev => ({ ...prev, checkpoint: data.checkpoints[0] }));
        }
      }
    } catch (err) {
      setComfyStatus({ connected: false, error: err.message, checkpoints: [] });
    } finally {
      setComfyTesting(false);
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const updated = saveLLMConfig({
      apiKey,
      baseUrl,
      modelName,
      compressThreshold: Math.max(10, Number(compressThreshold) || 12),
      chatFontSize: Math.min(28, Math.max(12, Number(chatFontSize) || 17)),
      chatLineHeight: Math.min(2.4, Math.max(1.3, Number(chatLineHeight) || 1.85)),
      chatFontFamily,
      trackerConfig: {
        apiKey: trackerApiKey,
        baseUrl: trackerBaseUrl,
        modelName: trackerModelName
      },
      comfyConfig,
      ttsConfig
    });
    setSaveSuccess(true);
    if (onSave) {
      onSave(updated);
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setSaveSuccess(false);
      setIsSaving(false);
      if (onClose) onClose();
    }, 600);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content settings-modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="settings-tab-nav">
            <button
              type="button"
              className={`settings-tab-btn ${activeTab === 'llm' ? 'active' : ''}`}
              onClick={() => setActiveTab('llm')}
            >
              <span className="tab-text-full">🤖 大模型与状态机 (LLM)</span>
              <span className="tab-text-short">🤖 大模型</span>
            </button>
            <button
              type="button"
              className={`settings-tab-btn ${activeTab === 'display' ? 'active' : ''}`}
              onClick={() => setActiveTab('display')}
            >
              <span className="tab-text-full">💬 界面与阅读排版</span>
              <span className="tab-text-short">💬 排版字号</span>
            </button>
            <button
              type="button"
              className={`settings-tab-btn ${activeTab === 'comfy' ? 'active' : ''}`}
              onClick={() => setActiveTab('comfy')}
            >
              <span className="tab-text-full">🎨 ComfyUI 本地配图</span>
              <span className="tab-text-short">🎨 ComfyUI 配图</span>
            </button>
            <button
              type="button"
              className={`settings-tab-btn ${activeTab === 'tts' ? 'active' : ''}`}
              onClick={() => setActiveTab('tts')}
            >
              <span className="tab-text-full">🎙️ 语音配音</span>
              <span className="tab-text-short">🎙️ 配音</span>
            </button>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form className="settings-modal-form" onSubmit={handleSave}>
          <div className="modal-body settings-modal-body">
            {activeTab === 'llm' && (
              <>
                <h4 className="settings-section-header">
                  🧠 主导演大模型 (LLM Director)
                </h4>
                <div className="form-group">
                  <label className="hud-label" htmlFor="llm-api-key">API Key</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      id="llm-api-key"
                      type={showApiKey ? 'text' : 'password'}
                      className="hud-input"
                      placeholder="sk-..."
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="hud-button"
                      style={{ padding: '0.4rem 0.65rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                      onClick={() => setShowApiKey(!showApiKey)}
                    >
                      {showApiKey ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="hud-label" htmlFor="llm-base-url">Base URL</label>
                  <input
                    id="llm-base-url"
                    type="text"
                    className="hud-input"
                    placeholder="e.g. https://generativelanguage.googleapis.com/v1beta/openai"
                    value={baseUrl}
                    onChange={(e) => setBaseUrl(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="hud-label" htmlFor="llm-model-name">Model Name</label>
                  <input
                    id="llm-model-name"
                    type="text"
                    className="hud-input"
                    placeholder="e.g. gemini-3.8-flash, gemini-4-hydrogen"
                    value={modelName}
                    onChange={(e) => setModelName(e.target.value)}
                  />
                </div>

                <div className="settings-section-divider" />
                <h4 className="settings-section-header">
                  🌐 World State Tracker (状态追踪模型)
                </h4>
                <p className="settings-hint-text">
                  若留空，状态追踪（时间、地点、人物及任务监控）将自动沿用上方主模型的配置。
                </p>

                <div className="form-group">
                  <label className="hud-label" htmlFor="tracker-api-key">Tracker API Key</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      id="tracker-api-key"
                      type={showTrackerApiKey ? 'text' : 'password'}
                      className="hud-input"
                      placeholder="sk-... (留空默认和主模型一致)"
                      value={trackerApiKey}
                      onChange={(e) => setTrackerApiKey(e.target.value)}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className="hud-button"
                      style={{ padding: '0.4rem 0.65rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
                      onClick={() => setShowTrackerApiKey(!showTrackerApiKey)}
                    >
                      {showTrackerApiKey ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="hud-label" htmlFor="tracker-base-url">Tracker Base URL</label>
                  <input
                    id="tracker-base-url"
                    type="text"
                    className="hud-input"
                    placeholder="e.g. https://generativelanguage.googleapis.com/v1beta/openai (留空和主模型一致)"
                    value={trackerBaseUrl}
                    onChange={(e) => setTrackerBaseUrl(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="hud-label" htmlFor="tracker-model-name">Tracker Model Name</label>
                  <input
                    id="tracker-model-name"
                    type="text"
                    className="hud-input"
                    placeholder="e.g. gemini-3.5-flash-lite (留空和主模型一致)"
                    value={trackerModelName}
                    onChange={(e) => setTrackerModelName(e.target.value)}
                  />
                </div>

                <div className="settings-section-divider" />
                <h4 className="settings-section-header">
                  📜 上下文记忆与自动压缩 (Context Rollup)
                </h4>
                <p className="settings-hint-text">
                  当历史累积达设定条数时（最少 10 条），自动将早前剧情精炼合并为【前情提要】。
                </p>

                <div className="form-group">
                  <label className="hud-label" htmlFor="compress-threshold">
                    触发自动压缩的历史条数 (最少 10 条)
                  </label>
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                    <input
                      id="compress-threshold"
                      type="number"
                      min="10"
                      max="100"
                      step="2"
                      className="hud-input"
                      style={{ width: '90px' }}
                      value={compressThreshold}
                      onChange={(e) => setCompressThreshold(Math.max(10, Number(e.target.value) || 10))}
                    />
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {[
                        { label: '10条 (极省)', val: 10 },
                        { label: '12条 (省额度推荐)', val: 12 },
                        { label: '20条 (标准)', val: 20 },
                        { label: '30条 (长篇)', val: 30 }
                      ].map(preset => (
                        <button
                          key={preset.val}
                          type="button"
                          className="quick-res-btn"
                          style={{
                            background: compressThreshold === preset.val ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                            borderColor: compressThreshold === preset.val ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                            color: compressThreshold === preset.val ? 'var(--hud-cyan)' : 'var(--text-muted)'
                          }}
                          onClick={() => setCompressThreshold(preset.val)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'display' && (
              <>
                <h4 className="settings-section-header">
                  💬 界面文字与阅读排版 (Typography & Reading)
                </h4>

                {/* Font Family Selector */}
                <div className="form-group" style={{ marginBottom: '1rem' }}>
                  <label className="hud-label">正文字体风格 (Reading Font)</label>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.35rem', flexWrap: 'wrap' }}>
                    {[
                      { key: 'sans', label: '清朗雅黑（默认推荐）', desc: '微软雅黑UI / 苹方，最清晰省眼' },
                      { key: 'serif', label: '书卷宋体', desc: '思源宋体 / 仿宋，纸书小说韵味' },
                      { key: 'kai', label: '古籍楷韵', desc: '楷体 / 文楷，线装手抄古卷感' }
                    ].map(opt => (
                      <button
                        key={opt.key}
                        type="button"
                        className="quick-res-btn"
                        style={{
                          flex: '1 1 150px',
                          textAlign: 'left',
                          padding: '0.5rem 0.65rem',
                          background: chatFontFamily === opt.key ? 'var(--jy-gold-soft)' : 'var(--bg-input)',
                          borderColor: chatFontFamily === opt.key ? 'var(--jy-gold)' : 'var(--bg-panel-border)',
                          color: chatFontFamily === opt.key ? 'var(--jy-text-primary)' : 'var(--text-muted)'
                        }}
                        onClick={() => setChatFontFamily(opt.key)}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.84rem', color: chatFontFamily === opt.key ? 'var(--jy-crimson)' : 'inherit' }}>
                          {opt.label}
                        </div>
                        <div style={{ fontSize: '0.74rem', opacity: 0.85, marginTop: '2px' }}>
                          {opt.desc}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Font Size Selector */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                    <label className="hud-label" htmlFor="chat-font-size-slider" style={{ margin: 0 }}>
                      对话气泡字体大小 (Chat Font Size)
                    </label>
                    <span className="font-size-badge" style={{
                      background: 'var(--jy-jade-soft)',
                      border: '1px solid var(--hud-cyan)',
                      color: 'var(--hud-cyan)',
                      padding: '0.15rem 0.55rem',
                      borderRadius: '4px',
                      fontSize: '0.85rem',
                      fontWeight: 600
                    }}>
                      {chatFontSize} px
                    </span>
                  </div>
                  <input
                    id="chat-font-size-slider"
                    type="range"
                    min="13"
                    max="26"
                    step="1"
                    className="hud-slider"
                    value={chatFontSize}
                    onChange={(e) => setChatFontSize(Number(e.target.value))}
                    style={{ width: '100%', accentColor: 'var(--hud-cyan)' }}
                  />
                  <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                    {[
                      { label: '紧凑 (15px)', val: 15 },
                      { label: '清晰 (17px · 推荐)', val: 17 },
                      { label: '舒适 (18px)', val: 18 },
                      { label: '大字 (20px)', val: 20 },
                      { label: '护眼 (22px)', val: 22 }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        className="quick-res-btn"
                        style={{
                          background: chatFontSize === preset.val ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                          borderColor: chatFontSize === preset.val ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                          color: chatFontSize === preset.val ? 'var(--hud-cyan)' : 'var(--text-muted)',
                          fontSize: '0.8rem',
                          padding: '0.3rem 0.6rem'
                        }}
                        onClick={() => setChatFontSize(preset.val)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Line Height Selector */}
                <div className="form-group" style={{ marginTop: '1rem' }}>
                  <label className="hud-label">行高与阅读间距 (Line Height)</label>
                  <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.3rem' }}>
                    {[
                      { label: '紧凑 (1.6)', val: 1.6 },
                      { label: '舒适 (1.85 · 推荐)', val: 1.85 },
                      { label: '宽松 (2.0)', val: 2.0 }
                    ].map(preset => (
                      <button
                        key={preset.val}
                        type="button"
                        className="quick-res-btn"
                        style={{
                          flex: 1,
                          background: chatLineHeight === preset.val ? 'var(--jy-gold-soft)' : 'var(--bg-input)',
                          borderColor: chatLineHeight === preset.val ? 'var(--jy-gold)' : 'var(--bg-panel-border)',
                          color: chatLineHeight === preset.val ? 'var(--jy-gold)' : 'var(--text-muted)',
                          fontSize: '0.8rem',
                          padding: '0.35rem 0.5rem'
                        }}
                        onClick={() => setChatLineHeight(preset.val)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Real-Time Preview */}
                <div className="form-group" style={{ marginTop: '1.2rem' }}>
                  <label className="hud-label" style={{ color: 'var(--jy-gold)' }}>
                    👁️ 实时效果预览 (Live Preview)
                  </label>
                  <div
                    className={`live-font-preview-container reading-font-${chatFontFamily}`}
                    style={{
                      background: 'var(--jy-bg-scene)',
                      border: '1px solid var(--jy-border-outer)',
                      borderRadius: '4px',
                      padding: '1rem',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.75rem'
                    }}
                  >
                    <div
                      className="chat-bubble bubble-system"
                      style={{
                        fontSize: `${chatFontSize}px`,
                        lineHeight: chatLineHeight,
                        maxWidth: '100%',
                        margin: 0
                      }}
                    >
                      <div className="bubble-header" style={{ fontSize: '0.78rem' }}>
                        <span>📜 叙 · 江湖演义</span>
                      </div>
                      <div className="bubble-text" style={{ fontSize: `${chatFontSize}px`, lineHeight: chatLineHeight }}>
                        姑苏城外暮色将合，运河码头的灯笼一盏接一盏挑了起来。你摸出随身札记，借着茶铺微光记下这趟摸来的底细：<strong className="narrative-bold">“轻身分水刺”</strong>最宜水下近身搏杀。
                      </div>
                    </div>

                    <div
                      className="chat-bubble bubble-player"
                      style={{
                        fontSize: `${chatFontSize}px`,
                        lineHeight: chatLineHeight,
                        maxWidth: '90%',
                        alignSelf: 'flex-end',
                        margin: 0
                      }}
                    >
                      <div className="bubble-header" style={{ fontSize: '0.78rem' }}>
                        <span>行 · 侠客行事</span>
                      </div>
                      <div className="bubble-text" style={{ fontSize: `${chatFontSize}px`, lineHeight: chatLineHeight }}>
                        按剑起身，穿过石桥往城东药庐行去。
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === 'comfy' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <h4 className="settings-section-header" style={{ margin: 0 }}>
                    🎨 本地 ComfyUI 生图服务
                  </h4>
                  <button
                    type="button"
                    className="hud-button hud-button-sm hud-button-blue"
                    onClick={handleTestComfyConnection}
                    disabled={comfyTesting}
                  >
                    {comfyTesting ? '⚡ 检测中...' : '🔍 测试连接'}
                  </button>
                </div>

                <div className="form-group">
                  <label className="hud-label" htmlFor="comfy-url">ComfyUI 服务地址</label>
                  <input
                    id="comfy-url"
                    type="text"
                    className="hud-input"
                    placeholder="http://127.0.0.1:8188"
                    value={comfyConfig.url || ''}
                    onChange={(e) => setComfyConfig(prev => ({ ...prev, url: e.target.value }))}
                  />
                </div>

                {comfyStatus && (
                  <div className={`comfy-status-badge ${comfyStatus.connected ? 'status-ok' : 'status-err'}`}>
                    {comfyStatus.connected ? (
                      <div>
                        <strong>🟢 ComfyUI 已在线</strong> (v{comfyStatus.system?.comfyui_version || '未知'}) | {comfyStatus.devices?.[0]?.name?.toUpperCase() || 'GPU/CPU'}
                        {comfyStatus.checkpoints?.length > 0 && (
                          <div style={{ marginTop: '0.2rem', fontSize: '0.75rem' }}>
                            已发现 {comfyStatus.checkpoints.length} 个可用 Checkpoint 模型
                          </div>
                        )}
                      </div>
                    ) : (
                      <div>
                        <strong>🔴 无法连接 ComfyUI</strong>: {comfyStatus.error || '连接被拒绝'}
                        <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>
                          请确保本地 ComfyUI 已启动 (默认端口: 8188)
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Workflow Mode Switcher */}
                <div className="workflow-mode-tabs" style={{ display: 'flex', gap: '0.4rem', marginBottom: '0.75rem', marginTop: '0.4rem' }}>
                  <button
                    type="button"
                    className="hud-button workflow-mode-btn"
                    style={{
                      flex: 1,
                      padding: '0.4rem',
                      fontSize: '0.8rem',
                      background: (comfyConfig.workflowMode || 'standard') === 'standard' ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                      borderColor: (comfyConfig.workflowMode || 'standard') === 'standard' ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                      color: (comfyConfig.workflowMode || 'standard') === 'standard' ? 'var(--hud-cyan)' : 'var(--text-muted)'
                    }}
                    onClick={() => setComfyConfig(prev => ({ ...prev, workflowMode: 'standard' }))}
                  >
                    <span className="mode-text-full">⚙️ 标准通用配置 (简单)</span>
                    <span className="mode-text-short">⚙️ 标准配置</span>
                  </button>
                  <button
                    type="button"
                    className="hud-button workflow-mode-btn"
                    style={{
                      flex: 1,
                      padding: '0.4rem',
                      fontSize: '0.8rem',
                      background: comfyConfig.workflowMode === 'custom' ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                      borderColor: comfyConfig.workflowMode === 'custom' ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                      color: comfyConfig.workflowMode === 'custom' ? 'var(--hud-cyan)' : 'var(--text-muted)'
                    }}
                    onClick={() => setComfyConfig(prev => ({ ...prev, workflowMode: 'custom' }))}
                  >
                    <span className="mode-text-full">🛠️ 自定义 API 工作流 JSON (高级)</span>
                    <span className="mode-text-short">🛠️ 自定义工作流</span>
                  </button>
                </div>

                {comfyConfig.workflowMode === 'custom' ? (
                  <>
                    <div className="settings-guide-card">
                      <span style={{ color: 'var(--hud-cyan)', fontWeight: 600 }}>💡 自定义工作流用法：</span>
                      <span>ComfyUI 开启 Dev 模式 → 导出 API 格式 JSON → 粘贴/导入至下方，自动注入场景 Prompt。</span>
                    </div>

                    <div className="form-group">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem', flexWrap: 'wrap', gap: '0.3rem' }}>
                        <label className="hud-label" style={{ margin: 0 }}>ComfyUI API 工作流 JSON</label>
                        <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                          <label className="quick-res-btn" style={{ cursor: 'pointer', margin: 0 }}>
                            📁 导入
                            <input
                              type="file"
                              accept=".json"
                              style={{ display: 'none' }}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const reader = new FileReader();
                                  reader.onload = (ev) => {
                                    try {
                                      const text = ev.target?.result;
                                      const parsed = JSON.parse(text);
                                      setComfyConfig(prev => ({ ...prev, customWorkflowJson: JSON.stringify(parsed, null, 2) }));
                                    } catch {
                                      alert('解析 JSON 文件失败，请确认文件格式');
                                    }
                                  };
                                  reader.readAsText(file);
                                }
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            className="quick-res-btn"
                            onClick={() => {
                              setComfyConfig(prev => {
                                try {
                                  if (!prev.customWorkflowJson) return prev;
                                  const parsed = JSON.parse(prev.customWorkflowJson);
                                  return { ...prev, customWorkflowJson: JSON.stringify(parsed, null, 2) };
                                } catch {
                                  alert('JSON 格式有误，无法格式化');
                                  return prev;
                                }
                              });
                            }}
                          >
                            ✨ 格式化
                          </button>
                          <button
                            type="button"
                            className="quick-res-btn"
                            onClick={() => {
                              setComfyConfig(prev => ({
                                ...prev,
                                customWorkflowJson: JSON.stringify(Z_IMAGE_TURBO_WORKFLOW, null, 2),
                                positiveNodeId: '27',
                                negativeNodeId: '',
                                stylePrefix: ''
                              }));
                            }}
                          >
                            🏔️ 九阴3D(Z-Turbo)
                          </button>
                          <button
                            type="button"
                            className="quick-res-btn"
                            onClick={() => {
                              setComfyConfig(prev => ({
                                ...prev,
                                customWorkflowJson: JSON.stringify(HIGH_QUALITY_ILLUSTRIOUS_WORKFLOW, null, 2),
                                positiveNodeId: '3',
                                negativeNodeId: '4',
                                stylePrefix: 'masterpiece, best quality, amazing quality, very aesthetic, absurdres, newest, ',
                                negativePrompt: 'bad quality, worst quality, worst detail, sketch, censor, 3d, photorealistic, blurry, lowres, bad anatomy, bad hands, missing fingers, extra digits, fewer digits, cropped, watermark, signature, username, text, logo, jpeg artifacts, ugly, deformed'
                              }));
                            }}
                          >
                            🎨 2D高清(Illustrious)
                          </button>
                          <button
                            type="button"
                            className="quick-res-btn"
                            onClick={() => setComfyConfig(prev => ({ ...prev, customWorkflowJson: '' }))}
                          >
                            🗑️ 清空
                          </button>
                        </div>
                      </div>
                      <textarea
                        className="hud-textarea custom-workflow-textarea"
                        style={{ fontFamily: 'monospace', fontSize: '0.75rem', lineHeight: '1.4' }}
                        placeholder='{\n  "3": { "class_type": "KSampler", ... },\n  "6": { "class_type": "CLIPTextEncode", "inputs": { "text": "..." } }\n}'
                        value={comfyConfig.customWorkflowJson || ''}
                        onChange={(e) => setComfyConfig(prev => ({ ...prev, customWorkflowJson: e.target.value }))}
                      />
                    </div>

                    <div className="form-row-2col">
                      <div className="form-group">
                        <label className="hud-label">正向提示词节点 ID (可选)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="如: 6 (留空自动查找第一个文本节点)"
                          value={comfyConfig.positiveNodeId || ''}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, positiveNodeId: e.target.value }))}
                        />
                      </div>
                      <div className="form-group">
                        <label className="hud-label">负向提示词节点 ID (可选)</label>
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="如: 7 (留空自动查找第二个文本节点)"
                          value={comfyConfig.negativeNodeId || ''}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, negativeNodeId: e.target.value }))}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="form-group">
                      <label className="hud-label">Checkpoint 检查点模型</label>
                      {comfyStatus?.checkpoints && comfyStatus.checkpoints.length > 0 ? (
                        <select
                          className="hud-input"
                          value={comfyConfig.checkpoint || ''}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, checkpoint: e.target.value }))}
                        >
                          {comfyStatus.checkpoints.map((ckpt) => (
                            <option key={ckpt} value={ckpt}>
                              {ckpt}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          className="hud-input"
                          placeholder="e.g. sd_xl_base_1.0.safetensors"
                          value={comfyConfig.checkpoint || ''}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, checkpoint: e.target.value }))}
                        />
                      )}
                    </div>

                    <div className="form-row-2col">
                      <div className="form-group">
                        <label className="hud-label">图像宽度 (Width)</label>
                        <input
                          type="number"
                          step="64"
                          className="hud-input"
                          value={comfyConfig.width || 768}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, width: Number(e.target.value) }))}
                        />
                      </div>
                      <div className="form-group">
                        <label className="hud-label">图像高度 (Height)</label>
                        <input
                          type="number"
                          step="64"
                          className="hud-input"
                          value={comfyConfig.height || 768}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, height: Number(e.target.value) }))}
                        />
                      </div>
                    </div>

                    <div className="quick-resolution-row">
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>快速比例:</span>
                      {[
                        { label: '512x512', w: 512, h: 512 },
                        { label: '768x768', w: 768, h: 768 },
                        { label: '1024x1024', w: 1024, h: 1024 },
                        { label: '832x1216 (竖屏9:16)', w: 832, h: 1216 },
                        { label: '1216x832 (宽屏16:9)', w: 1216, h: 832 }
                      ].map(res => (
                        <button
                          key={res.label}
                          type="button"
                          className="quick-res-btn"
                          onClick={() => setComfyConfig(prev => ({ ...prev, width: res.w, height: res.h }))}
                        >
                          {res.label}
                        </button>
                      ))}
                    </div>

                    <div className="form-row-3col" style={{ marginTop: '0.75rem' }}>
                      <div className="form-group">
                        <label className="hud-label">采样步数 (Steps)</label>
                        <input
                          type="number"
                          min="1"
                          max="100"
                          className="hud-input"
                          value={comfyConfig.steps || 12}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, steps: Number(e.target.value) }))}
                        />
                        <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.35rem' }}>
                          {[
                            { label: '8 步(极速)', val: 8 },
                            { label: '12 步(推荐)', val: 12 },
                            { label: '20 步(精细)', val: 20 }
                          ].map(st => (
                            <button
                              key={st.val}
                              type="button"
                              className="quick-res-btn"
                              style={{
                                fontSize: '0.68rem',
                                padding: '0.15rem 0.35rem',
                                background: comfyConfig.steps === st.val ? 'var(--jy-jade-soft)' : 'var(--bg-input)',
                                borderColor: comfyConfig.steps === st.val ? 'var(--hud-cyan)' : 'var(--bg-panel-border)',
                                color: comfyConfig.steps === st.val ? 'var(--hud-cyan)' : 'var(--text-muted)'
                              }}
                              onClick={() => setComfyConfig(prev => ({ ...prev, steps: st.val }))}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="form-group">
                        <label className="hud-label">引导系数 (CFG)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="1"
                          max="20"
                          className="hud-input"
                          value={comfyConfig.cfg || 7.0}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, cfg: Number(e.target.value) }))}
                        />
                      </div>
                      <div className="form-group">
                        <label className="hud-label">采样器 (Sampler)</label>
                        <select
                          className="hud-input"
                          value={comfyConfig.sampler_name || 'euler'}
                          onChange={(e) => setComfyConfig(prev => ({ ...prev, sampler_name: e.target.value }))}
                        >
                          <option value="euler">euler</option>
                          <option value="euler_ancestral">euler_ancestral</option>
                          <option value="dpmpp_2m">dpmpp_2m</option>
                          <option value="dpmpp_2m_sde">dpmpp_2m_sde</option>
                          <option value="dpmpp_sde">dpmpp_sde</option>
                          <option value="ddim">ddim</option>
                          <option value="uni_pc">uni_pc</option>
                        </select>
                      </div>
                    </div>

                    <div className="form-group">
                      <label className="hud-label">画面风格前缀 (Style Prefix)</label>
                      <input
                        type="text"
                        className="hud-input"
                        placeholder="masterpiece, high quality, highly detailed, cinematic lighting, "
                        value={comfyConfig.stylePrefix || ''}
                        onChange={(e) => setComfyConfig(prev => ({ ...prev, stylePrefix: e.target.value }))}
                      />
                    </div>

                    <div className="form-group">
                      <label className="hud-label">负面提示词 (Negative Prompt)</label>
                      <input
                        type="text"
                        className="hud-input"
                        placeholder="low quality, bad anatomy, blurry, distorted, watermark, text"
                        value={comfyConfig.negativePrompt || ''}
                        onChange={(e) => setComfyConfig(prev => ({ ...prev, negativePrompt: e.target.value }))}
                      />
                    </div>
                  </>
                )}

                <div className="form-group checkbox-row" style={{ marginTop: '0.75rem' }}>
                  <label className="switch-label">
                    <input
                      type="checkbox"
                      checked={Boolean(comfyConfig.autoGenerate)}
                      onChange={(e) => setComfyConfig(prev => ({ ...prev, autoGenerate: e.target.checked }))}
                    />
                    <span style={{ marginLeft: '0.5rem', fontSize: '0.85rem' }}>
                      ⚡ 自动为每幕推演生成配图（若关闭，可在对话气泡上随时点击「🎨 绘制配图」）
                    </span>
                  </label>
                </div>
              </>
            )}

            {activeTab === 'tts' && (
              <TtsSettingsTab
                ttsConfig={ttsConfig}
                setTtsConfig={setTtsConfig}
                onPreviewTts={onPreviewTts}
                ttsPreviewActive={ttsPreviewActive}
                ttsPreviewError={ttsPreviewError}
              />
            )}

            {saveSuccess && (
              <div style={{ color: 'var(--hud-green)', fontSize: '0.875rem', marginTop: '0.75rem', textAlign: 'center' }}>
                ✓ Configuration saved successfully!
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="hud-button" onClick={onClose} disabled={isSaving}>
              Cancel
            </button>
            <button type="submit" className="hud-button hud-button-primary" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SettingsModal;

