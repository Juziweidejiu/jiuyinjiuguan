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
  const [trackerExpanded, setTrackerExpanded] = useState(false);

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
        const nextTrackerApiKey = config.trackerConfig?.apiKey || '';
        const nextTrackerBaseUrl = config.trackerConfig?.baseUrl || '';
        const nextTrackerModelName = config.trackerConfig?.modelName || '';
        setTrackerApiKey(nextTrackerApiKey);
        setTrackerBaseUrl(nextTrackerBaseUrl);
        setTrackerModelName(nextTrackerModelName);
        setTrackerExpanded(Boolean(nextTrackerApiKey || nextTrackerBaseUrl || nextTrackerModelName));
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

  const hasCustomTracker = Boolean(
    trackerApiKey.trim() || trackerBaseUrl.trim() || trackerModelName.trim()
  );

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
          <div className="settings-tab-nav" role="tablist" aria-label="设置分类">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'llm'}
              className={`settings-tab-btn ${activeTab === 'llm' ? 'active' : ''}`}
              onClick={() => setActiveTab('llm')}
            >
              大模型
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'display'}
              className={`settings-tab-btn ${activeTab === 'display' ? 'active' : ''}`}
              onClick={() => setActiveTab('display')}
            >
              阅读排版
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'comfy'}
              className={`settings-tab-btn ${activeTab === 'comfy' ? 'active' : ''}`}
              onClick={() => setActiveTab('comfy')}
            >
              本地配图
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'tts'}
              className={`settings-tab-btn ${activeTab === 'tts' ? 'active' : ''}`}
              onClick={() => setActiveTab('tts')}
            >
              语音配音
            </button>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭设置">
            ✕
          </button>
        </div>

        <form className="settings-modal-form" onSubmit={handleSave}>
          <div className="modal-body settings-modal-body">
            {activeTab === 'llm' && (
              <>
                <section className="settings-card">
                  <div className="settings-section-heading">
                    <span className="settings-heading-bar" />
                    <h4 className="settings-heading-text">主导演大模型</h4>
                  </div>

                  <div className="form-group">
                    <label className="hud-label" htmlFor="llm-api-key">API Key</label>
                    <div className="settings-input-row">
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
                        className="hud-button settings-toggle-secret-btn"
                        onClick={() => setShowApiKey(!showApiKey)}
                      >
                        {showApiKey ? '隐藏' : '显示'}
                      </button>
                    </div>
                  </div>

                  <div className="form-group">
                    <label className="hud-label" htmlFor="llm-base-url">Base URL</label>
                    <input
                      id="llm-base-url"
                      type="text"
                      className="hud-input"
                      placeholder="例如 https://generativelanguage.googleapis.com/v1beta/openai"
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
                      placeholder="例如 gemini-3.8-flash, gemini-4-hydrogen"
                      value={modelName}
                      onChange={(e) => setModelName(e.target.value)}
                    />
                  </div>
                </section>

                <section className="settings-card settings-card-collapsible">
                  <div className="settings-card-header">
                    <div className="settings-section-heading">
                      <span className="settings-heading-bar settings-heading-bar-jade" />
                      <h4 className="settings-heading-text">状态追踪模型（Tracker）</h4>
                    </div>
                    <div className="settings-card-actions">
                      <span className={`settings-status-badge ${hasCustomTracker ? 'is-configured' : ''}`}>
                        {hasCustomTracker ? '已独立配置' : '当前：复用主模型'}
                      </span>
                      <button
                        type="button"
                        className="settings-collapse-btn"
                        aria-expanded={trackerExpanded}
                        onClick={() => setTrackerExpanded((prev) => !prev)}
                      >
                        {trackerExpanded ? '收起配置' : '展开配置'}
                      </button>
                    </div>
                  </div>

                  {trackerExpanded && (
                    <div className="settings-card-body">
                      <p className="settings-hint-text">
                        若留空，状态追踪（时间、地点、人物及任务监控）将自动沿用上方主模型的配置。
                      </p>

                      <div className="form-group">
                        <label className="hud-label" htmlFor="tracker-api-key">Tracker API Key</label>
                        <div className="settings-input-row">
                          <input
                            id="tracker-api-key"
                            type={showTrackerApiKey ? 'text' : 'password'}
                            className="hud-input"
                            placeholder="sk-...（留空默认沿用主模型）"
                            value={trackerApiKey}
                            onChange={(e) => setTrackerApiKey(e.target.value)}
                            autoComplete="new-password"
                          />
                          <button
                            type="button"
                            className="hud-button settings-toggle-secret-btn"
                            onClick={() => setShowTrackerApiKey(!showTrackerApiKey)}
                          >
                            {showTrackerApiKey ? '隐藏' : '显示'}
                          </button>
                        </div>
                      </div>

                      <div className="form-group">
                        <label className="hud-label" htmlFor="tracker-base-url">Tracker Base URL</label>
                        <input
                          id="tracker-base-url"
                          type="text"
                          className="hud-input"
                          placeholder="留空默认沿用主模型 Base URL"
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
                          placeholder="例如 gemini-3.5-flash-lite（留空默认沿用主模型）"
                          value={trackerModelName}
                          onChange={(e) => setTrackerModelName(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </section>

                <section className="settings-card">
                  <div className="settings-section-heading">
                    <span className="settings-heading-bar settings-heading-bar-gold" />
                    <h4 className="settings-heading-text">上下文记忆与自动压缩</h4>
                  </div>
                  <p className="settings-hint-text">
                    当历史累积达设定条数时（最少 10 条），自动将早前剧情精炼合并为【前情提要】。
                  </p>

                  <div className="form-group">
                    <label className="hud-label" htmlFor="compress-threshold">
                      触发自动压缩的历史条数（最少 10 条）
                    </label>
                    <div className="settings-preset-row">
                      <input
                        id="compress-threshold"
                        type="number"
                        min="10"
                        max="100"
                        step="2"
                        className="hud-input settings-compact-number"
                        value={compressThreshold}
                        onChange={(e) => setCompressThreshold(Math.max(10, Number(e.target.value) || 10))}
                      />
                      <div className="settings-pill-group">
                        {[
                          { label: '10 条 · 极省', val: 10 },
                          { label: '12 条 · 推荐', val: 12 },
                          { label: '20 条 · 标准', val: 20 },
                          { label: '30 条 · 长篇', val: 30 }
                        ].map(preset => (
                          <button
                            key={preset.val}
                            type="button"
                            className={`quick-res-btn settings-pill-btn ${compressThreshold === preset.val ? 'is-active-jade' : ''}`}
                            onClick={() => setCompressThreshold(preset.val)}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'display' && (
              <>
                <section className="settings-card">
                  <div className="settings-section-heading">
                    <span className="settings-heading-bar" />
                    <h4 className="settings-heading-text">界面文字与阅读排版</h4>
                  </div>

                  {/* Font Family Selector */}
                  <div className="form-group">
                    <label className="hud-label">正文字体风格</label>
                    <div className="settings-font-grid">
                      {[
                        { key: 'sans', label: '清朗雅黑（默认推荐）', desc: '微软雅黑UI / 苹方，清晰省眼' },
                        { key: 'serif', label: '书卷宋体', desc: '思源宋体 / 仿宋，纸书韵味' },
                        { key: 'kai', label: '古籍楷韵', desc: '楷体 / 文楷，线装手抄古卷感' }
                      ].map(opt => (
                        <button
                          key={opt.key}
                          type="button"
                          className={`quick-res-btn settings-font-card ${chatFontFamily === opt.key ? 'is-active-gold' : ''}`}
                          onClick={() => setChatFontFamily(opt.key)}
                        >
                          <div className="settings-font-card-title">{opt.label}</div>
                          <div className="settings-font-card-desc">{opt.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Font Size Selector */}
                  <div className="form-group">
                    <div className="settings-slider-header">
                      <label className="hud-label" htmlFor="chat-font-size-slider" style={{ margin: 0 }}>
                        对话气泡字体大小
                      </label>
                      <span className="settings-value-badge">
                        {chatFontSize} px
                      </span>
                    </div>
                    <input
                      id="chat-font-size-slider"
                      type="range"
                      min="13"
                      max="26"
                      step="1"
                      className="hud-slider settings-range-slider"
                      value={chatFontSize}
                      onChange={(e) => setChatFontSize(Number(e.target.value))}
                    />
                    <div className="settings-pill-group" style={{ marginTop: '0.5rem' }}>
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
                          className={`quick-res-btn settings-pill-btn ${chatFontSize === preset.val ? 'is-active-jade' : ''}`}
                          onClick={() => setChatFontSize(preset.val)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Line Height Selector */}
                  <div className="form-group">
                    <label className="hud-label">行高与阅读间距</label>
                    <div className="settings-line-height-row">
                      {[
                        { label: '紧凑 (1.6)', val: 1.6 },
                        { label: '舒适 (1.85 · 推荐)', val: 1.85 },
                        { label: '宽松 (2.0)', val: 2.0 }
                      ].map(preset => (
                        <button
                          key={preset.val}
                          type="button"
                          className={`quick-res-btn settings-pill-btn settings-pill-flex ${chatLineHeight === preset.val ? 'is-active-gold' : ''}`}
                          onClick={() => setChatLineHeight(preset.val)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Live Real-Time Preview */}
                <section className="settings-card">
                  <div className="settings-section-heading">
                    <span className="settings-heading-bar settings-heading-bar-gold" />
                    <h4 className="settings-heading-text">实时效果预览</h4>
                  </div>
                  <div className={`live-font-preview-container settings-preview-box reading-font-${chatFontFamily}`}>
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
                        <span>叙 · 江湖演义</span>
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
                </section>
              </>
            )}

            {activeTab === 'comfy' && (
              <>
                <section className="settings-card">
                  <div className="settings-card-header settings-card-header-spaced">
                    <div className="settings-section-heading">
                      <span className="settings-heading-bar" />
                      <h4 className="settings-heading-text">本地 ComfyUI 生图服务</h4>
                    </div>
                    <button
                      type="button"
                      className="hud-button hud-button-sm hud-button-blue"
                      onClick={handleTestComfyConnection}
                      disabled={comfyTesting}
                    >
                      {comfyTesting ? '检测中...' : '测试连接'}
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
                          <strong>ComfyUI 已在线</strong> (v{comfyStatus.system?.comfyui_version || '未知'}) | {comfyStatus.devices?.[0]?.name?.toUpperCase() || 'GPU/CPU'}
                          {comfyStatus.checkpoints?.length > 0 && (
                            <div style={{ marginTop: '0.2rem', fontSize: '0.75rem' }}>
                              已发现 {comfyStatus.checkpoints.length} 个可用 Checkpoint 模型
                            </div>
                          )}
                        </div>
                      ) : (
                        <div>
                          <strong>无法连接 ComfyUI</strong>：{comfyStatus.error || '连接被拒绝'}
                          <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>
                            请确保本地 ComfyUI 已启动（默认端口：8188）
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Workflow Mode Switcher */}
                  <div className="workflow-mode-tabs settings-mode-tabs">
                    <button
                      type="button"
                      className={`hud-button workflow-mode-btn settings-pill-btn settings-pill-flex ${(comfyConfig.workflowMode || 'standard') === 'standard' ? 'is-active-jade' : ''}`}
                      onClick={() => setComfyConfig(prev => ({ ...prev, workflowMode: 'standard' }))}
                    >
                      标准通用配置
                    </button>
                    <button
                      type="button"
                      className={`hud-button workflow-mode-btn settings-pill-btn settings-pill-flex ${comfyConfig.workflowMode === 'custom' ? 'is-active-jade' : ''}`}
                      onClick={() => setComfyConfig(prev => ({ ...prev, workflowMode: 'custom' }))}
                    >
                      自定义 API 工作流 JSON
                    </button>
                  </div>
                </section>

                <section className="settings-card">
                  <div className="settings-section-heading">
                    <span className="settings-heading-bar settings-heading-bar-jade" />
                    <h4 className="settings-heading-text">
                      {comfyConfig.workflowMode === 'custom' ? '自定义工作流参数' : '生图参数与提示词'}
                    </h4>
                  </div>

                  {comfyConfig.workflowMode === 'custom' ? (
                    <>
                      <div className="settings-guide-card">
                        <span style={{ color: 'var(--jy-jade)', fontWeight: 600 }}>用法提示：</span>
                        <span>ComfyUI 开启 Dev 模式 → 导出 API 格式 JSON → 粘贴或导入至下方，自动注入场景 Prompt。</span>
                      </div>

                      <div className="form-group">
                        <div className="settings-toolbar-row">
                          <label className="hud-label" style={{ margin: 0 }}>ComfyUI API 工作流 JSON</label>
                          <div className="settings-pill-group">
                            <label className="quick-res-btn settings-pill-btn" style={{ cursor: 'pointer', margin: 0 }}>
                              导入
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
                              className="quick-res-btn settings-pill-btn"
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
                              格式化
                            </button>
                            <button
                              type="button"
                              className="quick-res-btn settings-pill-btn"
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
                              九阴 3D (Z-Turbo)
                            </button>
                            <button
                              type="button"
                              className="quick-res-btn settings-pill-btn"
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
                              2D 高清 (Illustrious)
                            </button>
                            <button
                              type="button"
                              className="quick-res-btn settings-pill-btn"
                              onClick={() => setComfyConfig(prev => ({ ...prev, customWorkflowJson: '' }))}
                            >
                              清空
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
                          <label className="hud-label">正向提示词节点 ID（可选）</label>
                          <input
                            type="text"
                            className="hud-input"
                            placeholder="如: 6（留空自动查找第一个文本节点）"
                            value={comfyConfig.positiveNodeId || ''}
                            onChange={(e) => setComfyConfig(prev => ({ ...prev, positiveNodeId: e.target.value }))}
                          />
                        </div>
                        <div className="form-group">
                          <label className="hud-label">负向提示词节点 ID（可选）</label>
                          <input
                            type="text"
                            className="hud-input"
                            placeholder="如: 7（留空自动查找第二个文本节点）"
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
                            placeholder="例如 sd_xl_base_1.0.safetensors"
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
                        <span style={{ fontSize: '0.75rem', color: 'var(--jy-text-muted)' }}>快速比例：</span>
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
                            className="quick-res-btn settings-pill-btn"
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
                          <div className="settings-pill-group" style={{ marginTop: '0.35rem' }}>
                            {[
                              { label: '8 步', val: 8 },
                              { label: '12 步', val: 12 },
                              { label: '20 步', val: 20 }
                            ].map(st => (
                              <button
                                key={st.val}
                                type="button"
                                className={`quick-res-btn settings-pill-btn settings-pill-xs ${comfyConfig.steps === st.val ? 'is-active-jade' : ''}`}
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
                        自动为每幕推演生成配图（若关闭，可在对话气泡上随时点击「绘制配图」）
                      </span>
                    </label>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'tts' && (
              <section className="settings-card">
                <TtsSettingsTab
                  ttsConfig={ttsConfig}
                  setTtsConfig={setTtsConfig}
                  onPreviewTts={onPreviewTts}
                  ttsPreviewActive={ttsPreviewActive}
                  ttsPreviewError={ttsPreviewError}
                />
              </section>
            )}
          </div>

          <div className="modal-footer">
            {saveSuccess && (
              <span className="settings-save-toast" role="status">
                ✓ 已保存
              </span>
            )}
            <button type="button" className="hud-button" onClick={onClose} disabled={isSaving}>
              取消
            </button>
            <button type="submit" className="hud-button hud-button-primary" disabled={isSaving}>
              {isSaving ? '保存中...' : '保存设置'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SettingsModal;

