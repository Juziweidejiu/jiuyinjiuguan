import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import SettingsModal from './components/SettingsModal';
import StatusPanel from './components/StatusPanel';
import WorldSituationPanel from './components/WorldSituationPanel';
import StoryCreator from './components/StoryCreator';
import ActionChoicesPanel from './components/ActionChoicesPanel';
import StorySwitcherModal from './components/StorySwitcherModal';
import LoadGameModal from './components/LoadGameModal';
import DeskTopBar from './components/DeskTopBar';
import WorldMapModal from './components/WorldMapModal';
import MarketModal from './components/MarketModal';
import NpcGiftModal from './components/NpcGiftModal';
import MiniMapCard from './components/MiniMapCard';
import { getStoryWorldMap, resolveLocationNode } from './utils/worldMap';
import { getStoredLLMConfig, saveLLMConfig, fetchAndSyncConfig, getStoredUiTheme, applyUiTheme } from './utils/storage';
import { ttsPlayer } from './utils/ttsPlayer';
import { reconcileGameStateWithStory, sanitizeTrackerState, isDossierEnabledStory } from './utils/gameState';
import {
  switchActiveNeigong,
  equipDossierGear,
  unequipDossierSlot,
  discardDossierItem,
  XIANXIA_CRAFT_KEYS,
  getCraftTierInfo
} from './utils/dossierEngine';
import { DC_TIER_CONFIG } from './utils/chaosEngine';
import {
  getAvailableStories as getStandaloneStories,
  getStoryDetail as getStandaloneStoryDetail,
  initGameState as initStandaloneGame,
  executeAction as executeStandaloneAction,
  fetchWorldStateTracker as fetchStandaloneWorldStateTracker
} from './services/standaloneEngine';
import {
  fetchServerSavesApi,
  syncSaveToServerApi,
  deleteServerSaveApi,
  previewNeigongRespecClient,
  respecNeigongClient,
  useDossierItemClient as applyDossierItemClient,
  absorbSpiritStoneClient,
  fetchCodexOverlayClient,
  promoteCodexClient,
  deployAbodeFormationClient,
  plantAbodeHerbClient,
  harvestAbodeHerbClient,
  buyMarketListingClient,
  sellMarketAssetClient,
  bidAuctionLotClient,
  passAuctionLotClient,
  consignAuctionLotClient,
  giftAssetToNpcClient
} from './services/gameClient';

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

const computeCraftDeltas = (prevCrafts, nextCrafts) => {
  if (!prevCrafts || !nextCrafts || typeof prevCrafts !== 'object' || typeof nextCrafts !== 'object') {
    return {};
  }
  const deltas = {};
  for (const key of XIANXIA_CRAFT_KEYS) {
    const before = Math.round(Number(prevCrafts[key] ?? 0) || 0);
    const after = Math.round(Number(nextCrafts[key] ?? 0) || 0);
    const delta = after - before;
    if (Number.isFinite(delta) && delta !== 0) {
      const prevTier = getCraftTierInfo(before);
      const nextTier = getCraftTierInfo(after);
      deltas[key] = {
        delta,
        before,
        after,
        prevTier,
        nextTier,
        promoted: prevTier.label !== nextTier.label && delta > 0
      };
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
  const [mobileSheetMode, setMobileSheetMode] = useState('dossier'); // 'dossier' | 'world'
  const [isMobileMoreOpen, setIsMobileMoreOpen] = useState(false);
  const [leftDeskTab, setLeftDeskTab] = useState('stats');
  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [isWorldMapOpen, setIsWorldMapOpen] = useState(false);
  const [isMarketOpen, setIsMarketOpen] = useState(false);
  const [marketBusy, setMarketBusy] = useState(false);
  const [giftTargetNpcId, setGiftTargetNpcId] = useState(null);
  const [giftBusy, setGiftBusy] = useState(false);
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
        setIsMobileMoreOpen(false);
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
  const [lastCraftDeltas, setLastCraftDeltas] = useState({});
  const [abodeBusy, setAbodeBusy] = useState(false);
  const [abodeFeedback, setAbodeFeedback] = useState('');
  const [isAbsorbingSpiritStone, setIsAbsorbingSpiritStone] = useState(false);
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
    const saves = await fetchServerSavesApi();
    if (saves) {
      setServerSaves(saves);
      return saves;
    }
    return [];
  }, []);

  const syncSaveToServer = useCallback(async (payload) => {
    if (await syncSaveToServerApi(payload)) {
      fetchServerSaves();
    }
  }, [fetchServerSaves]);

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
  }, [availableStories, activeStoryTitle, syncSaveToServer]);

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
      setLastCraftDeltas({});
      setAbodeFeedback('');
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
      if (await deleteServerSaveApi(storyId)) {
        await fetchServerSaves();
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
    setLastCraftDeltas({});
    setAbodeFeedback('');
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
      setLastCraftDeltas(computeCraftDeltas(targetBaseState?.playerDossier?.crafts, updatedGameState?.playerDossier?.crafts));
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

                const nextLocation = sanitized.currentLocation || prev.currentLocation;
                const trackerWorldMap = getStoryWorldMap(prev);
                const nextMapState = (trackerWorldMap && nextLocation)
                  ? resolveLocationNode(nextLocation, trackerWorldMap, prev.mapState).nextMapState
                  : prev.mapState;

                const nextState = {
                  ...prev,
                  turnCount: prev.turnCount ?? 0,
                  chaosLevel: prev.chaosLevel ?? 20,
                  chaosCooldown: prev.chaosCooldown ?? 0,
                  pendingHooks: Array.isArray(prev.pendingHooks) ? prev.pendingHooks : [],
                  worldClocks: Array.isArray(prev.worldClocks) ? prev.worldClocks : [],
                  currentTime: sanitized.currentTime || prev.currentTime,
                  currentLocation: nextLocation,
                  ...(trackerWorldMap ? { mapState: nextMapState } : {}),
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
  const activeWorldMap = useMemo(
    () => getStoryWorldMap(activeStoryDetail || gameState?.storyId),
    [activeStoryDetail, gameState?.storyId]
  );
  const isXianxiaStory = Boolean(
    activeStoryDetail?.genre === 'xianxia'
    || activeStoryDetail?.id === 'fanren_xiuxian'
    || gameState?.storyId === 'fanren_xiuxian'
    || gameState?.genre === 'xianxia'
  );
  const showMarketEntry = Boolean(gameState && isXianxiaStory);
  const hasOpenAuction = Boolean(showMarketEntry && gameState?.marketState?.auction?.phase === 'open');
  const hasAbodeTab = Boolean(isXianxiaStory && dossierEnabled && gameState?.abode);
  const giftTargetNpc = useMemo(() => {
    if (!giftTargetNpcId || !gameState?.npcs || typeof gameState.npcs !== 'object') return null;
    const raw = gameState.npcs[giftTargetNpcId];
    if (!raw || typeof raw !== 'object') return null;
    return { ...raw, id: giftTargetNpcId };
  }, [giftTargetNpcId, gameState?.npcs]);

  useEffect(() => {
    if (!showMarketEntry && giftTargetNpcId) {
      setGiftTargetNpcId(null);
    }
  }, [showMarketEntry, giftTargetNpcId]);

  useEffect(() => {
    if (!dossierEnabled && leftDeskTab !== 'stats') {
      setLeftDeskTab('stats');
    } else if (!hasAbodeTab && leftDeskTab === 'abode') {
      setLeftDeskTab('stats');
    }
  }, [dossierEnabled, hasAbodeTab, leftDeskTab]);

  const handleRailTabClick = useCallback((tabId) => {
    if (leftDeskTab === tabId) {
      setLeftPanelOpen((prev) => !prev);
    } else {
      setLeftDeskTab(tabId);
      setLeftPanelOpen(true);
    }
  }, [leftDeskTab]);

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

  const handleUnequipSlot = useCallback((slotOrGearId) => {
    if (isSubmitting || !gameState) return;
    const nextState = unequipDossierSlot(gameState, slotOrGearId, activeStoryDetail);
    setGameState(nextState);
    persistGameState(nextState.storyId, nextState);
  }, [isSubmitting, gameState, activeStoryDetail, persistGameState]);

  const handleInvokeGear = useCallback((gear) => {
    const gearName = typeof gear?.name === 'string' ? gear.name.trim() : '';
    if (!gearName) return;
    setActionInput((prev) => {
      const current = typeof prev === 'string' ? prev : '';
      if (!current.trim()) return `祭出【${gearName}】`;
      if (current.includes(gearName)) return current;
      const separator = /[，。！？、；：,.!?;:\s]$/.test(current) ? '同时' : '，同时';
      return `${current}${separator}祭出【${gearName}】`;
    });
    setIsMobileSidebarOpen(false);
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => actionInputRef.current?.focus());
    } else {
      actionInputRef.current?.focus();
    }
  }, []);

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
    const storyId = gameState?.storyId || selectedStoryId || '';
    const { preview, fallbackToStandalone } = await previewNeigongRespecClient({
      gameState,
      targetNeigongId: neigongId,
      standaloneMode,
      saveContext: { storyId, storyTitle: activeStoryTitle || storyId, gameState, storyDetail: activeStoryDetail }
    });
    if (fallbackToStandalone) setStandaloneMode(true);
    return preview;
  }, [gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle]);

  const handleRespecNeigong = useCallback(async (neigongId) => {
    if (isSubmitting || !gameState || !neigongId) {
      return { ok: false, reason: '当前无法执行转修' };
    }
    const storyId = gameState.storyId || selectedStoryId || '';
    const result = await respecNeigongClient({
      gameState,
      targetNeigongId: neigongId,
      standaloneMode,
      saveContext: { storyId, storyTitle: activeStoryTitle || storyId, gameState, storyDetail: activeStoryDetail }
    });
    if (result.fallbackToStandalone) setStandaloneMode(true);
    if (!result.ok) {
      showStatusBanner('error', result.reason || '转修失败');
      return { ok: false, reason: result.reason || '转修失败' };
    }
    setGameState(result.gameState);
    setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
    setLastCraftDeltas(computeCraftDeltas(gameState?.playerDossier?.crafts, result.gameState?.playerDossier?.crafts));
    persistGameState(result.gameState.storyId || storyId, result.gameState);
    const targetName = result.preview?.target?.name || '新功法';
    const label = result.preview?.label || '散功转修';
    showStatusBanner('success', `【${label}】已改修《${targetName}》，法力 ${result.preview?.curNeili ?? ''}→${result.preview?.nextNeili ?? ''}`);
    return { ok: true, gameState: result.gameState, preview: result.preview };
  }, [isSubmitting, gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle, persistGameState, showStatusBanner]);

  const activeStoryKey = gameState?.storyId || '';
  useEffect(() => {
    if (!activeStoryKey) {
      setPromotedCodexIds([]);
      return undefined;
    }
    let cancelled = false;
    const loadPromotedCodex = async () => {
      const { overlay } = await fetchCodexOverlayClient(activeStoryKey, standaloneMode);
      if (!cancelled) {
        setPromotedCodexIds(extractCodexOverlayIds(overlay));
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
    const result = await applyDossierItemClient({
      gameState,
      itemId,
      standaloneMode,
      saveContext: { storyId, storyTitle: activeStoryTitle || storyId, gameState }
    });
    if (result.fallbackToStandalone) setStandaloneMode(true);
    if (!result.ok) {
      showStatusBanner('error', result.reason || '物品使用失败');
      return;
    }
    setGameState(result.gameState);
    setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
    setLastCraftDeltas(computeCraftDeltas(gameState?.playerDossier?.crafts, result.gameState?.playerDossier?.crafts));
    persistGameState(result.gameState.storyId || storyId, result.gameState);
    showStatusBanner('success', result.itemEvent || '已使用行囊物品');
  }, [isSubmitting, gameState, selectedStoryId, standaloneMode, activeStoryTitle, persistGameState, showStatusBanner]);

  const handleAbsorbSpiritStone = useCallback(async (count = 1) => {
    if (isAbsorbingSpiritStone || isSubmitting || !gameState) return;
    const storyId = gameState.storyId || selectedStoryId || '';
    setIsAbsorbingSpiritStone(true);
    try {
      const result = await absorbSpiritStoneClient({
        saveId: storyId,
        count,
        gameState,
        story: activeStoryDetail,
        isOffline: standaloneMode,
        standaloneMode,
        saveContext: { storyId, storyTitle: activeStoryTitle || storyId, storyDetail: activeStoryDetail, gameState }
      });
      if (result.fallbackToStandalone) setStandaloneMode(true);
      if (!result.ok || !result.gameState) {
        showStatusBanner('error', result.error || '汲取灵石失败');
        return;
      }
      setGameState(result.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
      persistGameState(result.gameState.storyId || storyId, result.gameState);
      showStatusBanner('success', result.itemEvent || '汲取灵石恢复了灵力');
    } finally {
      setIsAbsorbingSpiritStone(false);
    }
  }, [isAbsorbingSpiritStone, isSubmitting, gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle, persistGameState, showStatusBanner]);

  const executeAbodeAction = useCallback(async ({ runClient, defaultSuccess, defaultError }) => {
    if (abodeBusy || isSubmitting || !gameState) return;
    const storyId = gameState.storyId || selectedStoryId || '';
    if (!storyId) return;
    setAbodeBusy(true);
    try {
      const saveContext = {
        storyId,
        storyTitle: activeStoryTitle || storyId,
        storyDetail: activeStoryDetail,
        gameState
      };
      const result = await runClient({ gameState, standaloneMode, saveContext });
      if (result.fallbackToStandalone) setStandaloneMode(true);
      if (!result.ok || !result.gameState) {
        setAbodeFeedback(result.error || defaultError);
        return;
      }
      setGameState(result.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
      setLastCraftDeltas(computeCraftDeltas(gameState?.playerDossier?.crafts, result.gameState?.playerDossier?.crafts));
      persistGameState(result.gameState.storyId || storyId, result.gameState);
      setAbodeFeedback(result.message || defaultSuccess);
    } finally {
      setAbodeBusy(false);
    }
  }, [abodeBusy, isSubmitting, gameState, selectedStoryId, activeStoryDetail, standaloneMode, activeStoryTitle, persistGameState]);

  const handleDeployAbodeFormation = useCallback((payload = {}) => {
    return executeAbodeAction({
      runClient: (ctx) => deployAbodeFormationClient({ ...ctx, payload }),
      defaultSuccess: '护院阵法已布设妥当。',
      defaultError: '布设阵法失败'
    });
  }, [executeAbodeAction]);

  const handlePlantAbodeHerb = useCallback((slotIndex, seedId) => {
    return executeAbodeAction({
      runClient: (ctx) => plantAbodeHerbClient({ ...ctx, slotIndex, seedId }),
      defaultSuccess: '灵草种子已播入药圃。',
      defaultError: '灵田播种失败'
    });
  }, [executeAbodeAction]);

  const handleHarvestAbodeHerb = useCallback((slotIndex) => {
    return executeAbodeAction({
      runClient: (ctx) => harvestAbodeHerbClient({ ...ctx, slotIndex }),
      defaultSuccess: '成熟灵草已采收入储物袋。',
      defaultError: '灵田采收失败'
    });
  }, [executeAbodeAction]);

  const executeMarketAction = useCallback(async (runClient, defaultError) => {
    if (marketBusy || isSubmitting || !gameState) {
      return { ok: false, eventSummary: '', error: '当前正在交互或尚未载入档案' };
    }
    const storyId = gameState.storyId || selectedStoryId || '';
    if (!storyId) {
      return { ok: false, eventSummary: '', error: '未定位到当前剧本档案' };
    }
    setMarketBusy(true);
    try {
      const saveContext = {
        storyId,
        storyTitle: activeStoryTitle || storyId,
        storyDetail: activeStoryDetail,
        gameState
      };
      const result = await runClient({ storyId, gameState, standaloneMode, saveContext });
      if (result.fallbackToStandalone) setStandaloneMode(true);
      if (!result.ok || !result.gameState) {
        return {
          ok: false,
          eventSummary: '',
          error: result.error || defaultError
        };
      }
      setGameState(result.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
      setLastCraftDeltas(computeCraftDeltas(gameState?.playerDossier?.crafts, result.gameState?.playerDossier?.crafts));
      persistGameState(result.gameState.storyId || storyId, result.gameState);
      return {
        ok: true,
        eventSummary: result.eventSummary || '',
        error: ''
      };
    } finally {
      setMarketBusy(false);
    }
  }, [marketBusy, isSubmitting, gameState, selectedStoryId, activeStoryTitle, activeStoryDetail, standaloneMode, persistGameState]);

  const handleBuyMarketListing = useCallback(
    ({ shopId, listingId, qty = 1 } = {}) => executeMarketAction(
      (ctx) => buyMarketListingClient({ ...ctx, shopId, listingId, qty }),
      '购买坊市商品失败'
    ),
    [executeMarketAction]
  );

  const handleSellMarketAsset = useCallback(
    ({ shopId, assetType, assetId, qty = 1 } = {}) => executeMarketAction(
      (ctx) => sellMarketAssetClient({ ...ctx, shopId, assetType, assetId, qty }),
      '出售储物袋物品失败'
    ),
    [executeMarketAction]
  );

  const handleBidAuctionLot = useCallback(
    ({ lotId, bidAmount } = {}) => executeMarketAction(
      (ctx) => bidAuctionLotClient({ ...ctx, lotId, bidAmount }),
      '拍卖竞价失败'
    ),
    [executeMarketAction]
  );

  const handlePassAuctionLot = useCallback(
    ({ lotId } = {}) => executeMarketAction(
      (ctx) => passAuctionLotClient({ ...ctx, lotId }),
      '放弃拍品失败'
    ),
    [executeMarketAction]
  );

  const handleConsignAuctionLot = useCallback(
    ({ assetType, assetId } = {}) => executeMarketAction(
      (ctx) => consignAuctionLotClient({ ...ctx, assetType, assetId }),
      '寄拍登记失败'
    ),
    [executeMarketAction]
  );

  const handleGiftAssetToNpc = useCallback(async ({ npcId, assetType, assetId, qty = 1, silver = 0 } = {}) => {
    if (giftBusy || isSubmitting || !gameState) {
      return { ok: false, eventSummary: '', relationDelta: 0, equippedUpgrade: null, error: '当前正在交互或尚未载入档案' };
    }
    const storyId = gameState.storyId || selectedStoryId || '';
    if (!storyId) {
      return { ok: false, eventSummary: '', relationDelta: 0, equippedUpgrade: null, error: '未定位到当前剧本档案' };
    }
    setGiftBusy(true);
    try {
      const saveContext = {
        storyId,
        storyTitle: activeStoryTitle || storyId,
        storyDetail: activeStoryDetail,
        gameState
      };
      const result = await giftAssetToNpcClient({
        storyId,
        gameState,
        npcId,
        assetType,
        assetId,
        qty,
        silver,
        standaloneMode,
        saveContext
      });
      if (result.fallbackToStandalone) setStandaloneMode(true);
      if (!result.ok || !result.gameState) {
        return {
          ok: false,
          eventSummary: '',
          relationDelta: 0,
          equippedUpgrade: null,
          error: result.error || '赠礼失败'
        };
      }
      setGameState(result.gameState);
      setLastAttrDeltas(computeAttrDeltas(gameState?.playerAttributes, result.gameState?.playerAttributes));
      persistGameState(result.gameState.storyId || storyId, result.gameState);
      return {
        ok: true,
        eventSummary: result.eventSummary || '',
        relationDelta: result.relationDelta ?? 0,
        equippedUpgrade: result.equippedUpgrade || null,
        error: ''
      };
    } finally {
      setGiftBusy(false);
    }
  }, [giftBusy, isSubmitting, gameState, selectedStoryId, activeStoryTitle, activeStoryDetail, standaloneMode, persistGameState]);

  const handlePromoteCodex = useCallback(async (bucket, entry) => {
    if (!gameState?.storyId || !bucket || !entry) return;
    const result = await promoteCodexClient({
      storyId: gameState.storyId,
      bucket,
      entry,
      standaloneMode
    });
    if (result.fallbackToStandalone) setStandaloneMode(true);
    if (!result.ok) {
      showStatusBanner('error', result.error || '收录失败');
      return;
    }
    setPromotedCodexIds((prev) => {
      const next = new Set(prev);
      if (typeof entry?.id === 'string' && entry.id.trim()) next.add(entry.id.trim());
      if (typeof result.entry?.id === 'string' && result.entry.id.trim()) next.add(result.entry.id.trim());
      return Array.from(next);
    });
    const displayName = result.entry?.name || entry?.name || '条目';
    showStatusBanner('success', `「${displayName}」已收录入志，新开档可复用`);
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
      <DeskTopBar
        storyTitle={activeStoryTitle}
        currentLocation={gameState?.currentLocation || ''}
        currentTime={gameState?.currentTime || ''}
        hasWorldMap={Boolean(activeWorldMap)}
        onOpenWorldMap={() => {
          setIsWorldMapOpen(true);
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        showMarketButton={showMarketEntry}
        hasOpenAuction={hasOpenAuction}
        onOpenMarket={() => {
          setIsMarketOpen(true);
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        ttsEnabled={ttsEnabled}
        onToggleTts={handleToggleTts}
        hasGameState={Boolean(gameState)}
        onSaveGame={saveGameProgress}
        uiTheme={uiTheme}
        onChangeUiTheme={setUiTheme}
        chatFontSize={chatFontSize}
        onChangeFontSize={(nextSize) => {
          setChatFontSize(nextSize);
          saveLLMConfig({ ...getStoredLLMConfig(), chatFontSize: nextSize });
        }}
        chatFontFamily={chatFontFamily}
        onChangeFontFamily={(nextFamily) => {
          setChatFontFamily(nextFamily);
          saveLLMConfig({ ...getStoredLLMConfig(), chatFontFamily: nextFamily });
        }}
        onOpenCreator={() => {
          setCreatorStoryId(gameState?.storyId || '__new__');
          setCurrentView('creator');
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        onOpenLoadModal={() => {
          setIsLoadModalOpen(true);
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        onOpenStoryModal={() => {
          fetchStories();
          setSelectedStoryId(gameState?.storyId || null);
          setIsStoryModalOpen(true);
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        onOpenSettings={() => {
          setIsSettingsOpen(true);
          setIsMobileSidebarOpen(false);
          setIsMobileMoreOpen(false);
        }}
        onToggleMobileSidebar={() => {
          setMobileSheetMode('dossier');
          setIsMobileMoreOpen(false);
          setIsMobileSidebarOpen((prev) => !prev);
        }}
      />

      {/* Main Container */}
      <div className="main-container jy-desk-workspace">
        {/* Desktop 52px Vertical Left Rail */}
        {isThreeColumnDesktop && (
          <nav className="jy-left-rail" aria-label="书案卷签导航">
            <button
              type="button"
              className={`jy-rail-tab ${leftPanelOpen && leftDeskTab === 'stats' ? 'is-active' : ''}`}
              aria-pressed={leftPanelOpen && leftDeskTab === 'stats'}
              title={leftPanelOpen && leftDeskTab === 'stats' ? '收起行迹面板' : '展开行迹面板'}
              onClick={() => handleRailTabClick('stats')}
            >
              <span className="jy-rail-icon" aria-hidden="true">🪪</span>
              <span className="jy-rail-label">行迹</span>
            </button>
            {dossierEnabled && (
              <button
                type="button"
                className={`jy-rail-tab ${leftPanelOpen && leftDeskTab === 'martial' ? 'is-active' : ''}`}
                aria-pressed={leftPanelOpen && leftDeskTab === 'martial'}
                title={leftPanelOpen && leftDeskTab === 'martial' ? '收起功法面板' : '展开功法面板'}
                onClick={() => handleRailTabClick('martial')}
              >
                <span className="jy-rail-icon" aria-hidden="true">⚔️</span>
                <span className="jy-rail-label">功法</span>
              </button>
            )}
            {dossierEnabled && (
              <button
                type="button"
                className={`jy-rail-tab ${leftPanelOpen && leftDeskTab === 'gear' ? 'is-active' : ''}`}
                aria-pressed={leftPanelOpen && leftDeskTab === 'gear'}
                title={leftPanelOpen && leftDeskTab === 'gear' ? '收起行囊面板' : '展开行囊面板'}
                onClick={() => handleRailTabClick('gear')}
              >
                <span className="jy-rail-icon" aria-hidden="true">🎒</span>
                <span className="jy-rail-label">行囊</span>
              </button>
            )}
            {hasAbodeTab && (
              <button
                type="button"
                className={`jy-rail-tab ${leftPanelOpen && leftDeskTab === 'abode' ? 'is-active' : ''}`}
                aria-pressed={leftPanelOpen && leftDeskTab === 'abode'}
                title={leftPanelOpen && leftDeskTab === 'abode' ? '收起洞府面板' : '展开洞府面板'}
                onClick={() => handleRailTabClick('abode')}
              >
                <span className="jy-rail-icon" aria-hidden="true">🏔️</span>
                <span className="jy-rail-label">洞府</span>
              </button>
            )}
            {activeWorldMap && (
              <button
                type="button"
                className={`jy-rail-tab jy-rail-tab-map ${isWorldMapOpen ? 'is-active' : ''}`}
                title="展开《五方山河图》舆图"
                onClick={() => setIsWorldMapOpen(true)}
              >
                <span className="jy-rail-icon" aria-hidden="true">🗺️</span>
                <span className="jy-rail-label">舆图</span>
              </button>
            )}
            {showMarketEntry && (
              <button
                type="button"
                className={`jy-rail-tab jy-rail-tab-map jy-rail-tab-market ${isMarketOpen ? 'is-active' : ''}`}
                style={{ marginTop: activeWorldMap ? 0 : 'auto', position: 'relative' }}
                title={hasOpenAuction ? '前往坊市（秘境拍卖会正在开拍）' : '前往修仙坊市交易与寄拍'}
                onClick={() => setIsMarketOpen(true)}
              >
                <span className="jy-rail-icon" aria-hidden="true">🏮</span>
                <span className="jy-rail-label">坊市</span>
                {hasOpenAuction && (
                  <span
                    aria-label="拍卖会开拍中"
                    style={{
                      position: 'absolute',
                      top: 4,
                      right: 4,
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: '#b91c1c',
                      boxShadow: '0 0 0 1.5px var(--jy-bg-paper, #f7f1e3)'
                    }}
                  />
                )}
              </button>
            )}
          </nav>
        )}

        {/* Mobile Sidebar Backdrop Overlay */}
        {isMobileSidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setIsMobileSidebarOpen(false)}
            title="点击关闭状态面板"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`sidebar-wrapper sidebar-left ${isMobileSidebarOpen ? 'sidebar-mobile-open' : ''} ${isThreeColumnDesktop && !leftPanelOpen ? 'is-collapsed' : ''}`}
        >
          <div className="sidebar-mobile-header">
            <span className="sidebar-mobile-title">
              {mobileSheetMode === 'world' ? '🧭 世局与舆图' : '📜 角色卷册'}
            </span>
            <button
              type="button"
              className="sidebar-mobile-close-btn"
              onClick={() => setIsMobileSidebarOpen(false)}
              title="关闭"
            >
              ✕
            </button>
          </div>
          {!isThreeColumnDesktop && mobileSheetMode === 'world' && activeWorldMap && (
            <MiniMapCard
              worldMap={activeWorldMap}
              mapState={gameState?.mapState}
              worldClocks={gameState?.worldClocks || []}
              turnCount={gameState?.turnCount ?? 0}
              currentTime={gameState?.currentTime || ''}
              abode={gameState?.abode || null}
              onOpenMap={() => {
                setIsMobileSidebarOpen(false);
                setIsWorldMapOpen(true);
              }}
            />
          )}
          <StatusPanel
            playerAttributes={gameState?.playerAttributes || {}}
            playerAttributeMax={gameState?.playerAttributeMax || {}}
            lastAttrDeltas={lastAttrDeltas}
            lastCraftDeltas={lastCraftDeltas}
            abode={gameState?.abode || null}
            onDeployAbodeFormation={handleDeployAbodeFormation}
            onPlantAbodeHerb={handlePlantAbodeHerb}
            onHarvestAbodeHerb={handleHarvestAbodeHerb}
            abodeBusy={abodeBusy}
            abodeFeedback={abodeFeedback}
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
            layoutMode={isThreeColumnDesktop ? 'character' : (mobileSheetMode === 'world' ? 'world' : 'character')}
            controlledTab={leftDeskTab}
            onTabChange={setLeftDeskTab}
            hideInternalTabs={isThreeColumnDesktop}
            hasWorldMap={Boolean(activeWorldMap)}
            onOpenWorldMap={() => {
              setIsMobileSidebarOpen(false);
              setIsWorldMapOpen(true);
            }}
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
            onInvokeGear={handleInvokeGear}
            onQuickInsert={handleQuickInsert}
            onUseItem={handleUseItem}
            onAbsorbSpiritStone={handleAbsorbSpiritStone}
            absorbingSpiritStone={isAbsorbingSpiritStone}
            onDiscardItem={handleDiscardItem}
            onPromoteCodex={handlePromoteCodex}
            promotedCodexIds={promotedCodexIds}
          />
        </aside>

        {/* Central Game Console */}
        <main className="console-wrapper">
          {isThreeColumnDesktop && !rightPanelOpen && (
            <button
              type="button"
              className="jy-right-expand-pill"
              onClick={() => setRightPanelOpen(true)}
              title="展开右侧世局与舆图栏"
            >
              ◂ 展开世局
            </button>
          )}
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
                return null;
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
          <aside
            className={`sidebar-wrapper sidebar-right ${!rightPanelOpen ? 'is-collapsed' : ''}`}
            aria-label="江湖局势"
          >
            <div className="jy-right-panel-header">
              <span className="jy-right-panel-title">
                {activeWorldMap ? '🧭 世局与舆图' : '🧭 江湖世局'}
              </span>
              <button
                type="button"
                className="jy-right-collapse-btn"
                onClick={() => setRightPanelOpen(false)}
                title="收起右侧世局栏，进入宽幅沉浸阅读"
              >
                收起 ▸
              </button>
            </div>
            {activeWorldMap && (
              <MiniMapCard
                worldMap={activeWorldMap}
                mapState={gameState?.mapState}
                worldClocks={gameState?.worldClocks || []}
                turnCount={gameState?.turnCount ?? 0}
                currentTime={gameState?.currentTime || ''}
                abode={gameState?.abode || null}
                onOpenMap={() => setIsWorldMapOpen(true)}
              />
            )}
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
              playerComprehension={Number(gameState?.playerAttributes?.comprehension ?? 0)}
              isXianxia={isXianxiaStory}
              onOpenGiftNpc={showMarketEntry ? (npc) => setGiftTargetNpcId(npc?.id || null) : undefined}
            />
          </aside>
        )}
      </div>

      {/* Mobile More Sheet */}
      {isMobileMoreOpen && (
        <>
          <div
            className="jy-mobile-more-backdrop"
            onClick={() => setIsMobileMoreOpen(false)}
          />
          <div className="jy-mobile-more-sheet" role="menu" aria-label="更多操作">
            <div className="jy-mobile-more-grid">
              {gameState && (
                <button
                  type="button"
                  className="jy-mobile-more-btn"
                  onClick={() => {
                    setIsMobileMoreOpen(false);
                    saveGameProgress();
                    triggerHaptic(20);
                  }}
                >
                  <span>💾</span>
                  <span>保存进度</span>
                </button>
              )}
              <button
                type="button"
                className="jy-mobile-more-btn"
                onClick={() => {
                  setUiTheme((prev) => (prev === 'gujuan' ? 'xuantan' : 'gujuan'));
                  triggerHaptic(12);
                }}
              >
                <span>{uiTheme === 'gujuan' ? '🏮' : '📜'}</span>
                <span>{uiTheme === 'gujuan' ? '玄檀夜读' : '古卷苍黄'}</span>
              </button>
              <button
                type="button"
                className="jy-mobile-more-btn"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  setIsLoadModalOpen(true);
                }}
              >
                <span>⏳</span>
                <span>读取存档</span>
              </button>
              <button
                type="button"
                className="jy-mobile-more-btn"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  fetchStories();
                  setSelectedStoryId(gameState?.storyId || null);
                  setIsStoryModalOpen(true);
                }}
              >
                <span>📂</span>
                <span>切换剧本</span>
              </button>
              <button
                type="button"
                className="jy-mobile-more-btn"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  setCreatorStoryId(gameState?.storyId || '__new__');
                  setCurrentView('creator');
                }}
              >
                <span>🖋️</span>
                <span>故事工坊</span>
              </button>
              <button
                type="button"
                className="jy-mobile-more-btn"
                onClick={() => {
                  setIsMobileMoreOpen(false);
                  setIsSettingsOpen(true);
                }}
              >
                <span>⚙️</span>
                <span>系统设置</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Mobile Bottom 5-Key Navigation Bar */}
      <nav className="mobile-bottom-nav jy-mobile-nav-5" aria-label="移动端主导航">
        <button
          type="button"
          className={`bottom-nav-item ${!isMobileSidebarOpen && !isWorldMapOpen && !isMobileMoreOpen ? 'active' : ''}`}
          onClick={() => {
            setIsMobileSidebarOpen(false);
            setIsMobileMoreOpen(false);
            setIsWorldMapOpen(false);
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">💬</span>
          <span className="bottom-nav-label">剧情</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${isMobileSidebarOpen && mobileSheetMode === 'dossier' ? 'active' : ''}`}
          onClick={() => {
            setIsMobileMoreOpen(false);
            if (isMobileSidebarOpen && mobileSheetMode === 'dossier') {
              setIsMobileSidebarOpen(false);
            } else {
              setMobileSheetMode('dossier');
              setIsMobileSidebarOpen(true);
            }
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">📜</span>
          <span className="bottom-nav-label">卷册</span>
        </button>
        {activeWorldMap ? (
          <button
            type="button"
            className={`bottom-nav-item ${isWorldMapOpen ? 'active' : ''}`}
            onClick={() => {
              setIsMobileSidebarOpen(false);
              setIsMobileMoreOpen(false);
              setIsWorldMapOpen(true);
              triggerHaptic(15);
            }}
          >
            <span className="bottom-nav-icon">🗺️</span>
            <span className="bottom-nav-label">舆图</span>
          </button>
        ) : (
          <button
            type="button"
            className={`bottom-nav-item ${isLoadModalOpen ? 'active' : ''}`}
            onClick={() => {
              setIsMobileSidebarOpen(false);
              setIsMobileMoreOpen(false);
              setIsLoadModalOpen(true);
              triggerHaptic(15);
            }}
          >
            <span className="bottom-nav-icon">⏳</span>
            <span className="bottom-nav-label">读档</span>
          </button>
        )}
        <button
          type="button"
          className={`bottom-nav-item ${isMobileSidebarOpen && mobileSheetMode === 'world' ? 'active' : ''}`}
          onClick={() => {
            setIsMobileMoreOpen(false);
            if (isMobileSidebarOpen && mobileSheetMode === 'world') {
              setIsMobileSidebarOpen(false);
            } else {
              setMobileSheetMode('world');
              setIsMobileSidebarOpen(true);
            }
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">🧭</span>
          <span className="bottom-nav-label">世局</span>
        </button>
        <button
          type="button"
          className={`bottom-nav-item ${isMobileMoreOpen ? 'active' : ''}`}
          onClick={() => {
            setIsMobileSidebarOpen(false);
            setIsMobileMoreOpen((prev) => !prev);
            triggerHaptic(15);
          }}
        >
          <span className="bottom-nav-icon">⋯</span>
          <span className="bottom-nav-label">更多</span>
        </button>
      </nav>

      {/* World Map Centered Modal */}
      <WorldMapModal
        isOpen={isWorldMapOpen}
        onClose={() => setIsWorldMapOpen(false)}
        worldMap={activeWorldMap}
        mapState={gameState?.mapState}
        worldClocks={gameState?.worldClocks || []}
        turnCount={gameState?.turnCount ?? 0}
        currentTime={gameState?.currentTime || ''}
        currentLocation={gameState?.currentLocation || ''}
        neili={gameState?.playerAttributes?.neili ?? 0}
        abode={gameState?.abode || null}
        onSelectTravel={(text) => {
          setActionInput(text);
          setIsWorldMapOpen(false);
          if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
            window.requestAnimationFrame(() => actionInputRef.current?.focus());
          } else {
            actionInputRef.current?.focus();
          }
        }}
      />

      {/* Xianxia Market & Auction Modal */}
      {showMarketEntry && (
        <MarketModal
          isOpen={isMarketOpen}
          onClose={() => setIsMarketOpen(false)}
          gameState={gameState}
          story={activeStoryDetail}
          onBuyListing={handleBuyMarketListing}
          onSellAsset={handleSellMarketAsset}
          onBidAuction={handleBidAuctionLot}
          onPassAuction={handlePassAuctionLot}
          onConsignAuction={handleConsignAuctionLot}
          onHaggleInsert={(promptText) => {
            setActionInput(promptText);
            setIsMarketOpen(false);
            setTimeout(() => actionInputRef.current?.focus?.(), 60);
          }}
          busy={marketBusy}
        />
      )}

      {/* Xianxia NPC Gift Modal */}
      {showMarketEntry && Boolean(giftTargetNpc) && (
        <NpcGiftModal
          isOpen={Boolean(giftTargetNpc)}
          npc={giftTargetNpc}
          gameState={gameState}
          onClose={() => setGiftTargetNpcId(null)}
          onGiftAsset={handleGiftAssetToNpc}
          busy={giftBusy}
        />
      )}

      {/* Story Switcher Modal */}
      <StorySwitcherModal
        isOpen={isStoryModalOpen}
        onClose={() => setIsStoryModalOpen(false)}
        availableStories={availableStories}
        selectedStoryId={selectedStoryId}
        onSelectStory={setSelectedStoryId}
        saves={isStoryModalOpen ? getAllLocalSaves() : []}
        onLoadSave={loadGameProgress}
        onDeleteSave={deleteGameSave}
        onInitGame={initGame}
        onOpenCreator={(storyId) => {
          setIsStoryModalOpen(false);
          setCreatorStoryId(storyId);
          setCurrentView('creator');
        }}
        importId={importId}
        onChangeImportId={setImportId}
        importMd={importMd}
        onChangeImportMd={setImportMd}
        importError={importError}
        importSuccess={importSuccess}
        onSelectImportMode={() => {
          setSelectedStoryId('__import__');
          setImportError('');
          setImportSuccess(false);
        }}
        onLoadTemplate={() => {
          setImportMd(DEFAULT_JSON_TEMPLATE);
          setImportError('');
        }}
        onImportStory={handleImportStory}
        isSubmitting={isSubmitting}
      />

      {/* Dedicated Load Game Progress Modal */}
      <LoadGameModal
        isOpen={isLoadModalOpen}
        onClose={() => setIsLoadModalOpen(false)}
        saves={isLoadModalOpen ? getAllLocalSaves() : []}
        activeStoryId={gameState?.storyId}
        onLoadSave={loadGameProgress}
        onDeleteSave={deleteGameSave}
      />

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
