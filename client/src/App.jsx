import React, { useState, useEffect, useRef, useCallback } from 'react';
import SettingsModal from './components/SettingsModal';
import StatusPanel from './components/StatusPanel';
import StoryCreator from './components/StoryCreator';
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
  // View mode states: 'game' (跑团推演控制台) vs 'creator' (SillyTavern风格故事工坊)
  const [currentView, setCurrentView] = useState('game');
  const [creatorStoryId, setCreatorStoryId] = useState(null);

  // Modal states
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Configuration state
  const [llmConfig, setLlmConfig] = useState({ apiKey: '', baseUrl: '', modelName: '' });

  // Story & Game states
  const [availableStories, setAvailableStories] = useState([]);
  const [activeStoryTitle, setActiveStoryTitle] = useState('');
  const [globalAttributes, setGlobalAttributes] = useState([]);
  const [gameState, setGameState] = useState(null);
  const [selectedStoryId, setSelectedStoryId] = useState(null);

  // Form & Action states
  const [actionInput, setActionInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // ComfyUI Image Generation states
  const [drawingImageIndex, setDrawingImageIndex] = useState(null);
  const [drawingSeconds, setDrawingSeconds] = useState(0);
  const [drawingStage, setDrawingStage] = useState(null); // 'synthesizing' | 'sampling' | null
  const [lightboxImage, setLightboxImage] = useState(null); // { url, prompt, title }

  // Import story states
  const [importId, setImportId] = useState('');
  const [importMd, setImportMd] = useState('');
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);

  // Turn edit & rollback states
  const [editingMessageIndex, setEditingMessageIndex] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [prevGameState, setPrevGameState] = useState(null);

  // Ref for auto-scrolling
  const messagesEndRef = useRef(null);

  // Load stored LLM config on mount
  useEffect(() => {
    setLlmConfig(getStoredLLMConfig());
  }, []);

  // Auto scroll to bottom of chat log whenever history changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState?.history, isSubmitting, drawingImageIndex, drawingStage]);

  // Generate scene illustration via ComfyUI with async non-blocking polling and live timer
  const handleGenerateSceneImage = async (msgIndex, msg) => {
    if (drawingImageIndex !== null) return;
    setDrawingImageIndex(msgIndex);
    setDrawingSeconds(0);
    setDrawingStage('synthesizing');

    const timer = setInterval(() => {
      setDrawingSeconds(s => s + 1);
    }, 1000);

    const config = getStoredLLMConfig();
    const comfy = config.comfyConfig || {};
    const promptText = msg.imagePrompt || msg.content || 'Cinematic dramatic fantasy scene';
    const comfyUrl = comfy.url || 'http://127.0.0.1:8188';

    try {
      // Step 1: Submit prompt to ComfyUI (backed by Painting LLM synthesizer)
      const submitRes = await fetch('/api/comfyui/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: gameState?.storyId,
          gameState,
          currentSceneText: msg.content || promptText,
          promptText,
          negativePrompt: comfy.negativePrompt,
          checkpoint: comfy.checkpoint,
          width: comfy.width || 768,
          height: comfy.height || 768,
          steps: comfy.steps || 12,
          cfg: comfy.cfg || 7.0,
          sampler_name: comfy.sampler_name || 'euler',
          scheduler: comfy.scheduler || 'normal',
          stylePrefix: comfy.stylePrefix,
          comfyUrl,
          workflowMode: comfy.workflowMode || 'standard',
          customWorkflowJson: comfy.customWorkflowJson,
          positiveNodeId: comfy.positiveNodeId,
          negativeNodeId: comfy.negativeNodeId,
          apiKey: config.apiKey,
          baseUrl: config.baseUrl,
          modelName: config.modelName
        })
      });

      const submitData = await submitRes.json();
      if (!submitRes.ok || !submitData.success || !submitData.promptId) {
        throw new Error(submitData.error || '提交 ComfyUI 任务失败');
      }

      const promptId = submitData.promptId;
      const optimizedPositive = submitData.positivePrompt || promptText;
      setDrawingStage('sampling');

      // Step 2: Poll progress until finished
      let viewUrl = null;
      const maxTries = 300; // up to 600s
      for (let i = 0; i < maxTries; i++) {
        await new Promise(r => setTimeout(r, 2000));
        try {
          const progRes = await fetch(`/api/comfyui/progress/${encodeURIComponent(promptId)}?comfyUrl=${encodeURIComponent(comfyUrl)}`);
          if (!progRes.ok) continue;
          const progData = await progRes.json();
          if (progData.completed) {
            if (!progData.success) {
              throw new Error(progData.error || '绘图执行异常');
            }
            viewUrl = progData.viewUrl;
            break;
          }
        } catch (pollErr) {
          if (pollErr.message && (pollErr.message.includes('绘图执行异常') || pollErr.message.includes('SafetensorError'))) {
            throw pollErr;
          }
        }
      }

      if (!viewUrl) {
        throw new Error('ComfyUI 绘图等待超时（超过 10 分钟）');
      }

      setGameState(prev => {
        if (!prev) return prev;
        const newHistory = [...(prev.history || [])];
        if (newHistory[msgIndex]) {
          newHistory[msgIndex] = {
            ...newHistory[msgIndex],
            imageUrl: viewUrl,
            imagePrompt: optimizedPositive
          };
        }
        const updated = { ...prev, history: newHistory };
        localStorage.setItem(`trpg_save_${prev.storyId}`, JSON.stringify({ gameState: updated }));
        return updated;
      });
    } catch (err) {
      console.error('Failed to generate image via ComfyUI:', err);
      alert(`🎨 ComfyUI 配图绘制失败: ${err.message}\n请检查本地 ComfyUI 是否已启动 (127.0.0.1:8188)`);
    } finally {
      clearInterval(timer);
      setDrawingImageIndex(null);
      setDrawingStage(null);
      setDrawingSeconds(0);
    }
  };

  const initGame = useCallback(async (storyId) => {
    setIsSubmitting(true);
    setErrorMsg('');
    setPrevGameState(null);
    setEditingMessageIndex(null);
    setEditingText('');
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

  const executeAction = async (text, customBaseState = null) => {
    const trimmed = text.trim();
    const targetBaseState = customBaseState || gameState;
    if (!trimmed || isSubmitting || !targetBaseState) return;

    // Validate LLM apiKey is present in local config
    const currentConfig = (llmConfig.apiKey && llmConfig.apiKey.trim()) ? llmConfig : getStoredLLMConfig();
    if (!currentConfig.apiKey || !currentConfig.apiKey.trim()) {
      alert('请先在设置中配置 LLM API Key！');
      setIsSettingsOpen(true);
      return;
    }

    // Save snapshot of current state before executing action for reliable rollback / regeneration
    setPrevGameState(JSON.parse(JSON.stringify(targetBaseState)));

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/game/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerInput: trimmed,
          gameState: targetBaseState,
          apiKey: currentConfig.apiKey,
          baseUrl: currentConfig.baseUrl,
          modelName: currentConfig.modelName,
          compressThreshold: currentConfig.compressThreshold || 20,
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
      setEditingMessageIndex(null);
      setEditingText('');

      if (updatedGameState) {
        localStorage.setItem(`trpg_save_${updatedGameState.storyId}`, JSON.stringify({
          gameState: updatedGameState
        }));

        // If autoGenerate is on in ComfyUI settings, trigger image generation for the new director narrative
        if (currentConfig.comfyConfig?.autoGenerate && updatedGameState.history?.length > 0) {
          const newIdx = updatedGameState.history.length - 1;
          const lastMsg = updatedGameState.history[newIdx];
          if (lastMsg && (lastMsg.role === 'director' || lastMsg.role === 'system')) {
            handleGenerateSceneImage(newIdx, lastMsg);
          }
        }

        // Non-blocking background world state tracking (Option 2)
        if (data.storyText) {
          fetch('/api/game/track-state', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              playerInput: trimmed,
              storyText: data.storyText,
              currentGameState: updatedGameState,
              trackerConfig: currentConfig.trackerConfig || null,
              mainConfig: {
                apiKey: currentConfig.apiKey,
                baseUrl: currentConfig.baseUrl,
                modelName: currentConfig.modelName
              }
            })
          })
          .then(res => res.json())
          .then(trackData => {
            if (trackData && trackData.trackerState) {
              const { currentTime, currentLocation, questStatus, activeNpcs } = trackData.trackerState;
              setGameState(prev => {
                if (!prev || prev.storyId !== updatedGameState.storyId) return prev;
                const nextState = {
                  ...prev,
                  currentTime: currentTime || prev.currentTime,
                  currentLocation: currentLocation || prev.currentLocation,
                  questStatus: questStatus || prev.questStatus,
                  activeNpcs: Array.isArray(activeNpcs) ? activeNpcs : prev.activeNpcs
                };
                localStorage.setItem(`trpg_save_${nextState.storyId}`, JSON.stringify({
                  gameState: nextState
                }));
                return nextState;
              });
            }
          })
          .catch(trackErr => {
            console.error('Background state tracker error:', trackErr);
          });
        }
      }
    } catch (err) {
      console.error('Action error:', err);
      setErrorMsg(err.message || '行动执行失败');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmEditAndRerun = (playerMsgIndex, newText) => {
    if (!newText.trim() || isSubmitting) return;
    let baseState = null;
    if (prevGameState && prevGameState.history && prevGameState.history.length <= playerMsgIndex) {
      baseState = JSON.parse(JSON.stringify(prevGameState));
    } else if (gameState?.history) {
      baseState = {
        ...gameState,
        history: gameState.history.slice(0, playerMsgIndex)
      };
    }
    executeAction(newText, baseState);
  };

  const handleRegenerateLastTurn = () => {
    if (isSubmitting || !gameState?.history) return;
    const history = gameState.history;
    const lastPlayerIdx = history.reduce((lastIdx, msg, idx) => msg.role === 'player' ? idx : lastIdx, -1);
    if (lastPlayerIdx === -1) return;

    const lastInput = history[lastPlayerIdx].content;
    let baseState = null;
    if (prevGameState && prevGameState.history && prevGameState.history.length <= lastPlayerIdx) {
      baseState = JSON.parse(JSON.stringify(prevGameState));
    } else {
      baseState = {
        ...gameState,
        history: history.slice(0, lastPlayerIdx)
      };
    }
    executeAction(lastInput, baseState);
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
      gameState
    };
    localStorage.setItem(`trpg_save_${gameState.storyId}`, JSON.stringify(savePayload));
    alert(`💾 剧本《${activeStoryTitle}》的手动存档已保存成功！下次点击切换剧本时，可选择恢复进度。`);
  };

  const loadGameProgress = (storyId) => {
    const raw = localStorage.getItem(`trpg_save_${storyId}`);
    if (!raw) return;
    try {
      const { gameState: savedState } = JSON.parse(raw);
      setGameState(savedState);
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

  const historyList = gameState?.history || [];
  const lastPlayerIndex = historyList.reduce((lastIdx, m, i) => m.role === 'player' ? i : lastIdx, -1);
  const lastDirectorIndex = historyList.reduce((lastIdx, m, i) => (m.role === 'director' || m.role === 'system') ? i : lastIdx, -1);

  const renderBubbleHeader = (role, msg, idx) => {
    let title = '🎬 剧本';
    if (role === 'player') title = '👤 你的行动';
    else if (role === 'director') title = '🎭 GM剧情推演';
    else if (role === 'trigger') title = `⚡ 剧情软触发：${msg?.triggerName || '突发事件'}`;

    return (
      <div className="bubble-header">
        <span className="bubble-header-title">{title}</span>
        <div className="bubble-header-actions">
          {role === 'player' && idx === lastPlayerIndex && !isSubmitting && editingMessageIndex !== idx && (
            <button
              type="button"
              className="btn-bubble-action btn-bubble-action-orange"
              onClick={() => {
                setEditingMessageIndex(idx);
                setEditingText(msg.content);
              }}
              title="编辑此句输入并重新推演"
            >
              ✏️ 编辑重推
            </button>
          )}
          {role === 'director' && idx === lastDirectorIndex && lastPlayerIndex !== -1 && !isSubmitting && (
            <button
              type="button"
              className="btn-bubble-action btn-bubble-action-purple"
              onClick={handleRegenerateLastTurn}
              title="重新推演并生成本幕剧情"
            >
              🔄 重新推演
            </button>
          )}
        </div>
      </div>
    );
  };

  const getBubbleClass = (role) => {
    if (role === 'player') return 'bubble-player';
    if (role === 'director') return 'bubble-director';
    if (role === 'trigger') return 'bubble-trigger';
    return 'bubble-system';
  };

  if (currentView === 'creator') {
    return (
      <StoryCreator
        initialStoryId={creatorStoryId}
        availableStories={availableStories}
        onClose={() => setCurrentView('game')}
        onSaveStory={async () => {
          await fetchStories();
        }}
        onPlayStory={async (storyId) => {
          await fetchStories();
          await initGame(storyId);
          setCurrentView('game');
        }}
      />
    );
  }

  return (
    <div className="app-layout">
      {/* Top Navigation */}
      <header className="top-navbar">
        <div className="top-navbar-left">
          <button
            type="button"
            className="mobile-sidebar-toggle-btn hud-button hud-button-blue"
            onClick={() => setIsMobileSidebarOpen(prev => !prev)}
            title="查看角色属性与世界状态"
          >
            📊 <span className="btn-text">状态</span>
          </button>
          <div className="app-logo">
            🎲 <span className="logo-text">L-TRPG Engine</span>
          </div>
          {activeStoryTitle && (
            <div className="active-story-badge" title={activeStoryTitle}>
              <span>📖 {activeStoryTitle}</span>
            </div>
          )}
        </div>
        <div className="top-navbar-right">
          <button
            type="button"
            className="hud-button navbar-btn navbar-btn-creator"
            style={{ borderColor: 'var(--hud-orange)', color: '#fed7aa', background: 'rgba(249, 115, 22, 0.15)' }}
            onClick={() => {
              setCreatorStoryId(gameState?.storyId || '__new__');
              setCurrentView('creator');
              setIsMobileSidebarOpen(false);
            }}
            title="故事工坊 (可视化创作与节点编辑)"
          >
            <span className="btn-icon">🖋️</span> <span className="btn-text">工坊</span>
          </button>
          {gameState && (
            <button
              type="button"
              className="hud-button navbar-btn navbar-btn-save"
              onClick={saveGameProgress}
              style={{ borderColor: 'var(--hud-orange)', color: '#ffedd5', background: 'rgba(249, 115, 22, 0.12)' }}
              title="保存当前进度到本地"
            >
              <span className="btn-icon">💾</span> <span className="btn-text">存档</span>
            </button>
          )}
          <button
            type="button"
            className="hud-button hud-button-blue navbar-btn navbar-btn-switch"
            onClick={() => {
              fetchStories();
              setSelectedStoryId(gameState?.storyId || null);
              setIsStoryModalOpen(true);
              setIsMobileSidebarOpen(false);
            }}
            title="切换或导入故事剧本"
          >
            <span className="btn-icon">📂</span> <span className="btn-text">剧本</span>
          </button>
          <button
            type="button"
            className="hud-button hud-button-primary navbar-btn navbar-btn-settings"
            onClick={() => {
              setIsSettingsOpen(true);
              setIsMobileSidebarOpen(false);
            }}
            title="大模型与 ComfyUI 配置"
          >
            <span className="btn-icon">⚙️</span> <span className="btn-text">设置</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <div className="main-container">
        {/* Mobile Sidebar Backdrop Overlay */}
        {isMobileSidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setIsMobileSidebarOpen(false)}
            title="点击关闭状态面板"
          />
        )}

        {/* Sidebar */}
        <aside className={`sidebar-wrapper ${isMobileSidebarOpen ? 'sidebar-mobile-open' : ''}`}>
          <div className="sidebar-mobile-header">
            <span className="sidebar-mobile-title">📊 角色与世界状态</span>
            <button
              type="button"
              className="sidebar-mobile-close-btn"
              onClick={() => setIsMobileSidebarOpen(false)}
              title="关闭"
            >
              ✕
            </button>
          </div>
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

              if (roleClass === 'trigger') {
                return (
                  <div key={index} className="chat-row role-trigger">
                    <div className="chat-bubble bubble-trigger">
                      <div className="bubble-header">
                        <span className="trigger-log-icon">⚡</span>
                        <span>突发剧情软触发：<strong>{msg.triggerName || msg.triggerId || '隐藏事件'}</strong></span>
                      </div>
                      <div className="bubble-content">
                        <div className="trigger-log-badge">🎯 软触发器激活 · 已隐式注入 GM 上下文</div>
                        <div className="trigger-log-title">{msg.content}</div>
                        {msg.triggerPrompt && (
                          <div className="trigger-log-prompt-box">
                            <span className="trigger-prompt-label">📜 GM 隐式剧情演义指令：</span>
                            <span className="trigger-prompt-text">{msg.triggerPrompt}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              const isDirectorOrOpening = roleClass === 'director' || (roleClass === 'system' && index === 0);

              return (
                <div key={index} className={`chat-row role-${roleClass}`}>
                  <div className={`chat-bubble ${getBubbleClass(roleClass)}`}>
                    {renderBubbleHeader(roleClass, msg, index)}
                    <div className="bubble-content">
                      {roleClass === 'player' && editingMessageIndex === index ? (
                        <div className="inline-edit-box">
                          <textarea
                            className="hud-textarea inline-edit-textarea"
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            rows={2}
                            autoFocus
                            placeholder="修改你的行动描述..."
                          />
                          <div className="inline-edit-actions">
                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-primary"
                              onClick={() => handleConfirmEditAndRerun(index, editingText)}
                              disabled={isSubmitting || !editingText.trim()}
                            >
                              💾 保存并重新推演
                            </button>
                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-secondary"
                              onClick={() => {
                                setEditingMessageIndex(null);
                                setEditingText('');
                              }}
                              disabled={isSubmitting}
                            >
                              ✕ 取消
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="bubble-text">{msg.content}</div>
                      )}

                      {/* Scene Illustration for Director or Opening Scene */}
                      {isDirectorOrOpening && msg.imageUrl && (
                        <div className="scene-illustration-container">
                          <div
                            className="scene-illustration-wrapper"
                            onClick={() => setLightboxImage({ url: msg.imageUrl, prompt: msg.imagePrompt, title: `第 ${index + 1} 幕场景插图` })}
                            title="点击全屏放大预览插图"
                          >
                            <img src={msg.imageUrl} alt="场景插画" className="scene-illustration-img" />
                            <div className="scene-img-overlay">
                              <span className="scene-img-zoom-hint">🔍 点击全屏预览</span>
                            </div>
                          </div>
                          <div className="scene-illustration-actions">
                            {msg.imagePrompt && (
                              <div className="scene-img-prompt-tag" title={msg.imagePrompt}>
                                🎨 描述: {msg.imagePrompt.length > 45 ? msg.imagePrompt.slice(0, 45) + '...' : msg.imagePrompt}
                              </div>
                            )}
                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-blue"
                              onClick={() => handleGenerateSceneImage(index, msg)}
                              disabled={drawingImageIndex === index}
                              title="使用 ComfyUI 重新绘制此幕插图"
                            >
                              🔄 重新绘制
                            </button>
                          </div>
                        </div>
                      )}

                      {isDirectorOrOpening && drawingImageIndex === index && (
                        <div className="scene-illustration-loading hud-panel">
                          <div className="loading-pulse-ring" />
                          <div className="loading-text">
                            {drawingStage === 'synthesizing' ? (
                              <>
                                <span style={{ fontWeight: 600, color: 'var(--hud-orange)' }}>
                                  🧠 插画专家 LLM 正在提炼视觉提示词...
                                </span>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  综合世界观、时空环境、角色装备与剧情动作构思构图中 ({drawingSeconds}s)
                                </span>
                              </>
                            ) : (
                              <>
                                <span style={{ fontWeight: 600, color: 'var(--hud-cyan)' }}>
                                  ⚡ ComfyUI 正在进行扩散采样绘制...
                                </span>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  连接本地 127.0.0.1:8188 采样渲染中 ({drawingSeconds}s)
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      )}

                      {isDirectorOrOpening && !msg.imageUrl && drawingImageIndex !== index && (
                        <div className="scene-illustration-footer">
                          <button
                            type="button"
                            className="btn-draw-scene-illustration"
                            onClick={() => handleGenerateSceneImage(index, msg)}
                            title="点击调用本地 ComfyUI 为本幕场景生成插画"
                          >
                            🎨 绘制本幕插图
                          </button>
                        </div>
                      )}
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
                    className="story-select-card"
                    onClick={() => {
                      setIsStoryModalOpen(false);
                      setCreatorStoryId('__new__');
                      setCurrentView('creator');
                    }}
                    style={{ borderColor: 'var(--hud-orange)', borderStyle: 'dashed', background: 'rgba(249, 115, 22, 0.04)' }}
                  >
                    <div className="story-select-title" style={{ color: 'var(--hud-orange)' }}>
                      ✨ 可视化创建新剧本 (工坊)
                    </div>
                    <div className="story-select-desc">
                      类似 SillyTavern 酒馆 UI，可视化配置世界观、NPC与软触发器。
                    </div>
                  </div>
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
                      ➕ 导入新故事剧本 (代码)
                    </div>
                    <div className="story-select-desc">
                      通过编写 Markdown 或 JSON 文本一键生成/导入游戏。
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
                      <div className="pane-header-row" style={{ marginBottom: '0.5rem' }}>
                        <h4 className="preview-section-title" style={{ margin: 0 }}>📖 剧本：{selectedStory.title}</h4>
                        <button
                          type="button"
                          className="hud-button hud-button-sm"
                          style={{ borderColor: 'var(--hud-blue)', color: '#bae6fd', fontSize: '0.75rem' }}
                          onClick={() => {
                            setIsStoryModalOpen(false);
                            setCreatorStoryId(selectedStory.id);
                            setCurrentView('creator');
                          }}
                        >
                          🖋️ 在工坊中编辑此剧本
                        </button>
                      </div>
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
                    {selectedStoryId && (
                      <button
                        type="button"
                        className="hud-button"
                        style={{ borderColor: 'var(--hud-blue)', color: '#bae6fd' }}
                        onClick={() => {
                          setIsStoryModalOpen(false);
                          setCreatorStoryId(selectedStoryId);
                          setCurrentView('creator');
                        }}
                      >
                        🖋️ 在工坊中编辑
                      </button>
                    )}
                    {selectedStoryId && localStorage.getItem(`trpg_save_${selectedStoryId}`) && (
                      <button
                        type="button"
                        className="hud-button"
                        style={{ borderColor: 'var(--hud-orange)', color: '#ffedd5', background: 'rgba(249, 115, 22, 0.12)' }}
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

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div className="modal-overlay lightbox-overlay" onClick={() => setLightboxImage(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-header">
              <span className="lightbox-title">🖼️ {lightboxImage.title || '场景插图全屏预览'}</span>
              <div className="lightbox-actions">
                <a
                  href={lightboxImage.url}
                  download="trpg_scene_illustration.png"
                  className="hud-button hud-button-sm hud-button-blue"
                  target="_blank"
                  rel="noreferrer"
                >
                  ⬇️ 下载插图
                </a>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setLightboxImage(null)}
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="lightbox-body">
              <img src={lightboxImage.url} alt="场景原画" className="lightbox-full-img" />
              {lightboxImage.prompt && (
                <div className="lightbox-prompt-box">
                  <span className="lightbox-prompt-label">🎨 画面提示词 (Prompt)：</span>
                  <span className="lightbox-prompt-text">{lightboxImage.prompt}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
