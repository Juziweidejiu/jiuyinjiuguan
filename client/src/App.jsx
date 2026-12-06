import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import SettingsModal from './components/SettingsModal';
import StatusPanel from './components/StatusPanel';
import WorldSituationPanel from './components/WorldSituationPanel';
import StoryCreator from './components/StoryCreator';
import ActionChoicesPanel from './components/ActionChoicesPanel';
import { getStoredLLMConfig, saveLLMConfig, fetchAndSyncConfig, getStoredUiTheme, applyUiTheme } from './utils/storage';
import { ttsPlayer } from './utils/ttsPlayer';
import { reconcileGameStateWithStory, sanitizeTrackerState, isDossierEnabledStory } from './utils/gameState';
import { switchActiveNeigong, equipDossierGear, unequipDossierSlot, discardDossierItem } from './utils/dossierEngine';
import { DC_TIER_CONFIG } from './utils/chaosEngine';
import {
  getAvailableStories as getStandaloneStories,
  getStoryDetail as getStandaloneStoryDetail,
  initGameState as initStandaloneGame,
  executeAction as executeStandaloneAction,
  fetchWorldStateTracker as fetchStandaloneWorldStateTracker,
  useOfflineDossierItem as applyOfflineDossierItem,
  previewStandaloneNeigongRespec,
  respecStandaloneNeigong,
  promoteOfflineCodexEntry,
  getOfflineCodexOverlay
} from './services/standaloneEngine';

const extractCodexOverlayIds = (overlay) => {
  if (!overlay || typeof overlay !== 'object') return [];
  const ids = [];
  for (const bucket of ['npcs', 'equipment', 'items']) {
    const list = Array.isArray(overlay[bucket]) ? overlay[bucket] : [];
    for (const item of list) {
      const id = typeof item?.id === 'string' ? item.id.trim() : '';
      if (!id) continue;
      ids.push(id);
      if (id.startsWith('codex_') && id.length > 6) {
        ids.push(id.slice(6));
      }
    }
  }
  return Array.from(new Set(ids));
};

const READING_FONT_MODES = [
  { key: 'sans', label: '雅黑', title: '清朗雅黑（最清晰省眼）' },
  { key: 'serif', label: '宋体', title: '书卷宋体（纸书小说感）' },
  { key: 'kai', label: '楷韵', title: '古籍楷韵（古典墨卷感）' }
];

const STANCE_OPTIONS = [
  { value: 'cautious', label: '稳妥', hint: '求稳避险，算筹 +1，减缓变数攀升（Alt+1）' },
  { value: 'normal', label: '寻常', hint: '不偏不倚，按本色推演（Alt+2）' },
  { value: 'reckless', label: '搏命', hint: '孤注一掷，算筹 -1，极易激化江湖暗流（Alt+3）' }
];

const FATE_TIER_LABELS = {
  great_success: '上签',
  partial_success: '中签',
  failure: '下签'
};

const TTS_PREVIEW_SAMPLE = '夜风微凉，客栈门前灯影摇曳。“阁下夜访至此，不知所为何事？”';
const TTS_PREVIEW_KEY = '__tts_preview__';

const computeAttrDeltas = (prevAttrs, nextAttrs) => {
  if (!prevAttrs || !nextAttrs || typeof prevAttrs !== 'object' || typeof nextAttrs !== 'object') {
    return {};
  }
  const deltas = {};
  const keys = new Set([...Object.keys(prevAttrs), ...Object.keys(nextAttrs)]);
  for (const key of keys) {
    const prevVal = Number(prevAttrs[key] ?? 0);
    const nextVal = Number(nextAttrs[key] ?? 0);
    const diff = Math.round(nextVal - prevVal);
    if (Number.isFinite(diff) && diff !== 0) {
      deltas[key] = diff;
    }
  }
  return deltas;
};

const renderNarrativeContent = (text) => {
  if (typeof text !== 'string' || !text.includes('**')) return text;
  const parts = text.split(/(\*\*[^*\n]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="narrative-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
};

const triggerHaptic = (duration = 15) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(duration); } catch {}
  }
};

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
  const [isLoadModalOpen, setIsLoadModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isThreeColumnDesktop, setIsThreeColumnDesktop] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1280px)').matches
      : false
  ));
  const [savedSavesVersion, setSavedSavesVersion] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mediaQuery = window.matchMedia('(min-width: 1280px)');
    const handleChange = (e) => {
      const matches = typeof e?.matches === 'boolean' ? e.matches : mediaQuery.matches;
      setIsThreeColumnDesktop(matches);
      if (matches) {
        setIsMobileSidebarOpen(false);
      }
    };
    handleChange(mediaQuery);
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
      return () => mediaQuery.removeListener(handleChange);
    }
    return undefined;
  }, []);

  // Configuration state
  const [llmConfig, setLlmConfig] = useState({ apiKey: '', baseUrl: '', modelName: '' });
  const [uiTheme, setUiTheme] = useState(() => getStoredUiTheme());
  const [chatFontSize, setChatFontSize] = useState(() => getStoredLLMConfig().chatFontSize || 17);
  const [chatLineHeight, setChatLineHeight] = useState(() => getStoredLLMConfig().chatLineHeight || 1.85);
  const [chatFontFamily, setChatFontFamily] = useState(() => getStoredLLMConfig().chatFontFamily || 'sans');
  const [ttsPlayState, setTtsPlayState] = useState(() => ttsPlayer.getState());
  const [ttsEnabled, setTtsEnabled] = useState(() => Boolean(getStoredLLMConfig().ttsConfig?.enabled));

  useEffect(() => {
    const unsub = ttsPlayer.subscribe(setTtsPlayState);
    return () => {
      unsub();
      ttsPlayer.stop();
    };
  }, []);

  useEffect(() => {
    applyUiTheme(uiTheme);
  }, [uiTheme]);

  // Story & Game states
  const [availableStories, setAvailableStories] = useState([]);
  const [activeStoryTitle, setActiveStoryTitle] = useState('');
  const [globalAttributes, setGlobalAttributes] = useState([]);
  const [gameState, setGameState] = useState(null);
  const [lastAttrDeltas, setLastAttrDeltas] = useState({});
  const [selectedStoryId, setSelectedStoryId] = useState(null);

  // Form & Action states
  const [actionInput, setActionInput] = useState('');
  const [actionStance, setActionStance] = useState('normal');
  const [expandedFateMap, setExpandedFateMap] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [standaloneMode, setStandaloneMode] = useState(false);
  const [promotedCodexIds, setPromotedCodexIds] = useState([]);
  const [statusBanner, setStatusBanner] = useState(null);
  const statusBannerTimerRef = useRef(null);

  const showStatusBanner = useCallback((type, text) => {
    if (!text) return;
    if (statusBannerTimerRef.current) {
      clearTimeout(statusBannerTimerRef.current);
    }
    setStatusBanner({ type, text });
    statusBannerTimerRef.current = setTimeout(() => {
      setStatusBanner(null);
      statusBannerTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => () => {
    if (statusBannerTimerRef.current) {
      clearTimeout(statusBannerTimerRef.current);
    }
  }, []);

  useEffect(() => {
    const handleStanceShortcut = (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key === '1') {
        e.preventDefault();
        setActionStance('cautious');
      } else if (e.key === '2') {
        e.preventDefault();
        setActionStance('normal');
      } else if (e.key === '3') {
        e.preventDefault();
        setActionStance('reckless');
      }
    };
    window.addEventListener('keydown', handleStanceShortcut);
    return () => window.removeEventListener('keydown', handleStanceShortcut);
  }, []);

  // ComfyUI Image Generation states
  const [drawingImageIndex, setDrawingImageIndex] = useState(null);
  const [drawingSeconds, setDrawingSeconds] = useState(0);
  const [drawingStage, setDrawingStage] = useState(null); // 'synthesizing' | 'sampling' | null
  const [lightboxImage, setLightboxImage] = useState(null); // { url, prompt, title }
  const messagesEndRef = useRef(null);
  const actionInputRef = useRef(null);
  const hasBootstrappedRef = useRef(false);

  // Import story states
  const [importId, setImportId] = useState('');
  const [importMd, setImportMd] = useState('');
  const [importError, setImportError] = useState('');
  const [importSuccess, setImportSuccess] = useState(false);

  // Turn edit & rollback states
  const [editingMessageIndex, setEditingMessageIndex] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [prevGameState, setPrevGameState] = useState(null);

  // Server-side cloud save states
  const [serverSaves, setServerSaves] = useState([]);

  const fetchServerSaves = useCallback(async () => {
    try {
      const res = await fetch('/api/game/saves');
      if (res.ok) {
        const data = await res.json();
        if (data.saves) {
          setServerSaves(data.saves);
          return data.saves;
        }
      }
    } catch (e) {
      console.error('Failed to fetch server saves:', e);
    }
    return [];
  }, []);

  const syncSaveToServer = async (payload) => {
    if (!payload || !payload.storyId) return;
    try {
      await fetch('/api/game/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId: payload.storyId, savePayload: payload })
      });
      fetchServerSaves();
    } catch (err) {
      console.error('Sync save to server error:', err);
    }
  };

  const persistGameState = useCallback((storyId, updatedState, customTitle = null) => {
    if (!storyId || !updatedState) return null;
    const now = new Date();
    const targetStory = availableStories.find(s => s.id === storyId);
    const title = customTitle || targetStory?.title || activeStoryTitle || storyId;

    const savePayload = {
      storyId,
      storyTitle: title,
      gameState: updatedState,
      savedAt: now.toISOString(),
      savedAtFormatted: now.toLocaleString(),
      turnCount: updatedState.history ? updatedState.history.filter(h => h.role === 'player').length : 0,
      totalMessages: updatedState.history?.length || 0,
      currentLocation: updatedState.currentLocation || '起始地点',
      currentTime: updatedState.currentTime || '开始',
      playerAttributes: updatedState.playerAttributes || {}
    };

    localStorage.setItem(`trpg_save_${storyId}`, JSON.stringify(savePayload));
    setSavedSavesVersion(v => v + 1);
    syncSaveToServer(savePayload);
    return savePayload;
  }, [availableStories, activeStoryTitle, fetchServerSaves]);

  const getAllLocalSaves = useCallback(() => {
    const savesMap = new Map();

    // 1. Load from serverSaves
    (serverSaves || []).forEach(s => {
      if (s && s.storyId) {
        const targetStory = availableStories.find(st => st.id === s.storyId);
        savesMap.set(s.storyId, {
          key: `trpg_save_${s.storyId}`,
          storyId: s.storyId,
          storyTitle: s.storyTitle || targetStory?.title || s.storyId,
          savedAt: s.savedAt || '',
          savedAtFormatted: s.savedAtFormatted || (s.savedAt ? new Date(s.savedAt).toLocaleString() : '云端存档'),
          turnCount: s.turnCount !== undefined ? s.turnCount : (s.gameState?.history ? s.gameState.history.filter(h => h.role === 'player').length : 0),
          totalMessages: s.totalMessages || (s.gameState?.history?.length || 0),
          currentLocation: s.currentLocation || s.gameState?.currentLocation || '未知地点',
          currentTime: s.currentTime || s.gameState?.currentTime || '',
          playerAttributes: s.playerAttributes || s.gameState?.playerAttributes || {},
          gameState: s.gameState,
          isCloud: true
        });
      }
    });

    // 2. Load from localStorage
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('trpg_save_')) {
        const storyId = key.replace('trpg_save_', '');
        try {
          const raw = localStorage.getItem(key);
          const data = JSON.parse(raw);
          const existing = savesMap.get(storyId);
          if (!existing || new Date(data.savedAt || 0) >= new Date(existing.savedAt || 0)) {
            const targetStory = availableStories.find(st => st.id === storyId);
            savesMap.set(storyId, {
              key,
              storyId,
              storyTitle: data.storyTitle || targetStory?.title || storyId,
              savedAt: data.savedAt || '',
              savedAtFormatted: data.savedAtFormatted || (data.savedAt ? new Date(data.savedAt).toLocaleString() : '未知时间'),
              turnCount: data.turnCount !== undefined ? data.turnCount : (data.gameState?.history ? data.gameState.history.filter(h => h.role === 'player').length : 0),
              totalMessages: data.totalMessages || (data.gameState?.history?.length || 0),
              currentLocation: data.currentLocation || data.gameState?.currentLocation || '未知地点',
              currentTime: data.currentTime || data.gameState?.currentTime || '',
              playerAttributes: data.playerAttributes || data.gameState?.playerAttributes || {},
              gameState: data.gameState,
              isCloud: Boolean(existing?.isCloud)
            });
          }
        } catch {
          // ignore corrupted saves
        }
      }
    }

    return Array.from(savesMap.values()).sort((a, b) => new Date(b.savedAt || 0) - new Date(a.savedAt || 0));
  }, [serverSaves, availableStories, savedSavesVersion]);

  const loadGameProgress = useCallback((storyId, saveObj = null) => {
    ttsPlayer.stop();
    let parsed = saveObj;
    if (!parsed) {
      // Check serverSaves first, then localStorage
      const sSave = (serverSaves || []).find(s => s.storyId === storyId);
      const raw = localStorage.getItem(`trpg_save_${storyId}`);
      if (raw) {
        try {
          const lSave = JSON.parse(raw);
          if (sSave && lSave) {
            parsed = (new Date(sSave.savedAt || 0) >= new Date(lSave.savedAt || 0)) ? sSave : lSave;
          } else {
            parsed = sSave || lSave;
          }
        } catch {}
      } else {
        parsed = sSave;
      }
    }

    if (!parsed) {
      alert('未找到该剧本的存档数据！');
      return;
    }

    try {
      const savedState = parsed.gameState || parsed;
      if (!savedState || !savedState.storyId) {
        throw new Error('存档数据结构不完整');
      }

      console.log('[loadGameProgress] Loading save for storyId:', storyId, 'savedState.storyId:', savedState.storyId, 'history length:', savedState.history?.length);

      // Force React to re-render by first nulling the state, then setting the new value in next tick
      setGameState(null);

      // Clear all editing/rollback states
      setPrevGameState(null);
      setLastAttrDeltas({});
      setEditingMessageIndex(null);
      setEditingText('');
      setErrorMsg('');
      setActionInput('');

      const targetStory = availableStories.find(s => s.id === savedState.storyId);
      const title = parsed.storyTitle || (targetStory ? targetStory.title : savedState.storyId);
      setActiveStoryTitle(title);
      setSelectedStoryId(savedState.storyId);
      
      let finalState = savedState;
      if (targetStory) {
        if (targetStory.globalAttributes) {
          setGlobalAttributes(targetStory.globalAttributes);
        }
        finalState = reconcileGameStateWithStory(savedState, targetStory);
      }
      
      setIsStoryModalOpen(false);
      setIsLoadModalOpen(false);
      setImportError('');
      setImportSuccess(false);
      setCurrentView('game');

      // Cache locally
      const updatedSaveObj = {
        ...parsed,
        storyTitle: title,
        gameState: finalState
      };
      localStorage.setItem(`trpg_save_${savedState.storyId}`, JSON.stringify(updatedSaveObj));

      // Use setTimeout to ensure the null state flush happens first, forcing a full re-render
      setTimeout(() => {
        setGameState(finalState);
        console.log('[loadGameProgress] gameState applied for:', savedState.storyId, 'title:', title);
      }, 0);

    } catch (err) {
      console.error('Load game error:', err);
      alert('读取存档失败：数据已损坏或格式不兼容！');
    }
  }, [serverSaves, availableStories]);

  const deleteGameSave = async (storyId, storyTitle) => {
    if (window.confirm(`确定要删除剧本《${storyTitle || storyId}》的本地与云端存档吗？此操作无法恢复。`)) {
      localStorage.removeItem(`trpg_save_${storyId}`);
      try {
        await fetch(`/api/game/save/${storyId}`, { method: 'DELETE' });
        await fetchServerSaves();
      } catch (e) {
        console.error('Delete save error:', e);
      }
      setSavedSavesVersion(v => v + 1);
    }
  };

  const fetchStories = useCallback(async () => {
    try {
      const res = await fetch('/api/stories');
      if (!res.ok) throw new Error('获取故事列表失败');
      const stories = await res.json();
      setStandaloneMode(false);
      setAvailableStories(stories);
      setSelectedStoryId(prev => (prev || (stories.length > 0 ? stories[0].id : null)));
      return stories;
    } catch (err) {
      console.warn('Fetch server stories failed, falling back to standalone stories:', err);
      setStandaloneMode(true);
      const standalone = getStandaloneStories();
      setAvailableStories(standalone);
      setSelectedStoryId(prev => (prev || (standalone.length > 0 ? standalone[0].id : null)));
      return standalone;
    }
  }, []);

  const initGame = useCallback(async (storyId) => {
    ttsPlayer.stop();
    setIsSubmitting(true);
    setErrorMsg('');
    setPrevGameState(null);
    setLastAttrDeltas({});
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
      setStandaloneMode(false);
      setGameState(data.gameState);
      setActiveStoryTitle(data.title || storyId);
      setSelectedStoryId(storyId);
      setGlobalAttributes(data.globalAttributes || []);
    } catch (err) {
      console.warn('Server init failed, falling back to standalone engine:', err);
      setStandaloneMode(true);
      const targetStory = availableStories.find(s => s.id === storyId) || getStandaloneStoryDetail(storyId);
      const data = initStandaloneGame(targetStory);
      setGameState(data.gameState);
      setActiveStoryTitle(data.title || storyId);
      setSelectedStoryId(storyId);
      setGlobalAttributes(data.globalAttributes || []);
    } finally {
      setIsStoryModalOpen(false);
      setIsLoadModalOpen(false);
      setImportError('');
      setImportSuccess(false);
      setCurrentView('game');
      setIsSubmitting(false);
    }
  }, [availableStories]);

  // Fetch stories, sync config & initialize default story or resume cloud save on mount only once
  useEffect(() => {
    if (hasBootstrappedRef.current) return;
    hasBootstrappedRef.current = true;

    let isMounted = true;
    (async () => {
      // 1. Sync config from server so mobile devices automatically inherit API keys
      const syncedConfig = await fetchAndSyncConfig();
      if (isMounted) {
        setLlmConfig(syncedConfig);
        if (syncedConfig.chatFontSize) setChatFontSize(syncedConfig.chatFontSize);
        if (syncedConfig.chatLineHeight) setChatLineHeight(syncedConfig.chatLineHeight);
        if (syncedConfig.chatFontFamily) setChatFontFamily(syncedConfig.chatFontFamily);
        if (syncedConfig.ttsConfig) setTtsEnabled(Boolean(syncedConfig.ttsConfig.enabled));
      }

      // 2. Fetch server saves and stories
      const [stories, sSaves] = await Promise.all([
        fetchStories(),
        fetchServerSaves()
      ]);

      if (isMounted && stories && stories.length > 0) {
        const defaultStoryId = stories[0].id;
        const serverSave = (sSaves || []).find(s => s.storyId === defaultStoryId);
        const localRaw = localStorage.getItem(`trpg_save_${defaultStoryId}`);
        const localSave = localRaw ? JSON.parse(localRaw) : null;

        const bestSave = (serverSave && localSave)
          ? (new Date(serverSave.savedAt || 0) >= new Date(localSave.savedAt || 0) ? serverSave : localSave)
          : (serverSave || localSave);

        if (bestSave && (bestSave.gameState || bestSave.history)) {
          console.log('[App mount] Resuming existing save for:', defaultStoryId);
          loadGameProgress(defaultStoryId, bestSave);
        } else {
          initGame(defaultStoryId);
        }
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [fetchStories, initGame, fetchServerSaves, loadGameProgress]);

  // Generate scene illustration via ComfyUI with async non-blocking polling and live timer
  const handleGenerateSceneImage = async (msgIndex, msg) => {
    if (drawingImageIndex !== null) {
      alert('当前已有正在绘制中的插图任务，请稍候...');
      return;
    }

    const currentConfig = (llmConfig.apiKey && llmConfig.apiKey.trim()) ? llmConfig : getStoredLLMConfig();
    const comfy = currentConfig.comfyConfig || {};
    setDrawingImageIndex(msgIndex);
    setDrawingSeconds(0);
    setDrawingStage('synthesizing');

    try {
      // Step 1: Submit prompt to ComfyUI
      const submitRes = await fetch('/api/comfyui/prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storyId: gameState?.storyId,
          gameState,
          currentSceneText: msg.content || 'Cinematic dramatic fantasy scene',
          promptText: msg.imagePrompt || msg.content || 'Cinematic dramatic fantasy scene',
          negativePrompt: comfy.negativePrompt,
          checkpoint: comfy.checkpoint,
          width: comfy.width || 768,
          height: comfy.height || 768,
          steps: comfy.steps || 12,
          cfg: comfy.cfg || 7.0,
          sampler_name: comfy.sampler_name || 'euler',
          scheduler: comfy.scheduler || 'normal',
          stylePrefix: comfy.stylePrefix,
          comfyUrl: comfy.url || 'http://127.0.0.1:8188',
          workflowMode: comfy.workflowMode || 'standard',
          customWorkflowJson: comfy.customWorkflowJson,
          positiveNodeId: comfy.positiveNodeId,
          negativeNodeId: comfy.negativeNodeId,
          apiKey: currentConfig.apiKey,
          baseUrl: currentConfig.baseUrl,
          modelName: currentConfig.modelName
        })
      });

      const submitData = await submitRes.json();
      if (!submitRes.ok || !submitData.success || !submitData.promptId) {
        throw new Error(submitData.error || '提交 ComfyUI 任务失败');
      }

      const promptId = submitData.promptId;
      const optimizedPositive = submitData.positivePrompt || msg.content;
      setDrawingStage('sampling');

      // Step 2: Poll progress
      let viewUrl = null;
      const maxTries = 300;
      for (let i = 0; i < maxTries; i++) {
        await new Promise(r => setTimeout(r, 2000));
        try {
          const progRes = await fetch(`/api/comfyui/progress/${encodeURIComponent(promptId)}?comfyUrl=${encodeURIComponent(comfy.url || 'http://127.0.0.1:8188')}`);
          if (!progRes.ok) continue;
          const progData = await progRes.json();
          if (progData.completed) {
            if (!progData.success) throw new Error(progData.error || '绘图执行异常');
            viewUrl = progData.viewUrl;
            break;
          }
        } catch (pollErr) {
          if (pollErr.message && (pollErr.message.includes('绘图执行异常') || pollErr.message.includes('SafetensorError'))) throw pollErr;
        }
      }

      if (!viewUrl) throw new Error('ComfyUI 绘图等待超时（超过 10 分钟）');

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
        persistGameState(prev.storyId, updated);
        return updated;
      });
    } catch (err) {
      console.error('Illustration generation failed:', err);
      alert(`🎨 场景配图绘制失败: ${err.message}`);
    } finally {
      setDrawingImageIndex(null);
      setDrawingStage(null);
    }
  };

  // Timer for drawing progress
  useEffect(() => {
    let timer = null;
    if (drawingImageIndex !== null) {
      setDrawingSeconds(0);
      timer = setInterval(() => {
        setDrawingSeconds(s => s + 1);
      }, 1000);
    } else {
      setDrawingSeconds(0);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [drawingImageIndex]);

  const saveGameProgress = () => {
    if (!gameState) return;
    const savePayload = persistGameState(gameState.storyId, gameState, activeStoryTitle);
    if (savePayload) {
      alert(`💾 剧本《${savePayload.storyTitle}》的进度已成功保存！\n\n• 保存时间: ${savePayload.savedAtFormatted}\n• 当前地点: ${savePayload.currentLocation}\n• 累计行动: ${savePayload.turnCount} 轮\n• 跨端同步: 🌐 局域网云端已同步\n\n在手机或任何设备上点击顶部导航栏「⏳ 读档」即可直接恢复。`);
    }
  };

  const executeAction = async (text, customBaseState = null) => {
    ttsPlayer.unlock();
    ttsPlayer.stop();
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
    triggerHaptic(20);
    try {
      let data;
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
            trackerConfig: currentConfig.trackerConfig || null,
            stance: actionStance
          })
        });

        if (!res.ok) throw new Error('行动请求处理失败');
        data = await res.json();
        setStandaloneMode(false);
      } catch (backendErr) {
        console.warn('Backend server unreachable, executing via standalone engine:', backendErr);
        setStandaloneMode(true);
        const story = availableStories.find(s => s.id === targetBaseState.storyId) || getStandaloneStoryDetail(targetBaseState.storyId);
        data = await executeStandaloneAction({
          playerInput: trimmed,
          gameState: targetBaseState,
          story,
          config: currentConfig,
          stance: actionStance
        });
      }

      // Update history so director narrative has role 'director'
      const updatedGameState = data.gameState;
      if (updatedGameState && updatedGameState.history && updatedGameState.history.length > 0) {
        const lastIndex = updatedGameState.history.length - 1;
        if (updatedGameState.history[lastIndex].role === 'system') {
          updatedGameState.history[lastIndex].role = 'director';
        }
      }

      if (data.globalAttributes && Array.isArray(data.globalAttributes)) {
        setGlobalAttributes(data.globalAttributes);
      }
      if (data.title) {
        setActiveStoryTitle(data.title);
      }

      setGameState(updatedGameState);
      setLastAttrDeltas(computeAttrDeltas(targetBaseState?.playerAttributes, updatedGameState?.playerAttributes));
      setActionInput('');
      setEditingMessageIndex(null);
      setEditingText('');

      if (updatedGameState) {
        persistGameState(updatedGameState.storyId, updatedGameState);

        // If autoGenerate is on in ComfyUI settings, trigger image generation for the new director narrative
        if (updatedGameState.history?.length > 0) {
          const newIdx = updatedGameState.history.length - 1;
          const lastMsg = updatedGameState.history[newIdx];
          if (lastMsg && (lastMsg.role === 'director' || lastMsg.role === 'system')) {
            if (currentConfig.comfyConfig?.autoGenerate) {
              handleGenerateSceneImage(newIdx, lastMsg);
            }
            const latestTtsConfig = getStoredLLMConfig().ttsConfig;
            if (latestTtsConfig?.enabled && latestTtsConfig?.autoPlay) {
              ttsPlayer.playText({ text: lastMsg.content, messageKey: `msg-${newIdx}`, ttsConfig: latestTtsConfig, isManual: false });
            }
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
          .catch(() => {
            return fetchStandaloneWorldStateTracker({
              playerInput: trimmed,
              storyText: data.storyText,
              currentGameState: updatedGameState,
              trackerConfig: currentConfig.trackerConfig || null,
              mainConfig: {
                apiKey: currentConfig.apiKey,
                baseUrl: currentConfig.baseUrl,
                modelName: currentConfig.modelName
              }
            }).then(trackerState => ({ trackerState }));
          })
          .then(trackData => {
            if (trackData && trackData.trackerState) {
              setGameState(prev => {
                if (!prev || prev.storyId !== updatedGameState.storyId) return prev;
                const sanitized = sanitizeTrackerState(trackData.trackerState, prev);

                const updatedNpcs = { ...(prev.npcs || {}) };
                if (sanitized.npcs && typeof sanitized.npcs === 'object') {
                  Object.entries(sanitized.npcs).forEach(([npcId, trackedNpc]) => {
                    const prevNpc = updatedNpcs[npcId] || { name: npcId, status: {} };
                    updatedNpcs[npcId] = {
                      ...prevNpc,
                      location: trackedNpc.location || prevNpc.location || sanitized.currentLocation,
                      innerThought: trackedNpc.innerThought || prevNpc.innerThought || '',
                      shortTermGoal: trackedNpc.shortTermGoal || prevNpc.shortTermGoal || '',
                      longTermGoal: trackedNpc.longTermGoal || prevNpc.longTermGoal || '',
                      disposition: trackedNpc.disposition || prevNpc.disposition || 'neutral',
                      stanceIntent: trackedNpc.stanceIntent || prevNpc.stanceIntent || ''
                    };
                  });
                }

                const nextState = {
                  ...prev,
                  turnCount: prev.turnCount ?? 0,
                  chaosLevel: prev.chaosLevel ?? 20,
                  chaosCooldown: prev.chaosCooldown ?? 0,
                  pendingHooks: Array.isArray(prev.pendingHooks) ? prev.pendingHooks : [],
                  worldClocks: Array.isArray(prev.worldClocks) ? prev.worldClocks : [],
                  currentTime: sanitized.currentTime || prev.currentTime,
                  currentLocation: sanitized.currentLocation || prev.currentLocation,
                  questStatus: sanitized.questStatus || prev.questStatus,
                  playerInnerThought: sanitized.playerInnerThought || prev.playerInnerThought || '',
                  playerShortTermGoal: sanitized.playerShortTermGoal || prev.playerShortTermGoal || '',
                  playerLongTermGoal: sanitized.playerLongTermGoal || prev.playerLongTermGoal || '',
                  activeNpcs: Array.isArray(sanitized.activeNpcs) ? sanitized.activeNpcs : prev.activeNpcs,
                  npcs: updatedNpcs
                };
                persistGameState(nextState.storyId, nextState);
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
    ttsPlayer.unlock();
    ttsPlayer.stop();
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
    ttsPlayer.unlock();
    ttsPlayer.stop();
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

  const activeStoryDetail = useMemo(() => {
    const sid = gameState?.storyId || '';
    if (!sid) return null;
    const baseStory = availableStories.find((s) => s.id === sid) || getStandaloneStoryDetail(sid) || { id: sid };
    return {
      ...baseStory,
      globalAttributes: Array.isArray(baseStory.globalAttributes) && baseStory.globalAttributes.length > 0
        ? baseStory.globalAttributes
        : globalAttributes
    };
  }, [gameState?.storyId, availableStories, globalAttributes]);

  const dossierEnabled = Boolean(gameState && isDossierEnabledStory(activeStoryDetail, gameState));

  const activeChoices = useMemo(() => {
    if (Array.isArray(gameState?.currentChoices) && gameState.currentChoices.length > 0) {
      return gameState.currentChoices;
    }
    if (
      gameState
      && (gameState.history?.length || 0) <= 1
      && Array.isArray(activeStoryDetail?.startNode?.choices)
      && activeStoryDetail.startNode.choices.length > 0
    ) {
      return activeStoryDetail.startNode.choices;
    }
    return [];
  }, [gameState, activeStoryDetail]);

  const handleSwitchNeigong = useCallback((neigongId) => {
    if (isSubmitting || !gameState) return;
    const nextState = switchActiveNeigong(gameState, neigongId);
    setGameState(nextState);
    persistGameState(nextState.storyId, nextState);
  }, [isSubmitting, gameState, persistGameState]);

  const handleEquipGear = useCallback((gearId) => {
    if (isSubmitting || !gameState) return;
    const nextState = equipDossierGear(gameState, gearId, activeStoryDetail);
    setGameState(nextState);
    persistGameState(nextState.storyId, nextState);
  }, [isSubmitting, gameState, activeStoryDetail, persistGameState]);

  const handleUnequipSlot = useCallback((slotKey) => {
    if (isSubmitting || !gameState) return;
    const nextState = unequipDossierSlot(gameState, slotKey, activeStoryDetail);
    setGameState(nextState);
    persistGameState(nextState.storyId, nextState);
  }, [isSubmitting, gameState, activeStoryDetail, persistGameState]);

  const handleDiscardItem = useCallback((itemId) => {
    if (isSubmitting || !gameState || !itemId) return;
    const res = discardDossierItem(gameState.playerDossier, itemId, 'all', {
      storyId: activeStoryDetail?.id || gameState?.storyId,
      genre: activeStoryDetail?.genre || gameState?.genre
    });
    if (!res.ok) return;
    const nextState = { ...gameState, playerDossier: res.nextDossier };
    setGameState(nextState);
    persistGameState(nextState.storyId, nextState);
  }, [isSubmitting, gameState, activeStoryDetail, persistGameState]);

  const handlePreviewRespecNeigong = useCallback(async (neigongId) => {
    if (!gameState || !neigongId) {
      return { ok: false, reason: '当前状态不可转修' };
    }
    const storyId = gameState.storyId || selectedStoryId || '';
    const runOfflinePreview = () => previewStandaloneNeigongRespec(activeStoryDetail, gameState, neigongId);
    if (standaloneMode) {
      return runOfflinePreview();
    }
    try {
      const postPreview = () => fetch('/api/dossier/respec-neigong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId, neigongId, preview: true })
      });
      let res = await postPreview();
      if (res.status === 404 && storyId) {
        await fetch('/api/game/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyId,
            savePayload: {
              storyId,
              storyTitle: activeStoryTitle || storyId,
              gameState,
              savedAt: new Date().toISOString()
            }
          })
        });
        res = await postPreview();
      }
      const data = await res.json();
      if (data?.preview) return data.preview;
      return { ok: false, reason: data?.error || '无法获取转修预览' };
    } catch {
      setStandaloneMode(true);
      return runOfflinePreview();
    }
  }, [gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle]);

  const handleRespecNeigong = useCallback(async (neigongId) => {
    if (isSubmitting || !gameState || !neigongId) {
      return { ok: false, reason: '当前无法执行转修' };
    }
    const storyId = gameState.storyId || selectedStoryId || '';
    const applyRespecSuccess = (nextGameState, preview) => {
      setGameState(nextGameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, nextGameState?.playerAttributes));
      persistGameState(nextGameState.storyId || storyId, nextGameState);
      const targetName = preview?.target?.name || '新功法';
      const label = preview?.label || '散功转修';
      showStatusBanner('success', `【${label}】已改修《${targetName}》，法力 ${preview?.curNeili ?? ''}→${preview?.nextNeili ?? ''}`);
    };
    const runOfflineRespec = () => {
      const res = respecStandaloneNeigong(activeStoryDetail, gameState, neigongId);
      if (!res.ok) {
        showStatusBanner('error', res.reason || '转修失败');
        return { ok: false, reason: res.reason || '转修失败' };
      }
      applyRespecSuccess(res.gameState, res.preview);
      return { ok: true, gameState: res.gameState, preview: res.preview };
    };
    if (standaloneMode) {
      return runOfflineRespec();
    }
    try {
      const postRespec = () => fetch('/api/dossier/respec-neigong', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId, neigongId, preview: false })
      });
      let res = await postRespec();
      if (res.status === 404 && storyId) {
        await fetch('/api/game/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyId,
            savePayload: {
              storyId,
              storyTitle: activeStoryTitle || storyId,
              gameState,
              savedAt: new Date().toISOString()
            }
          })
        });
        res = await postRespec();
      }
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.gameState) {
        const reason = data?.error || '转修失败';
        showStatusBanner('error', reason);
        return { ok: false, reason };
      }
      applyRespecSuccess(data.gameState, data.preview);
      return { ok: true, gameState: data.gameState, preview: data.preview };
    } catch {
      setStandaloneMode(true);
      return runOfflineRespec();
    }
  }, [isSubmitting, gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle, persistGameState, showStatusBanner]);

  const activeStoryKey = gameState?.storyId || '';
  useEffect(() => {
    if (!activeStoryKey) {
      setPromotedCodexIds([]);
      return undefined;
    }
    let cancelled = false;
    const loadPromotedCodex = async () => {
      if (standaloneMode) {
        if (!cancelled) {
          setPromotedCodexIds(extractCodexOverlayIds(getOfflineCodexOverlay(activeStoryKey)));
        }
        return;
      }
      try {
        const res = await fetch(`/api/codex/${encodeURIComponent(activeStoryKey)}`);
        if (!res.ok) throw new Error('获取收录志失败');
        const data = await res.json();
        if (!cancelled) {
          setPromotedCodexIds(extractCodexOverlayIds(data?.overlay));
        }
      } catch {
        if (!cancelled) {
          setPromotedCodexIds(extractCodexOverlayIds(getOfflineCodexOverlay(activeStoryKey)));
        }
      }
    };
    loadPromotedCodex();
    return () => {
      cancelled = true;
    };
  }, [activeStoryKey, standaloneMode]);

  const handleUseItem = useCallback(async (itemId) => {
    if (isSubmitting || !gameState || !itemId) return;
    const storyId = gameState.storyId || selectedStoryId || '';

    const runOfflineUse = () => {
      const res = applyOfflineDossierItem(gameState, itemId);
      if (!res.ok) {
        showStatusBanner('error', res.reason || '物品使用失败');
        return;
      }
      setGameState(res.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, res.gameState?.playerAttributes));
      persistGameState(res.gameState.storyId || storyId, res.gameState);
      showStatusBanner('success', res.itemEvent || '已使用行囊物品');
    };

    if (standaloneMode) {
      runOfflineUse();
      return;
    }

    try {
      const postUseItem = () => fetch('/api/game/use-item', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId, itemId })
      });

      let res = await postUseItem();
      if (res.status === 404 && storyId) {
        await fetch('/api/game/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storyId,
            savePayload: {
              storyId,
              storyTitle: activeStoryTitle || storyId,
              gameState,
              savedAt: new Date().toISOString()
            }
          })
        });
        res = await postUseItem();
      }

      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.gameState) {
        showStatusBanner('error', data?.error || '物品使用失败');
        return;
      }
      setGameState(data.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, data.gameState?.playerAttributes));
      persistGameState(data.gameState.storyId || storyId, data.gameState);
      showStatusBanner('success', data.itemEvent || '已使用行囊物品');
    } catch {
      setStandaloneMode(true);
      runOfflineUse();
    }
  }, [isSubmitting, gameState, selectedStoryId, standaloneMode, activeStoryTitle, persistGameState, showStatusBanner]);

  const handlePromoteCodex = useCallback(async (bucket, entry) => {
    if (!gameState?.storyId || !bucket || !entry) return;
    const storyId = gameState.storyId;

    const recordSuccess = (promotedEntry) => {
      setPromotedCodexIds((prev) => {
        const next = new Set(prev);
        if (typeof entry?.id === 'string' && entry.id.trim()) next.add(entry.id.trim());
        if (typeof promotedEntry?.id === 'string' && promotedEntry.id.trim()) next.add(promotedEntry.id.trim());
        return Array.from(next);
      });
      const displayName = promotedEntry?.name || entry?.name || '条目';
      showStatusBanner('success', `「${displayName}」已收录入志，新开档可复用`);
    };

    const runOfflinePromote = () => {
      const res = promoteOfflineCodexEntry(storyId, bucket, entry);
      if (!res?.ok) {
        showStatusBanner('error', res?.error || '收录失败');
        return;
      }
      recordSuccess(res.entry);
    };

    if (standaloneMode) {
      runOfflinePromote();
      return;
    }

    try {
      const res = await fetch('/api/codex/promote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storyId, bucket, entry })
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        showStatusBanner('error', data?.error || '收录失败');
        return;
      }
      recordSuccess(data.entry);
    } catch {
      setStandaloneMode(true);
      runOfflinePromote();
    }
  }, [gameState?.storyId, standaloneMode, showStatusBanner]);

  const handleQuickInsert = useCallback((payload) => {
    if (!payload || typeof payload !== 'object') return;
    let targetName = '';
    let phrase = '';

    if (payload.kind === 'move') {
      const moveName = typeof payload.move?.name === 'string' ? payload.move.name.trim() : '';
      const artName = typeof payload.art?.name === 'string' ? payload.art.name.trim() : '';
      if (!moveName) return;
      targetName = moveName;
      phrase = artName ? `施展「${artName}·${moveName}」` : `施展「${moveName}」`;
    } else if (payload.kind === 'neigong') {
      const neigongName = typeof payload.neigong?.name === 'string' ? payload.neigong.name.trim() : '';
      if (!neigongName) return;
      targetName = neigongName;
      phrase = `运转「${neigongName}」打坐吐纳`;
    } else if (payload.kind === 'refine') {
      const neigongName = typeof payload.neigong?.name === 'string' ? payload.neigong.name.trim() : '';
      if (!neigongName) return;
      targetName = neigongName;
      phrase = `运转「${neigongName}」入定打坐，炼化体内药力`;
    } else if (payload.kind === 'practice') {
      const artName = typeof payload.art?.name === 'string' ? payload.art.name.trim() : '';
      if (!artName) return;
      targetName = artName;
      phrase = `静心演练「${artName}」，揣摩法诀火候`;
    } else if (payload.kind === 'item') {
      const itemName = typeof payload.item?.name === 'string' ? payload.item.name.trim() : '';
      if (!itemName) return;
      targetName = itemName;
      phrase = payload.item?.category === 'manual'
        ? `翻阅研读「${itemName}」`
        : `取出「${itemName}」使用`;
    } else if (payload.kind === 'blueprint') {
      const bpName = typeof payload.blueprint?.name === 'string' ? payload.blueprint.name.trim() : '';
      if (!bpName) return;
      targetName = bpName;
      const bpKind = payload.blueprint?.kind;
      if (bpKind === 'alchemy') {
        phrase = `开炉炼制「${bpName}」`;
      } else if (bpKind === 'formation') {
        phrase = `布设「${bpName}」`;
      } else if (bpKind === 'forging') {
        phrase = `开炉锻造「${bpName}」`;
      } else if (bpKind === 'talisman') {
        phrase = `执笔绘制「${bpName}」`;
      } else {
        phrase = `施用「${bpName}」`;
      }
    } else {
      return;
    }

    setActionInput((prev) => {
      const current = typeof prev === 'string' ? prev : '';
      if (!current.trim()) return phrase;
      if (current.includes(targetName)) return current;
      const separator = /[，。！？、；：,.!?;:\s]$/.test(current) ? '并' : '，并';
      return `${current}${separator}${phrase}`;
    });

    setIsMobileSidebarOpen(false);
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => actionInputRef.current?.focus());
    } else {
      actionInputRef.current?.focus();
    }
  }, []);

  const handleSaveSettings = (newConfig) => {
    setLlmConfig(newConfig);
    if (newConfig.chatFontSize) setChatFontSize(newConfig.chatFontSize);
    if (newConfig.chatLineHeight) setChatLineHeight(newConfig.chatLineHeight);
    if (newConfig.chatFontFamily) setChatFontFamily(newConfig.chatFontFamily);
    const nextTtsEnabled = Boolean(newConfig?.ttsConfig?.enabled);
    setTtsEnabled(nextTtsEnabled);
    if (!nextTtsEnabled) ttsPlayer.stop();
  };

  const ttsPreviewActive = ttsPlayState.messageKey === TTS_PREVIEW_KEY && (ttsPlayState.status === 'loading' || ttsPlayState.status === 'playing');
  const ttsPreviewError = ttsPlayState.messageKey === TTS_PREVIEW_KEY && ttsPlayState.status === 'error' ? ttsPlayState.error : null;

  const handlePreviewTts = useCallback((draftTtsConfig) => {
    ttsPlayer.unlock();
    if (ttsPreviewActive) { ttsPlayer.stop(); return; }
    ttsPlayer.playText({ text: TTS_PREVIEW_SAMPLE, messageKey: TTS_PREVIEW_KEY, ttsConfig: draftTtsConfig, isManual: true });
  }, [ttsPreviewActive]);

  const handleToggleTts = () => {
    const stored = getStoredLLMConfig();
    const nextEnabled = !ttsEnabled;
    const saved = saveLLMConfig({ ...stored, ttsConfig: { ...(stored.ttsConfig || {}), enabled: nextEnabled } });
    setTtsEnabled(nextEnabled);
    setLlmConfig((prev) => ({ ...prev, ...saved }));
    if (nextEnabled) ttsPlayer.unlock();
    else ttsPlayer.stop();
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

  const historyList = gameState?.history || [];
  const lastPlayerIndex = historyList.reduce((lastIdx, m, i) => m.role === 'player' ? i : lastIdx, -1);
  const lastDirectorIndex = historyList.reduce((lastIdx, m, i) => (m.role === 'director' || m.role === 'system') ? i : lastIdx, -1);

  const renderBubbleHeader = (role, msg, idx) => {
    let seal = '卷';
    let sealClass = 'jy-seal-mark jy-seal-mark-gold';
    let title = '开篇楔子';
    if (role === 'player') {
      seal = '行';
      sealClass = 'jy-seal-mark jy-seal-mark-jade';
      title = '侠客行事';
    } else if (role === 'director') {
      seal = '叙';
      sealClass = 'jy-seal-mark';
      title = '江湖演义';
    } else if (role === 'trigger') {
      seal = '机';
      sealClass = 'jy-seal-mark';
      title = `秘闻触发：${msg?.triggerName || '突发变故'}`;
    }

    const isDirectorOrOpening = role === 'director' || (role === 'system' && idx === 0);
    const messageKey = `msg-${idx}`;
    const isTtsLoading = ttsPlayState.messageKey === messageKey && ttsPlayState.status === 'loading';
    const isTtsPlaying = ttsPlayState.messageKey === messageKey && ttsPlayState.status === 'playing';
    const isTtsActive = isTtsLoading || isTtsPlaying;

    return (
      <div className="bubble-header">
        <span className="bubble-header-title">
          <span className={sealClass} style={{ width: '18px', height: '18px', fontSize: '10px' }} aria-hidden="true">{seal}</span>
          <span>{title}</span>
        </span>
        <div className="bubble-header-actions">
          {isDirectorOrOpening && (
            <button
              type="button"
              className={`btn-bubble-action btn-bubble-action-tts${isTtsActive ? ' is-active' : ''}${isTtsLoading ? ' is-loading' : ''}`}
              onClick={() => {
                ttsPlayer.unlock();
                if (isTtsActive) ttsPlayer.stop();
                else ttsPlayer.playText({ text: msg.content, messageKey, ttsConfig: getStoredLLMConfig().ttsConfig, isManual: true });
              }}
              title={isTtsActive ? '停止语音朗读' : '朗读此幕旁白与对白'}
            >
              {isTtsLoading ? '⏳ 合成中' : isTtsPlaying ? '⏹ 停止' : '🔊 朗读'}
            </button>
          )}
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
        onClose={async () => {
          setCurrentView('game');
          if (gameState?.storyId) {
            try {
              const res = await fetch(`/api/stories/${encodeURIComponent(gameState.storyId)}`);
              if (res.ok) {
                const latestStory = await res.json();
                if (latestStory && latestStory.id === gameState.storyId) {
                  setGlobalAttributes(latestStory.globalAttributes || []);
                  setActiveStoryTitle(latestStory.title || activeStoryTitle);
                  setGameState(prev => {
                    if (!prev) return prev;
                    const synced = reconcileGameStateWithStory(prev, latestStory);
                    persistGameState(synced.storyId, synced);
                    return synced;
                  });
                }
              }
            } catch (e) {
              console.error('Failed to sync story on creator close:', e);
            }
          }
        }}
        onSaveStory={async (savedStory) => {
          await fetchStories();
          if (savedStory && gameState && savedStory.id === gameState.storyId) {
            setGlobalAttributes(savedStory.globalAttributes || []);
            setActiveStoryTitle(savedStory.title || activeStoryTitle);
            setGameState(prev => {
              if (!prev) return prev;
              const synced = reconcileGameStateWithStory(prev, savedStory);
              persistGameState(synced.storyId, synced);
              return synced;
            });
          }
        }}
        onPlayStory={async (storyId) => {
          await fetchStories();
          await initGame(storyId);
          setCurrentView('game');
        }}
      />
    );
  }

  const storyKey = gameState?.storyId || '';
  const drawingStatus = drawingImageIndex !== null
    ? { stage: drawingStage || 'sampling', seconds: drawingSeconds }
    : null;

  return (
    <div
      className="app-layout"
      data-reading-font={chatFontFamily}
      style={{
        '--chat-font-size': `${chatFontSize}px`,
        '--chat-line-height': chatLineHeight
      }}
    >
      {/* Top Navigation */}
      {statusBanner && (
        <div
          role="status"
          aria-live="polite"
          onClick={() => setStatusBanner(null)}
          title="点击关闭提示"
          style={{
            position: 'fixed',
            top: '64px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
            maxWidth: 'min(92vw, 520px)',
            padding: '0.55rem 1rem',
            borderRadius: '6px',
            cursor: 'pointer',
            fontSize: '0.88rem',
            fontWeight: 500,
            background: 'var(--jy-bg-paper, var(--bg-panel, #1e2430))',
            color: statusBanner.type === 'error'
              ? 'var(--jy-crimson, var(--hud-red, #ef4444))'
              : 'var(--jy-jade, var(--hud-cyan, #10b981))',
            border: `1px solid ${statusBanner.type === 'error'
              ? 'var(--jy-crimson, var(--hud-red, #ef4444))'
              : 'var(--jy-jade, var(--hud-cyan, #10b981))'}`,
            boxShadow: 'var(--jy-shadow-modal, 0 8px 24px rgba(0, 0, 0, 0.28))'
          }}
        >
          {statusBanner.type === 'error' ? '⚠ ' : '✦ '}
          {statusBanner.text}
        </div>
      )}
      <header className="top-navbar">
        <div className="top-navbar-left">
          <button
            type="button"
            className="mobile-sidebar-toggle-btn hud-button hud-button-blue"
            onClick={() => setIsMobileSidebarOpen(prev => !prev)}
            title="查看角色卷宗与江湖名录"
          >
            📜 <span className="btn-text">卷宗</span>
          </button>
          <div className="app-logo">
            <span className="jy-seal-mark" aria-hidden="true">卷</span>
            <span className="logo-text">九阴跑团录</span>
          </div>
          {activeStoryTitle && (
            <div className="active-story-badge" title={activeStoryTitle}>
              <span>{activeStoryTitle}</span>
            </div>
          )}
        </div>
        <div className="top-navbar-right">
          {/* Quick Font Size Controls */}
          <div className="font-size-quick-ctrl" title="快捷调节叙事字号">
            <button
              type="button"
              className="hud-button font-quick-btn"
              onClick={() => {
                const next = Math.max(12, chatFontSize - 1);
                setChatFontSize(next);
                saveLLMConfig({ ...getStoredLLMConfig(), chatFontSize: next });
              }}
              title="缩小字号 (A-)"
              aria-label="缩小字号"
            >
              A-
            </button>
            <span
              className="font-quick-badge"
              onClick={() => setIsSettingsOpen(true)}
              title="当前字号，点击进入排版设置"
            >
              {chatFontSize}px
            </span>
            <button
              type="button"
              className="hud-button font-quick-btn"
              onClick={() => {
                const next = Math.min(26, chatFontSize + 1);
                setChatFontSize(next);
                saveLLMConfig({ ...getStoredLLMConfig(), chatFontSize: next });
              }}
              title="放大字号 (A+)"
              aria-label="放大字号"
            >
              A+
            </button>
            <button
              type="button"
              className="hud-button font-quick-btn font-family-quick-btn"
              onClick={() => {
                const idx = READING_FONT_MODES.findIndex(m => m.key === chatFontFamily);
                const next = READING_FONT_MODES[(idx + 1) % READING_FONT_MODES.length].key;
                setChatFontFamily(next);
                saveLLMConfig({ ...getStoredLLMConfig(), chatFontFamily: next });
              }}
              title={`切换正文字体（当前：${(READING_FONT_MODES.find(m => m.key === chatFontFamily) || READING_FONT_MODES[0]).title}）`}
              aria-label="切换阅读字体"
            >
              {(READING_FONT_MODES.find(m => m.key === chatFontFamily) || READING_FONT_MODES[0]).label}
            </button>
          </div>

          <button
            type="button"
            className={`hud-button navbar-btn navbar-btn-tts ${ttsEnabled ? 'is-enabled' : 'is-muted'}`}
            onClick={handleToggleTts}
            aria-pressed={ttsEnabled}
            title={ttsEnabled ? '关闭语音配音（当前：已开启）' : '开启语音配音（当前：已静音）'}
          >
            <span className="btn-icon">{ttsEnabled ? '🔊' : '🔇'}</span>
            <span className="btn-text">{ttsEnabled ? '配音' : '静音'}</span>
          </button>

          <button
            type="button"
            className="hud-button navbar-btn jy-theme-toggle-btn"
            onClick={() => setUiTheme(prev => (prev === 'gujuan' ? 'xuantan' : 'gujuan'))}
            title="切换界面画卷风格（古卷苍黄 / 玄檀夜读）"
          >
            <span className="btn-icon">{uiTheme === 'gujuan' ? '🏮' : '📜'}</span>
            <span className="btn-text">{uiTheme === 'gujuan' ? '玄檀' : '古卷'}</span>
          </button>

          <button
            type="button"
            className="hud-button navbar-btn jy-nav-btn-subtle navbar-btn-creator"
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
              className="hud-button navbar-btn jy-nav-btn-subtle navbar-btn-save"
              onClick={saveGameProgress}
              title="保存当前进度到本地与云端"
            >
              <span className="btn-icon">💾</span> <span className="btn-text">存档</span>
            </button>
          )}
          <button
            type="button"
            className="hud-button navbar-btn jy-nav-btn-subtle navbar-btn-load"
            onClick={() => {
              setIsLoadModalOpen(true);
              setIsMobileSidebarOpen(false);
            }}
            title="查看与读取历史存档"
          >
            <span className="btn-icon">⏳</span> <span className="btn-text">读档</span>
          </button>
          <button
            type="button"
            className="hud-button hud-button-blue navbar-btn navbar-btn-switch"
            onClick={() => {
              fetchStories();
              setSelectedStoryId(gameState?.storyId || null);
              setIsStoryModalOpen(true);
              setIsMobileSidebarOpen(false);
            }}
            title="切换或导入剧本秘籍"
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
            title="大模型、界面排版与 ComfyUI 配置"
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
        <aside className={`sidebar-wrapper sidebar-left ${isMobileSidebarOpen ? 'sidebar-mobile-open' : ''}`}>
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
            playerAttributeMax={gameState?.playerAttributeMax || {}}
            lastAttrDeltas={lastAttrDeltas}
            globalAttributes={globalAttributes}
            npcs={gameState?.npcs || {}}
            currentTime={gameState?.currentTime}
            currentLocation={gameState?.currentLocation}
            questStatus={gameState?.questStatus}
            playerInnerThought={gameState?.playerInnerThought}
            playerShortTermGoal={gameState?.playerShortTermGoal}
            playerLongTermGoal={gameState?.playerLongTermGoal}
            activeNpcs={gameState?.activeNpcs}
            chaosLevel={gameState?.chaosLevel ?? 20}
            worldClocks={gameState?.worldClocks || []}
            layoutMode={isThreeColumnDesktop ? 'character' : 'full'}
            storyKey={storyKey}
            drawingStatus={drawingStatus}
            enableDossier={dossierEnabled}
            playerDossier={gameState?.playerDossier}
            story={activeStoryDetail}
            gameState={gameState}
            onSwitchNeigong={handleSwitchNeigong}
            onPreviewRespecNeigong={handlePreviewRespecNeigong}
            onRespecNeigong={handleRespecNeigong}
            onEquipGear={handleEquipGear}
            onUnequipSlot={handleUnequipSlot}
            onQuickInsert={handleQuickInsert}
            onUseItem={handleUseItem}
            onDiscardItem={handleDiscardItem}
            onPromoteCodex={handlePromoteCodex}
            promotedCodexIds={promotedCodexIds}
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
                    {isDirectorOrOpening && ttsPlayState.status === 'error' && ttsPlayState.messageKey === `msg-${index}` && ttsPlayState.error && (
                      <div className="tts-bubble-error" role="status">⚠️ {ttsPlayState.error}</div>
                    )}
                    <div className="bubble-content">
                      {roleClass === 'director' && msg.fateResult?.requiresRoll && (() => {
                        const fate = msg.fateResult;
                        const tierLabel = fate.tierLabel || FATE_TIER_LABELS[fate.tier] || '命签';
                        const fateKey = `${gameState?.storyId || 'story'}-${index}`;
                        const isExpanded = Boolean(expandedFateMap[fateKey]);
                        const modText = fate.modifier >= 0 ? `+${fate.modifier}` : `${fate.modifier}`;
                        const dcMeta = DC_TIER_CONFIG[fate.dcTier] || DC_TIER_CONFIG.risky;
                        const dcRuleText = `${dcMeta.label}判定 · 下≤${dcMeta.failureMax} / 中${dcMeta.partialSuccessMin}~${dcMeta.greatSuccessMin - 1} / 上≥${dcMeta.greatSuccessMin}${fate.crit ? '（裸骰12强制上签）' : fate.fumble ? '（裸骰2强制下签）' : ''}`;
                        return (
                          <div className="jy-fate-strip" data-tier={fate.tier || 'partial_success'}>
                            <div className="jy-fate-summary-row">
                              <span className="jy-fate-title">
                                [{tierLabel}] {fate.title || '天命未明'}
                              </span>
                              <button
                                type="button"
                                className="jy-fate-toggle"
                                aria-expanded={isExpanded}
                                onClick={() => setExpandedFateMap(prev => ({ ...prev, [fateKey]: !prev[fateKey] }))}
                              >
                                {isExpanded ? '收起' : '算筹'}
                              </button>
                            </div>
                            {isExpanded && (
                              <div className="jy-fate-detail">
                                <div className="jy-fate-formula">
                                  2d6({fate.d1}+{fate.d2}) {modText} = {fate.total}
                                </div>
                                <div className="jy-fate-breakdown">{dcRuleText}</div>
                                {Array.isArray(fate.modifierBreakdown) && fate.modifierBreakdown.length > 0 && (
                                  <div className="jy-fate-breakdown">
                                    修正：{fate.modifierBreakdown.map((b) => `${b.label} ${b.value >= 0 ? `+${b.value}` : b.value}`).join(' · ')}
                                  </div>
                                )}
                                {fate.summary && (
                                  <div className="jy-fate-summary-text">{fate.summary}</div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {roleClass === 'director' && msg.oracleEvent && (
                        <div className="jy-oracle-note" data-kind="oracle">
                          <span className="jy-oracle-tag">江湖变数</span>
                          <span className="jy-oracle-text">
                            {msg.oracleEvent.title}
                            {msg.oracleEvent.prompt ? `：${msg.oracleEvent.prompt}` : ''}
                          </span>
                        </div>
                      )}
                      {roleClass === 'director' && Array.isArray(msg.triggeredClocks) && msg.triggeredClocks.length > 0 && (
                        <div className="jy-oracle-note" data-kind="clock">
                          <span className="jy-oracle-tag">暗流爆发</span>
                          <span className="jy-oracle-text">
                            {msg.triggeredClocks.map((c) => `${c.title || '暗流'}${c.consequence ? `：${c.consequence}` : ''}`).join('；')}
                          </span>
                        </div>
                      )}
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
                        <div className="bubble-text">{renderNarrativeContent(msg.content)}</div>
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

          <ActionChoicesPanel
            choices={activeChoices}
            disabled={isSubmitting}
            onSelectChoice={(choiceText) => executeAction(choiceText)}
            onEditChoice={(choiceText) => {
              setActionInput(choiceText);
              requestAnimationFrame(() => actionInputRef.current?.focus());
            }}
            onFocusCustom={() => {
              requestAnimationFrame(() => actionInputRef.current?.focus());
            }}
          />

          {/* Bottom Action Bar */}
          <div className="action-bar-container">
            {(() => {
              const activeBuffs = Array.isArray(gameState?.activeBuffs) ? gameState.activeBuffs : [];
              const pendingRefinementNeili = Number(gameState?.pendingRefinement?.neili || 0);
              if (activeBuffs.length === 0 && pendingRefinementNeili <= 0) return null;
              return (
                <div className="jy-active-buffs-bar" role="status" aria-label="当前临阵增益与待炼化药力">
                  {activeBuffs.length > 0 && (
                    <>
                      <span className="jy-active-buffs-label">临阵增益</span>
                      {activeBuffs.map((buff, idx) => {
                        const mod = Number(buff.rollMod || 0);
                        const modText = mod >= 0 ? `+${mod}` : `${mod}`;
                        return (
                          <span
                            key={buff.id || idx}
                            className="jy-active-buff-pill"
                            title={`下次检定自动生效 · 来源：${buff.sourceItemName || buff.label || '行囊物品'}`}
                          >
                            {`${buff.label || buff.sourceItemName || '增益'} ${modText}`}
                          </span>
                        );
                      })}
                    </>
                  )}
                  {pendingRefinementNeili > 0 && (
                    <span
                      className="jy-refinement-pill"
                      title="服丹药力已入经脉，打坐吐纳或闭关炼化后将精确转入修为（受大境界瓶颈保护）"
                    >
                      {`待炼化药力 修为+${Math.round(pendingRefinementNeili)}（打坐炼化）`}
                    </span>
                  )}
                </div>
              );
            })()}
            <form onSubmit={handleActionSubmit} className="action-bar-form">
              <div className="jy-stance-switch" role="group" aria-label="行事分寸">
                {STANCE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`jy-stance-btn${actionStance === opt.value ? ' active' : ''}`}
                    data-stance={opt.value}
                    onClick={() => setActionStance(opt.value)}
                    disabled={isSubmitting}
                    title={opt.hint}
                    aria-pressed={actionStance === opt.value}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <input
                ref={actionInputRef}
                type="text"
                className="action-input"
                placeholder="提笔写下你的行事抉择（例如：『环顾四周，推开客栈木门』）..."
                value={actionInput}
                onChange={(e) => setActionInput(e.target.value)}
                disabled={isSubmitting}
              />
              <button
                type="submit"
                className="hud-button hud-button-primary"
                disabled={isSubmitting || !actionInput.trim()}
              >
                {isSubmitting ? '推演中...' : '落笔行事'}
              </button>
            </form>
          </div>
        </main>

        {isThreeColumnDesktop && (
          <aside className="sidebar-wrapper sidebar-right" aria-label="江湖局势">
            <WorldSituationPanel
              npcs={gameState?.npcs || {}}
              activeNpcs={gameState?.activeNpcs}
              chaosLevel={gameState?.chaosLevel ?? 20}
              worldClocks={gameState?.worldClocks || []}
              storyKey={storyKey}
              drawingStatus={drawingStatus}
              onUseItem={handleUseItem}
              onPromoteCodex={handlePromoteCodex}
              promotedCodexIds={promotedCodexIds}
            />
          </aside>
        )}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav">
        <button
          type="button"
          className={`bottom-nav-item ${!isMobileSidebarOpen ? 'active' : ''}`}
          onClick={() => {
            setIsMobileSidebarOpen(false);
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">💬</span>
          <span className="bottom-nav-label">剧情对话</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${isMobileSidebarOpen ? 'active' : ''}`}
          onClick={() => {
            setIsMobileSidebarOpen(prev => !prev);
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">📊</span>
          <span className="bottom-nav-label">角色状态</span>
        </button>
        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => {
            handleSaveCurrentGame();
            triggerHaptic(25);
          }}
        >
          <span className="bottom-nav-icon">💾</span>
          <span className="bottom-nav-label">保存进度</span>
        </button>
        <button
          type="button"
          className="bottom-nav-item"
          onClick={() => {
            setIsSettingsOpen(true);
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">⚙️</span>
          <span className="bottom-nav-label">系统设置</span>
        </button>
      </nav>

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
                  {availableStories.map((story) => {
                    const storySave = getAllLocalSaves().find(s => s.storyId === story.id);
                    const hasSave = Boolean(storySave);
                    const isSelected = selectedStoryId === story.id;
                    return (
                      <div
                        key={story.id}
                        className={`story-select-card ${isSelected ? 'active' : ''}`}
                        onClick={() => setSelectedStoryId(story.id)}
                      >
                        <div className="story-select-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span>📖 {story.title}</span>
                          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                            {hasSave && (
                              <span className="save-indicator-badge">
                                {storySave?.isCloud ? '🌐 云存档' : '💾 有存档'}
                              </span>
                            )}
                            {isSelected && (
                              <span style={{ fontSize: '0.72rem', color: 'var(--hud-blue)', fontWeight: 600 }}>✓ 选中</span>
                            )}
                          </div>
                        </div>
                        <div className="story-select-desc">
                          {story.description}
                        </div>
                        <div className="story-card-quick-actions" style={{ display: 'flex', gap: '0.35rem', marginTop: '0.45rem', flexWrap: 'wrap' }}>
                          {hasSave ? (
                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-success"
                              style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                loadGameProgress(story.id, storySave);
                              }}
                            >
                              ⏳ 读档继续
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="hud-button hud-button-sm hud-button-primary"
                              style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                initGame(story.id);
                              }}
                            >
                              🚀 开始游戏
                            </button>
                          )}
                          <button
                            type="button"
                            className="hud-button hud-button-sm"
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              initGame(story.id);
                            }}
                          >
                            🔄 新开局
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <div
                    className="story-select-card"
                    onClick={() => {
                      setIsStoryModalOpen(false);
                      setCreatorStoryId('__new__');
                      setCurrentView('creator');
                    }}
                    style={{ borderColor: 'var(--jy-gold)', borderStyle: 'dashed' }}
                  >
                    <div className="story-select-title" style={{ color: 'var(--jy-gold)' }}>
                      ✨ 可视化创建新剧本 (工坊)
                    </div>
                    <div className="story-select-desc">
                      可视化配置世界观、NPC与软触发器。
                    </div>
                  </div>
                  <div
                    className={`story-select-card ${selectedStoryId === '__import__' ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedStoryId('__import__');
                      setImportError('');
                      setImportSuccess(false);
                    }}
                    style={{ borderColor: 'var(--jy-indigo)', borderStyle: 'dashed' }}
                  >
                    <div className="story-select-title" style={{ color: 'var(--jy-indigo)' }}>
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
                          className="hud-button hud-button-sm hud-button-blue"
                          style={{ fontSize: '0.75rem' }}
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
                      
                      {/* Save Game Snapshot preview banner if available */}
                      {(() => {
                        const storySave = getAllLocalSaves().find(s => s.storyId === selectedStory.id);
                        if (!storySave) return null;
                        const saveTime = storySave.savedAtFormatted || (storySave.savedAt ? new Date(storySave.savedAt).toLocaleString() : '云端存档');
                        const turns = storySave.turnCount !== undefined ? storySave.turnCount : 0;
                        const loc = storySave.currentLocation || '未知地点';
                        const curTime = storySave.currentTime || '';
                        return (
                          <div className="story-save-preview-card">
                            <div className="story-save-preview-header">
                              <div className="story-save-preview-title">
                                {storySave.isCloud ? '🌐 发现局域网云端历史存档' : '💾 发现本地历史存档'}
                              </div>
                              <span className="story-save-preview-time">🕒 {saveTime}</span>
                            </div>
                            <div className="story-save-preview-meta">
                              <span>📍 地点: <strong>{loc}</strong></span>
                              {curTime && <span>⏱️ 时间: <strong>{curTime}</strong></span>}
                              <span>⚔️ 进度: <strong>{turns} 轮行动</strong></span>
                            </div>
                            <div className="story-save-preview-actions">
                              <button
                                type="button"
                                className="hud-button hud-button-sm hud-button-primary"
                                onClick={() => loadGameProgress(selectedStory.id, storySave)}
                              >
                                ⏳ 立即读取此存档继续游戏
                              </button>
                              <button
                                type="button"
                                className="hud-button hud-button-sm hud-button-danger"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteGameSave(selectedStory.id, selectedStory.title);
                                }}
                              >
                                🗑️ 删除存档
                              </button>
                            </div>
                          </div>
                        );
                      })()}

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
                        className="hud-button hud-button-blue"
                        onClick={() => {
                          setIsStoryModalOpen(false);
                          setCreatorStoryId(selectedStoryId);
                          setCurrentView('creator');
                        }}
                      >
                        🖋️ 在工坊中编辑
                      </button>
                    )}
                    {selectedStoryId && Boolean(getAllLocalSaves().find(s => s.storyId === selectedStoryId)) && (
                      <button
                        type="button"
                        className="hud-button hud-button-success"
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

      {/* Dedicated Load Game Progress Modal */}
      {isLoadModalOpen && (
        <div className="modal-overlay" onClick={() => setIsLoadModalOpen(false)}>
          <div className="modal-content load-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, color: 'var(--hud-cyan)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ⏳ 游戏存档管理器 (Load Game)
              </h3>
              <button
                type="button"
                className="modal-close"
                onClick={() => setIsLoadModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <div className="modal-body load-modal-body">
              {(() => {
                const allSaves = getAllLocalSaves();
                if (allSaves.length === 0) {
                  return (
                    <div className="empty-saves-container">
                      <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📭</div>
                      <div style={{ color: 'var(--text-main)', fontSize: '1rem', fontWeight: '600', marginBottom: '0.5rem' }}>
                        暂无任何游戏存档
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', lineHeight: '1.5', maxWidth: '360px', margin: '0 auto' }}>
                        在游玩过程中，点击顶部导航栏的「💾 存档」按钮即可将当前跑团进度保存到本地。
                      </div>
                    </div>
                  );
                }

                return (
                  <div className="saves-list-container">
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.82rem', margin: '0 0 0.75rem 0' }}>
                      已发现 {allSaves.length} 个本地游戏存档，点击「🚀 读取」即可直接恢复冒险：
                    </p>
                    {allSaves.map((save) => {
                      const isCurrentActive = gameState?.storyId === save.storyId;
                      return (
                        <div key={save.key} className={`save-item-card ${isCurrentActive ? 'save-item-current' : ''}`}>
                          <div className="save-item-header">
                            <div className="save-item-title-group">
                              <span className="save-item-title">📖 {save.storyTitle}</span>
                              {save.isCloud && (
                                <span className="save-cloud-badge" style={{ background: 'var(--jy-indigo-soft)', color: 'var(--jy-indigo)', padding: '2px 6px', borderRadius: '2px', fontSize: '0.72rem', border: '1px solid var(--jy-indigo)' }}>
                                  🌐 局域网云同步
                                </span>
                              )}
                              {isCurrentActive && <span className="save-current-badge">当前运行中</span>}
                            </div>
                            <span className="save-item-timestamp">🕒 {save.savedAtFormatted}</span>
                          </div>
                          
                          <div className="save-item-details">
                            <div className="save-detail-col">
                              <span className="save-detail-label">📍 地点:</span>
                              <span className="save-detail-value">{save.currentLocation}</span>
                            </div>
                            {save.currentTime && (
                              <div className="save-detail-col">
                                <span className="save-detail-label">⏱️ 时间:</span>
                                <span className="save-detail-value">{save.currentTime}</span>
                              </div>
                            )}
                            <div className="save-detail-col">
                              <span className="save-detail-label">⚔️ 进度:</span>
                              <span className="save-detail-value">{save.turnCount} 轮行动 ({save.totalMessages} 条对话)</span>
                            </div>
                          </div>

                          {save.playerAttributes && Object.keys(save.playerAttributes).length > 0 && (
                            <div className="save-item-attributes">
                              <span className="save-attr-label">状态快照:</span>
                              <div className="save-attr-tags">
                                {Object.entries(save.playerAttributes).map(([k, v]) => (
                                  <span key={k} className="save-attr-tag">
                                    {k}: {typeof v === 'object' ? v.current ?? JSON.stringify(v) : v}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="save-item-actions">
                            <button
                              type="button"
                              className="hud-button hud-button-primary save-btn-load"
                              onClick={() => loadGameProgress(save.storyId)}
                            >
                              🚀 读取此存档 (Load)
                            </button>
                            <button
                              type="button"
                              className="hud-button save-btn-delete"
                              onClick={() => deleteGameSave(save.storyId, save.storyTitle)}
                            >
                              🗑️ 删除
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="hud-button"
                onClick={() => setIsLoadModalOpen(false)}
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        onPreviewTts={handlePreviewTts}
        ttsPreviewActive={ttsPreviewActive}
        ttsPreviewError={ttsPreviewError}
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
