import React, { useState, useEffect } from 'react';

export const STORAGE_KEY = 'trpg_llm_config';

export const getStoredLLMConfig = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        apiKey: parsed.apiKey || '',
        baseUrl: parsed.baseUrl || '',
        modelName: parsed.modelName || '',
      };
    }
  } catch (err) {
    console.error('Failed to parse trpg_llm_config from localStorage:', err);
  }
  return {
    apiKey: '',
    baseUrl: 'https://api.openai.com/v1',
    modelName: 'gpt-4o',
  };
};

export const saveLLMConfig = (config) => {
  const data = {
    apiKey: config.apiKey || '',
    baseUrl: config.baseUrl || '',
    modelName: config.modelName || '',
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  return data;
};

export function SettingsModal({ isOpen, onClose, onSave }) {
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [modelName, setModelName] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const config = getStoredLLMConfig();
      setApiKey(config.apiKey);
      setBaseUrl(config.baseUrl);
      setModelName(config.modelName);
      setSaveSuccess(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    const updated = saveLLMConfig({ apiKey, baseUrl, modelName });
    setSaveSuccess(true);
    if (onSave) {
      onSave(updated);
    }
    setTimeout(() => {
      setSaveSuccess(false);
      if (onClose) onClose();
    }, 600);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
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
                placeholder="e.g. https://api.openai.com/v1"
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
                placeholder="e.g. gpt-4o, deepseek-chat, qwen-max"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
              />
            </div>

            {saveSuccess && (
              <div style={{ color: 'var(--hud-green)', fontSize: '0.875rem', marginTop: '0.5rem', textAlign: 'center' }}>
                ✓ Configuration saved successfully!
              </div>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="hud-button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="hud-button hud-button-primary">
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SettingsModal;
