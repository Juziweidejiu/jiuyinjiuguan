import React, { useState, useEffect } from 'react';
import SettingsModal from './components/SettingsModal';
import { getStoredLLMConfig } from './utils/storage';

function App() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [llmConfig, setLlmConfig] = useState({ apiKey: '', baseUrl: '', modelName: '' });

  useEffect(() => {
    setLlmConfig(getStoredLLMConfig());
  }, []);

  const handleSaveSettings = (newConfig) => {
    setLlmConfig(newConfig);
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
      <header className="hud-panel" style={{ marginBottom: '2rem' }}>
        <div className="hud-header">
          <h1 className="hud-title">🎲 L-TRPG Engine</h1>
          <button
            type="button"
            className="hud-button hud-button-primary"
            onClick={() => setIsSettingsOpen(true)}
          >
            ⚙ Settings
          </button>
        </div>
        <p style={{ color: 'var(--text-muted)' }}>
          LLM-Driven Text RPG Framework Client initialized.
        </p>
      </header>

      <main className="hud-panel">
        <div className="hud-header">
          <h2 className="hud-title">Current Configuration</h2>
        </div>
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          <div>
            <span className="hud-label">API Key: </span>
            <code>{llmConfig.apiKey ? '••••••••' + llmConfig.apiKey.slice(-4) : '(Not Set)'}</code>
          </div>
          <div>
            <span className="hud-label">Base URL: </span>
            <code>{llmConfig.baseUrl || '(Not Set)'}</code>
          </div>
          <div>
            <span className="hud-label">Model Name: </span>
            <code>{llmConfig.modelName || '(Not Set)'}</code>
          </div>
        </div>
      </main>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

export default App;
