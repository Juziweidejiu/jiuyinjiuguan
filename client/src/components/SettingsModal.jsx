import React, { useState, useEffect, useRef } from 'react';
import { getStoredLLMConfig, saveLLMConfig } from '../utils/storage';

export function SettingsModal({ isOpen, onClose, onSave }) {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelName, setModelName] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const timerRef = useRef(null);

  // Tracker configs states
  const [trackerApiKey, setTrackerApiKey] = useState('');
  const [trackerBaseUrl, setTrackerBaseUrl] = useState('');
  const [trackerModelName, setTrackerModelName] = useState('');
  const [showTrackerApiKey, setShowTrackerApiKey] = useState(false);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      const config = getStoredLLMConfig();
      setApiKey(config.apiKey);
      setBaseUrl(config.baseUrl);
      setModelName(config.modelName);
      setTrackerApiKey(config.trackerConfig?.apiKey || '');
      setTrackerBaseUrl(config.trackerConfig?.baseUrl || '');
      setTrackerModelName(config.trackerConfig?.modelName || '');
      setSaveSuccess(false);
      setIsSaving(false);
    } else {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    if (isSaving) return;
    setIsSaving(true);
    const updated = saveLLMConfig({
      apiKey,
      baseUrl,
      modelName,
      trackerConfig: {
        apiKey: trackerApiKey,
        baseUrl: trackerBaseUrl,
        modelName: trackerModelName
      }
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
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>LLM Configuration</h3>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <form onSubmit={handleSave}>
          <div className="modal-body">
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
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="hud-button"
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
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
                placeholder="e.g. https://openrouter.ai/api/v1"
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
                placeholder="e.g. google/gemini-2.5-flash, deepseek/deepseek-chat"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
            </div>

            <div style={{ borderTop: '1px dashed rgba(255, 255, 255, 0.1)', margin: '1.25rem 0 1rem 0' }} />
            <h4 style={{ color: 'var(--hud-blue)', margin: '0 0 0.5rem 0', fontSize: '0.95rem' }}>
              🌐 World State Tracker (状态追踪模型)
            </h4>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.78rem', margin: '0 0 1rem 0', lineHeight: '1.4' }}>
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
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="hud-button"
                  style={{ padding: '0.5rem 0.75rem', fontSize: '0.75rem', whiteSpace: 'nowrap' }}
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
                placeholder="e.g. https://openrouter.ai/api/v1 (留空和主模型一致)"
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
                placeholder="e.g. google/gemini-2.5-flash (留空和主模型一致)"
                value={trackerModelName}
                onChange={(e) => setTrackerModelName(e.target.value)}
              />
            </div>

            {saveSuccess && (
              <div style={{ color: 'var(--hud-green)', fontSize: '0.875rem', marginTop: '0.5rem', textAlign: 'center' }}>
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
