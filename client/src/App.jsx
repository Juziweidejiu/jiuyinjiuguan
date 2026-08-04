import React, { useState, useEffect, useRef, useCallback } from 'react';
import SettingsModal from './components/SettingsModal';
import StatusPanel from './components/StatusPanel';
import { getStoredLLMConfig } from './utils/storage';

const DEFAULT_JSON_TEMPLATE = `{
  "title": "修真大劫",
  "description": "天道崩塌，魔劫降临，你作为宗门弟子需要作出生死选择。",
  "globalAttributes": [
    {"key": "qi", "name": "气血", "default": 100, "min": 0, "max": 100},
    {"key": "mana", "name": "内力", "default": 50, "min": 0, "max": 100}
  ],
  "npcTemplates": [
    {
      "id": "master",
      "name": "清虚仙子",
      "description": "容颜冷若冰霜的年轻师尊，对你寄予厚望。",
      "attributes": {
        "favorability": {"name": "好感度", "default": 20, "min": 0, "max": 100}
      }
    }
  ],
  "startNode": {
    "text": "天空中裂开一道血红色的缝隙，无数魔物蜂拥而至。师尊清虚仙子飞剑横空，回首对你疾呼：“徒儿，魔劫已至，速去藏经阁带走神功，或是随我一同御敌？！”",
    "choices": [
      {"text": "前往藏经阁", "nextNodeId": "library"},
      {"text": "与师尊并肩作战", "nextNodeId": "fight"}
    ]
  },
  "triggers": [
    {
      "id": "low_mana_alert",
      "once": true,
      "conditions": {
        "attributes": {
          "mana": { "<": 10 }
        }
      },
      "prompt": "主角内功见底，面色惨白，身体剧烈摇晃。请GM在推导中描写主角这一脱力惨状，并扣减其10点气血。"
    }
  ],
  "storyNodes": {
    "library": {
      "text": "你孤身跑进藏经阁，四周静悄悄的，只听见魔物的嘶吼逐渐逼近。你感觉心潮澎湃，决定速战速决。",
      "effects": {
        "player": {"qi": -10}
      }
    },
    "fight": {
      "text": "你御起飞剑冲上云霄！清虚仙子吃了一惊，清冷的面庞上闪过一丝动容：“胡闹！不过...有胆量！”",
      "effects": {
        "player": {"mana": -15},
        "npc-master": {"favorability": 15}
      }
    }
  }
}`;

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

  // Import story states
  const [importId, setImportId] = useState('');
  const [importMd, setImportMd] = useState('');
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);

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
    const currentConfig = (llmConfig.apiKey && llmConfig.apiKey.trim()) ? llmConfig : getStoredLLMConfig();

    try {
      const res = await fetch('/api/game/choice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameState,
          nextNodeId: choice.nextNodeId,
          choiceText: choice.text,
          apiKey: currentConfig.apiKey || null,
          baseUrl: currentConfig.baseUrl || null,
          modelName: currentConfig.modelName || null,
          trackerConfig: currentConfig.trackerConfig || null
        })
      });
      if (!res.ok) throw new Error('无法执行选择');
      const data = await res.json();
      setGameState(data.gameState);
      setCurrentChoices(data.choices || []);
      if (data.gameState) {
        localStorage.setItem(`trpg_save_${data.gameState.storyId}`, JSON.stringify({
          gameState: data.gameState,
          currentChoices: data.choices || []
        }));
      }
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
          modelName: currentConfig.modelName,
          trackerConfig: currentConfig.trackerConfig || null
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
      let nextChoices = [];
      if (data.choices && data.choices.length > 0) {
        nextChoices = data.choices;
      } else if (data.nextSuggestedChoices && data.nextSuggestedChoices.length > 0) {
        nextChoices = data.nextSuggestedChoices.map(c => (typeof c === 'string' ? { text: c } : c));
      } else {
        nextChoices = [];
      }
      setCurrentChoices(nextChoices);

      if (updatedGameState) {
        localStorage.setItem(`trpg_save_${updatedGameState.storyId}`, JSON.stringify({
          gameState: updatedGameState,
          currentChoices: nextChoices
        }));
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

  const handleImportStory = async () => {
    if (!importId.trim()) {
      setImportError('请输入合法的剧本 ID！');
      return;
    }
    if (!importMd.trim()) {
      setImportError('剧本内容不能为空！');
      return;
    }
    setImportError('');
    setImportSuccess(false);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/stories/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: importId.trim(),
          content: importMd
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '编译失败');
      }
      setImportSuccess(true);
      setImportId('');
      setImportMd('');
      await fetchStories();
      setSelectedStoryId(importId.trim());
    } catch (err) {
      console.error('Import error:', err);
      setImportError(err.message || '编译导入失败，请检查语法');
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveGameProgress = () => {
    if (!gameState) return;
    const savePayload = {
      gameState,
      currentChoices
    };
    localStorage.setItem(`trpg_save_${gameState.storyId}`, JSON.stringify(savePayload));
    alert(`💾 剧本《${activeStoryTitle}》的手动存档已保存成功！下次点击切换剧本时，可选择恢复进度。`);
  };

  const loadGameProgress = (storyId) => {
    const raw = localStorage.getItem(`trpg_save_${storyId}`);
    if (!raw) return;
    try {
      const { gameState: savedState, currentChoices: savedChoices } = JSON.parse(raw);
      setGameState(savedState);
      setCurrentChoices(savedChoices);
      const targetStory = availableStories.find(s => s.id === storyId);
      setActiveStoryTitle(targetStory ? targetStory.title : '未知剧本');
      
      if (targetStory && targetStory.globalAttributes) {
        setGlobalAttributes(targetStory.globalAttributes);
      }
      
      setIsStoryModalOpen(false);
      setImportError('');
      setImportSuccess(false);
    } catch (err) {
      alert('读取存档失败：数据已损坏！');
    }
  };

  const renderBubbleHeader = (role) => {
    if (role === 'player') return '👤 你的行动';
    if (role === 'director') return '🎭 GM剧情推演';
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
          {gameState && (
            <button
              type="button"
              className="hud-button"
              onClick={saveGameProgress}
              style={{ borderColor: 'var(--hud-orange)', color: '#ffedd5', background: 'rgba(249, 115, 22, 0.12)' }}
            >
              💾 存档 (Save)
            </button>
          )}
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
            currentTime={gameState?.currentTime}
            currentLocation={gameState?.currentLocation}
            questStatus={gameState?.questStatus}
            activeNpcs={gameState?.activeNpcs}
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
                  <div
                    className={`story-select-card ${selectedStoryId === '__import__' ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedStoryId('__import__');
                      setImportError('');
                      setImportSuccess(false);
                    }}
                    style={{ borderColor: 'var(--hud-blue)', borderStyle: 'dashed', background: 'rgba(14, 165, 233, 0.02)' }}
                  >
                    <div className="story-select-title" style={{ color: 'var(--hud-blue)' }}>
                      ➕ 导入新故事剧本
                    </div>
                    <div className="story-select-desc">
                      通过编写 Markdown 文本一键生成/导入游戏。
                    </div>
                  </div>
                </div>

                {/* Right side: details preview */}
                <div className="story-detail-panel">
                  {selectedStoryId === '__import__' ? (
                    <div className="story-preview-container" style={{ width: '100%' }}>
                      <h4 className="preview-section-title" style={{ color: 'var(--hud-blue)' }}>➕ 导入新剧本 (JSON)</h4>
                      <p className="preview-desc">
                        粘贴一份符合规范的 JSON (或 Markdown) 剧本配置，系统将自动编译并加载为新的可切换剧本。
                      </p>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="hud-label" htmlFor="import-story-id" style={{ fontSize: '0.8rem' }}>剧本 ID (英文字母/数字/下划线)</label>
                          <input
                            id="import-story-id"
                            type="text"
                            className="hud-input"
                            placeholder="e.g. wuxia_journey, darkness_palace"
                            value={importId}
                            onChange={(e) => setImportId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                            style={{ padding: '0.5rem 0.75rem', fontSize: '0.85rem' }}
                          />
                        </div>

                        <div className="form-group" style={{ margin: 0, display: 'flex', flexDirection: 'column', flex: 1 }}>
                          <label className="hud-label" htmlFor="import-story-md" style={{ fontSize: '0.8rem', display: 'flex', justifyContent: 'space-between' }}>
                            <span>剧本配置文本 (JSON / Markdown)</span>
                            <button
                              type="button"
                              onClick={() => {
                                setImportMd(DEFAULT_JSON_TEMPLATE);
                                setImportError('');
                              }}
                              style={{ background: 'none', border: 'none', color: 'var(--hud-blue)', cursor: 'pointer', padding: 0, fontSize: '0.75rem', textDecoration: 'underline' }}
                            >
                              载入模版示例
                            </button>
                          </label>
                          <textarea
                            id="import-story-md"
                            className="hud-input"
                            rows={12}
                            placeholder="请在这里编写或粘贴 JSON 或 Markdown 剧本配置..."
                            value={importMd}
                            onChange={(e) => setImportMd(e.target.value)}
                            style={{
                              fontFamily: 'var(--font-mono)',
                              fontSize: '0.78rem',
                              lineHeight: '1.4',
                              resize: 'vertical',
                              background: '#070a0f',
                              borderColor: '#1e293b',
                              padding: '0.75rem'
                            }}
                          />
                        </div>

                        {importError && (
                          <div style={{ color: 'var(--hud-red)', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                            ✕ 导入失败: {importError}
                          </div>
                        )}

                        {importSuccess && (
                          <div style={{ color: 'var(--hud-green)', fontSize: '0.85rem', marginTop: '0.25rem', fontWeight: '500' }}>
                            ✓ 剧本编译并导入成功！已添加到您的剧本库中。
                          </div>
                        )}
                      </div>
                    </div>
                  ) : selectedStory ? (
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
                {selectedStoryId === '__import__' ? (
                  <button
                    type="button"
                    className="hud-button hud-button-blue"
                    disabled={isSubmitting || !importId.trim() || !importMd.trim()}
                    onClick={handleImportStory}
                  >
                    {isSubmitting ? '编译中...' : '🚀 编译并导入'}
                  </button>
                ) : (
                  <>
                    {selectedStoryId && localStorage.getItem(`trpg_save_${selectedStoryId}`) && (
                      <button
                        type="button"
                        className="hud-button"
                        style={{ borderColor: 'var(--hud-orange)', color: '#ffedd5', background: 'rgba(249, 115, 22, 0.12)', marginRight: 'auto' }}
                        disabled={isSubmitting}
                        onClick={() => loadGameProgress(selectedStoryId)}
                      >
                        ⏳ 恢复上次进度 (Load)
                      </button>
                    )}
                    <button
                      type="button"
                      className="hud-button hud-button-primary"
                      disabled={!selectedStoryId || isSubmitting}
                      onClick={() => selectedStoryId && initGame(selectedStoryId)}
                    >
                      {isSubmitting ? '加载中...' : '🚀 全新开局'}
                    </button>
                  </>
                )}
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
