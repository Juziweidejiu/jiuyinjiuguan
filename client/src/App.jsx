import React, { useState, useEffect, useRef, useCallback } from 'react';
import SettingsModal from './components/SettingsModal';
import StatusPanel from './components/StatusPanel';
import { getStoredLLMConfig } from './utils/storage';

function App() {
  // Modal states
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);

  // Configuration state
  const [llmConfig, setLlmConfig] = useState({ apiKey: '', baseUrl: '', modelName: '' });

  // Story & Game states
  const [availableStories, setAvailableStories] = useState([]);
  const [activeStoryTitle, setActiveStoryTitle] = useState('');
  const [globalAttributes, setGlobalAttributes] = useState([]);
  const [gameState, setGameState] = useState(null);
  const [currentChoices, setCurrentChoices] = useState([]);
  const [selectedStoryId, setSelectedStoryId] = useState(null);

  // Form & Action states
  const [actionInput, setActionInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Ref for auto-scrolling
  const messagesEndRef = useRef(null);

  // Load stored LLM config on mount
  useEffect(() => {
    setLlmConfig(getStoredLLMConfig());
  }, []);

  // Auto scroll to bottom of chat log whenever history or choices change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState?.history, currentChoices, isSubmitting]);

  const initGame = useCallback(async (storyId) => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/game/init', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId })
      });
      if (!res.ok) throw new Error('初始化游戏失败');
      const data = await res.json();
      setGameState(data.gameState);
      setActiveStoryTitle(data.title || storyId);
      setGlobalAttributes(data.globalAttributes || []);
      setCurrentChoices(data.startNode?.choices || []);
      setIsStoryModalOpen(false);
    } catch (err) {
      console.error('Init game error:', err);
      setErrorMsg(err.message || '初始化游戏失败');
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const fetchStories = useCallback(async () => {
    try {
      const res = await fetch('/api/stories');
      if (!res.ok) throw new Error('获取故事列表失败');
      const stories = await res.json();
      setAvailableStories(stories);
      return stories;
    } catch (err) {
      console.error('Fetch stories error:', err);
      setErrorMsg('无法连接服务器获取故事列表');
      return [];
    }
  }, []);

  // Fetch stories & initialize default story on mount
  useEffect(() => {
    let isMounted = true;
    (async () => {
      const stories = await fetchStories();
      if (isMounted && stories && stories.length > 0) {
        initGame(stories[0].id);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [fetchStories, initGame]);

  const handleMakeChoice = async (choice) => {
    if (isSubmitting || !gameState) return;
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/game/choice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameState,
          nextNodeId: choice.nextNodeId,
          choiceText: choice.text
        })
      });
      if (!res.ok) throw new Error('无法执行选择');
      const data = await res.json();
      setGameState(data.gameState);
      setCurrentChoices(data.choices || []);
    } catch (err) {
      console.error('Choice error:', err);
      setErrorMsg(err.message || '选择处理失败');
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeAction = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || isSubmitting || !gameState) return;

    // Validate LLM apiKey is present in local config
    const currentConfig = (llmConfig.apiKey && llmConfig.apiKey.trim()) ? llmConfig : getStoredLLMConfig();
    if (!currentConfig.apiKey || !currentConfig.apiKey.trim()) {
      alert('请先在设置中配置 LLM API Key！');
      setIsSettingsOpen(true);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/game/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerInput: trimmed,
          gameState,
          apiKey: currentConfig.apiKey,
          baseUrl: currentConfig.baseUrl,
          modelName: currentConfig.modelName
        })
      });

      if (!res.ok) throw new Error('行动请求处理失败');
      const data = await res.json();

      // Update history so director narrative has role 'director'
      const updatedGameState = data.gameState;
      if (updatedGameState && updatedGameState.history && updatedGameState.history.length > 0) {
        const lastIndex = updatedGameState.history.length - 1;
        if (updatedGameState.history[lastIndex].role === 'system') {
          updatedGameState.history[lastIndex].role = 'director';
        }
      }

      setGameState(updatedGameState);
      setActionInput('');

      // Update choices from response
      if (data.choices && data.choices.length > 0) {
        setCurrentChoices(data.choices);
      } else if (data.nextSuggestedChoices && data.nextSuggestedChoices.length > 0) {
        setCurrentChoices(data.nextSuggestedChoices.map(c => (typeof c === 'string' ? { text: c } : c)));
      } else {
        setCurrentChoices([]);
      }
    } catch (err) {
      console.error('Action error:', err);
      setErrorMsg(err.message || '行动执行失败');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleActionSubmit = (e) => {
    e.preventDefault();
    executeAction(actionInput);
  };

  const handleSaveSettings = (newConfig) => {
    setLlmConfig(newConfig);
  };

  const renderBubbleHeader = (role) => {
    if (role === 'player') return '👤 你的行动';
    if (role === 'director') return '🎭 导演演义';
    return '🎬 剧本';
  };

  const getBubbleClass = (role) => {
    if (role === 'player') return 'bubble-player';
    if (role === 'director') return 'bubble-director';
    return 'bubble-system';
  };

  return (
    <div className="app-layout">
      {/* Top Navigation */}
      <header className="top-navbar">
        <div className="top-navbar-left">
          <div className="app-logo">
            🎲 L-TRPG Engine
          </div>
          {activeStoryTitle && (
            <div className="active-story-badge">
              <span>📖 {activeStoryTitle}</span>
            </div>
          )}
        </div>
        <div className="top-navbar-right">
          <button
            type="button"
            className="hud-button hud-button-blue"
            onClick={() => {
              fetchStories();
              setSelectedStoryId(gameState?.storyId || null);
              setIsStoryModalOpen(true);
            }}
          >
            📂 切换故事
          </button>
          <button
            type="button"
            className="hud-button hud-button-primary"
            onClick={() => setIsSettingsOpen(true)}
          >
            ⚙️ 设置 (LLM)
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="main-container">
        {/* Sidebar */}
        <aside className="sidebar-wrapper">
          <StatusPanel
            playerAttributes={gameState?.playerAttributes || {}}
            globalAttributes={globalAttributes}
            npcs={gameState?.npcs || {}}
          />
        </aside>

        {/* Central Game Console */}
        <main className="console-wrapper">
          {/* Message Log History */}
          <div className="chat-log">
            {errorMsg && (
              <div className="hud-panel" style={{ borderColor: 'var(--hud-red)', color: 'var(--hud-red)' }}>
                ⚠ {errorMsg}
              </div>
            )}

            {(gameState?.history || []).map((msg, index) => {
              const roleClass = msg.role || 'system';
              return (
                <div key={index} className={`chat-row role-${roleClass}`}>
                  <div className={`chat-bubble ${getBubbleClass(roleClass)}`}>
                    <div className="bubble-header">
                      {renderBubbleHeader(roleClass)}
                    </div>
                    <div className="bubble-content">
                      {msg.content}
                    </div>
                  </div>
                </div>
              );
            })}

            {isSubmitting && (
              <div className="chat-row role-director">
                <div className="chat-bubble bubble-director" style={{ opacity: 0.8 }}>
                  <div className="bubble-header">🎭 导演演义</div>
                  <div className="bubble-content">⚡ AI 导演正在思考下一步剧情...</div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Predefined & Suggested Choices */}
          {currentChoices && currentChoices.length > 0 && !isSubmitting && (
            <div className="choices-section">
              {currentChoices.map((choice, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="choice-btn"
                  onClick={() => {
                    if (choice.nextNodeId) {
                      handleMakeChoice(choice);
                    } else if (choice.text) {
                      executeAction(choice.text);
                    }
                  }}
                >
                  👉 {choice.text}
                </button>
              ))}
            </div>
          )}

          {/* Bottom Action Bar */}
          <div className="action-bar-container">
            <form onSubmit={handleActionSubmit} className="action-bar-form">
              <input
                type="text"
                className="action-input"
                placeholder="输入你的行动描述 (例如: '我仔细观察地上的痕迹')..."
                value={actionInput}
                onChange={(e) => setActionInput(e.target.value)}
                disabled={isSubmitting}
              />
              <button
                type="submit"
                className="hud-button hud-button-primary"
                disabled={isSubmitting || !actionInput.trim()}
              >
                {isSubmitting ? '思考中...' : '发送行动'}
              </button>
            </form>
          </div>
        </main>
      </div>

      {/* Story Switcher Modal */}
      {isStoryModalOpen && (() => {
        const selectedStory = availableStories.find(s => s.id === selectedStoryId) || availableStories[0];
        return (
          <div className="modal-overlay">
            <div className="modal-content modal-content-large" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <h3>📂 选择故事剧本</h3>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setIsStoryModalOpen(false)}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body modal-body-split">
                {/* Left side: list of stories */}
                <div className="story-list-panel">
                  {availableStories.map((story) => (
                    <div
                      key={story.id}
                      className={`story-select-card ${selectedStoryId === story.id ? 'active' : ''}`}
                      onClick={() => setSelectedStoryId(story.id)}
                    >
                      <div className="story-select-title">
                        📖 {story.title}
                      </div>
                      <div className="story-select-desc">
                        {story.description}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Right side: details preview */}
                <div className="story-detail-panel">
                  {selectedStory ? (
                    <div className="story-preview-container">
                      <h4 className="preview-section-title">📖 剧本：{selectedStory.title}</h4>
                      <p className="preview-desc">{selectedStory.description}</p>
                      
                      <div className="preview-grid">
                        {/* Global Attributes */}
                        <div className="preview-item">
                          <span className="preview-label">👤 主角属性定义:</span>
                          <div className="preview-tags">
                            {selectedStory.globalAttributes?.map(attr => (
                              <span key={attr.key} className="preview-tag-badge">
                                {attr.name} ({attr.min}-{attr.max})
                              </span>
                            )) || '无'}
                          </div>
                        </div>

                        {/* NPCs */}
                        <div className="preview-item">
                          <span className="preview-label">🎭 预设 NPC 阵容:</span>
                          <div className="preview-tags">
                            {selectedStory.npcTemplates?.map(npc => (
                              <span key={npc.id} className="preview-tag-badge npc-tag">
                                👤 {npc.name}
                              </span>
                            )) || '无'}
                          </div>
                        </div>
                      </div>

                      {/* Start Node Preview (What story triggers) */}
                      {selectedStory.startNode && (
                        <div className="preview-start-node">
                          <span className="preview-label">🎬 开局第一幕剧情:</span>
                          <div className="preview-node-text text-bubble bubble-system">
                            {selectedStory.startNode.text}
                          </div>
                          {selectedStory.startNode.choices && selectedStory.startNode.choices.length > 0 && (
                            <div className="preview-choices">
                              <span className="preview-label">👉 初始可触发分支:</span>
                              <div className="preview-choices-list">
                                {selectedStory.startNode.choices.map((choice, i) => (
                                  <button key={i} className="hud-button preview-choice-btn" disabled>
                                    {choice.text}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="story-preview-empty">
                      请选择左侧的故事剧本以预览详细信息。
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="hud-button"
                  onClick={() => setIsStoryModalOpen(false)}
                >
                  关闭
                </button>
                <button
                  type="button"
                  className="hud-button hud-button-primary"
                  disabled={!selectedStoryId || isSubmitting}
                  onClick={() => selectedStoryId && initGame(selectedStoryId)}
                >
                  {isSubmitting ? '加载中...' : '🚀 开始该剧本'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

export default App;
