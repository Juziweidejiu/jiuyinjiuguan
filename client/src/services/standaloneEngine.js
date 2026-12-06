import { DEFAULT_STORIES } from '../data/defaultStories';
import {
  reconcileGameStateWithStory,
  sanitizeTrackerState,
  getEffectiveAttrMax,
  applyAttributeMaxChanges,
  VALID_DISPOSITIONS,
  resolveFallbackDisposition,
  isDossierEnabledStory,
  sanitizeNpcExtensions
} from '../utils/gameState';
import {
  resolveFateRoll,
  evaluateChaosOracle,
  advanceWorldClocks,
  buildDirectorChaosPromptBlock,
  enforceFateOutcomeGuard
} from '../utils/chaosEngine';
import {
  sanitizePlayerDossier,
  applyDossierChanges,
  XIANXIA_CRAFT_KEYS,
  XIANXIA_CRAFT_META,
  XIANXIA_BLUEPRINT_KIND_LABELS,
  getCraftTierInfo,
  getXianxiaRealmInfo,
  getXianxiaMajorBreakthroughCap,
  formatLayerLabel,
  sanitizeNarrativeText,
  computeDerivedStats,
  useDossierItem as resolveDossierItemUse,
  discardDossierItem,
  autoUseMentionedCombatItems,
  autoConsumeMentionedPills,
  refinePendingMeditationPower,
  syncXianxiaNeigongLayers,
  formatNeigongEffectTags,
  previewNeigongRespec,
  respecActiveNeigong,
  getSpellProficiencyInfo,
  advanceSpellProficiency,
  normalizeName,
  hasBlacklistedTerm
} from '../utils/dossierEngine';
import {
  createCompendiumLookup,
  buildCompendiumContextBlock
} from '../utils/jiuyinCompendium';
import {
  createFanrenCompendiumLookup,
  buildFanrenCompendiumPrompt,
  FANREN_ARTS,
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS
} from '../utils/fanrenCompendium';

const CUSTOM_STORIES_STORAGE_KEY = 'ltrpg_custom_stories';

export const getStoredCustomStories = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_STORIES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveCustomStory = (story) => {
  if (!story || !story.id) return;
  const current = getStoredCustomStories();
  const existingIdx = current.findIndex(s => s.id === story.id);
  let updated;
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = story;
  } else {
    updated = [story, ...current];
  }
  localStorage.setItem(CUSTOM_STORIES_STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const getAvailableStories = () => {
  const custom = getStoredCustomStories();
  const customIds = new Set(custom.map(s => s.id));
  const builtIn = DEFAULT_STORIES.filter(s => !customIds.has(s.id));
  return [...builtIn, ...custom];
};

export const getStoryDetail = (storyId) => {
  const all = getAvailableStories();
  return all.find(s => s.id === storyId) || DEFAULT_STORIES[0];
};

const CODEX_OVERLAY_PREFIX = 'ltrpg_codex_overlay_';
const VALID_CODEX_BUCKETS = new Set(['npcs', 'equipment', 'items']);
const VALID_OVERLAY_NPC_TIERS = new Set(['mortal', 'novice', 'adept', 'master', 'grandmaster']);
const OVERLAY_NPC_TIER_ALIASES = { grassroots: 'mortal', elite: 'adept' };
const VALID_OVERLAY_EQUIP_SLOTS = new Set(['weapon', 'armor', 'accessory']);
const VALID_OVERLAY_EQUIP_TIERS = new Set(['凡品', '良品', '百炼', '奇珍']);
const XIANXIA_OVERLAY_EQUIP_TIERS = new Set(['下品法器', '上品法器', '符宝', '法宝']);
const XIANXIA_OVERLAY_EQUIP_TIER_ALIAS = { 中品法器: '下品法器', 顶阶法器: '上品法器', 伪法宝: '符宝', 本命法宝: '法宝', 上古奇宝: '法宝' };
const VALID_OVERLAY_ITEM_CATEGORIES = new Set(['consumable', 'manual', 'curio']);
const XIANXIA_OVERLAY_ITEM_CATEGORY_ALIAS = {
  pill: 'consumable',
  elixir: 'consumable',
  talisman: 'consumable',
  jade_slip: 'manual',
  formation: 'curio',
  material: 'curio',
  丹药: 'consumable',
  符箓: 'consumable',
  玉简: 'manual',
  功法: 'manual',
  术法: 'manual',
  秘籍: 'manual',
  阵盘: 'curio',
  灵材: 'curio',
  灵草: 'curio',
  妖丹: 'curio',
  灵矿: 'curio',
  奇物: 'curio'
};
const VALID_OVERLAY_ITEM_USE_MODES = new Set(['instant', 'combat_buff', 'study', 'curio']);
const VALID_OVERLAY_BUFF_ACTIONS = new Set(['conflict', 'stealth', 'craft', 'explore', 'social', 'all']);

const sanitizeOverlayStoryId = (storyId) => {
  const cleaned = String(storyId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned || 'default';
};

const createEmptyOfflineOverlay = (storyId) => {
  const resolvedId = typeof storyId === 'string' && storyId.trim()
    ? storyId.trim()
    : sanitizeOverlayStoryId(storyId);
  return { storyId: resolvedId, updatedAt: '', npcs: [], equipment: [], items: [] };
};

const hashOverlayString = (str) => {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  const input = String(str || '');
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0').slice(0, 2)}`;
};

const normalizeOfflineCodexId = (rawId, bucket, name) => {
  const trimmed = typeof rawId === 'string' ? rawId.trim() : '';
  if (trimmed) {
    const cleaned = trimmed.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
    if (cleaned.startsWith('codex_') && cleaned.length > 6) return cleaned;
    if (cleaned) return `codex_${cleaned}`;
    return `codex_${hashOverlayString(trimmed)}`;
  }
  return `codex_${hashOverlayString(`${bucket}:${name}`)}`;
};

const containsOverlayBlacklistedText = (value, options = {}) => {
  if (typeof value === 'string') return hasBlacklistedTerm(value, options);
  if (Array.isArray(value)) return value.some((item) => containsOverlayBlacklistedText(item, options));
  if (value && typeof value === 'object') {
    return Object.values(value).some((v) => containsOverlayBlacklistedText(v, options));
  }
  return false;
};

const cleanOverlayStringList = (rawList, maxLen = Infinity) => {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= maxLen) break;
  }
  return out;
};

const sanitizeOverlayStats = (rawStats) => {
  if (!rawStats || typeof rawStats !== 'object' || Array.isArray(rawStats)) return {};
  const stats = {};
  for (const [k, v] of Object.entries(rawStats)) {
    if (typeof v === 'number' && Number.isFinite(v)) stats[k] = v;
    else if (typeof v === 'string' && v.trim()) stats[k] = v.trim();
    else if (Array.isArray(v)) stats[k] = cleanOverlayStringList(v);
  }
  return stats;
};

const sanitizeOverlayReq = (rawReq) => {
  if (!rawReq || typeof rawReq !== 'object' || Array.isArray(rawReq)) return {};
  const req = {};
  for (const [k, v] of Object.entries(rawReq)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) req[k] = num;
  }
  return req;
};

const sanitizeOverlayEffects = (rawEffects) => {
  if (!rawEffects || typeof rawEffects !== 'object' || Array.isArray(rawEffects)) {
    return { attrDelta: {}, nextRollBuff: null, unlockArtId: null };
  }
  const attrDelta = {};
  if (rawEffects.attrDelta && typeof rawEffects.attrDelta === 'object' && !Array.isArray(rawEffects.attrDelta)) {
    for (const [k, v] of Object.entries(rawEffects.attrDelta)) {
      const num = Number(v);
      if (Number.isFinite(num)) attrDelta[k] = num;
    }
  }
  let nextRollBuff = null;
  const rawBuff = (rawEffects.nextRollBuff && typeof rawEffects.nextRollBuff === 'object' && !Array.isArray(rawEffects.nextRollBuff))
    ? rawEffects.nextRollBuff
    : (rawEffects.combatBuff && typeof rawEffects.combatBuff === 'object' && !Array.isArray(rawEffects.combatBuff) ? rawEffects.combatBuff : null);
  if (rawBuff) {
    const rollMod = Number(rawBuff.rollMod);
    const tag = typeof rawBuff.tag === 'string' ? rawBuff.tag.trim() : '';
    const actionClass = typeof rawBuff.actionClass === 'string' && VALID_OVERLAY_BUFF_ACTIONS.has(rawBuff.actionClass)
      ? rawBuff.actionClass
      : '';
    if (Number.isFinite(rollMod)) {
      nextRollBuff = { rollMod, ...(tag ? { tag } : {}), ...(actionClass ? { actionClass } : {}) };
    }
  }
  const unlockArtId = typeof rawEffects.unlockArtId === 'string' && rawEffects.unlockArtId.trim()
    ? rawEffects.unlockArtId.trim()
    : null;
  return { attrDelta, nextRollBuff, unlockArtId };
};

const resolveOverlayNpcTier = (rawTier, isXianxia = false) => {
  const cleaned = typeof rawTier === 'string' ? rawTier.trim() : '';
  const lower = cleaned.toLowerCase();
  const mapped = OVERLAY_NPC_TIER_ALIASES[lower] || lower;
  if (VALID_OVERLAY_NPC_TIERS.has(mapped)) return mapped;
  if (isXianxia && cleaned) {
    if (/元婴|化神|炼虚|合体|大乘|渡劫/.test(cleaned)) return 'grandmaster';
    if (/结丹|金丹|假丹/.test(cleaned)) return 'master';
    if (/筑基/.test(cleaned)) return 'adept';
    if (/炼气/.test(cleaned)) return 'novice';
    if (/凡人|俗世|杂役/.test(cleaned)) return 'mortal';
  }
  return 'mortal';
};

const sanitizeOfflineOverlayEntry = (bucket, rawEntry, id, { isXianxia = false } = {}) => {
  const name = rawEntry.name.trim().slice(0, 40);
  if (bucket === 'npcs') {
    const tier = resolveOverlayNpcTier(rawEntry.tier, isXianxia);
    const rawSect = typeof rawEntry.sectId === 'string' ? rawEntry.sectId.trim() : '';
    const sectId = rawSect && !['null', 'undefined', 'n/a', '无'].includes(rawSect.toLowerCase())
      ? rawSect.slice(0, 40)
      : 'none';
    const bioSource = typeof rawEntry.bio === 'string'
      ? rawEntry.bio
      : (typeof rawEntry.description === 'string' ? rawEntry.description : '');
    return {
      id,
      name,
      title: typeof rawEntry.title === 'string' ? rawEntry.title.trim().slice(0, 40) : '',
      sectId,
      tier,
      quirk: typeof rawEntry.quirk === 'string' ? rawEntry.quirk.trim().slice(0, 60) : '',
      teachableArts: cleanOverlayStringList(rawEntry.teachableArts),
      lootTags: cleanOverlayStringList(rawEntry.lootTags, 3),
      bio: bioSource.trim(),
      disposition: 'neutral',
      status: 'alive'
    };
  }
  if (bucket === 'equipment') {
    const slot = VALID_OVERLAY_EQUIP_SLOTS.has(rawEntry.slot) ? rawEntry.slot : 'weapon';
    const rawTier = typeof rawEntry.tier === 'string' ? rawEntry.tier.trim() : '';
    let tier = '凡品';
    if (isXianxia) {
      const aliased = XIANXIA_OVERLAY_EQUIP_TIER_ALIAS[rawTier] || rawTier;
      tier = (XIANXIA_OVERLAY_EQUIP_TIERS.has(aliased) || VALID_OVERLAY_EQUIP_TIERS.has(aliased)) ? aliased : '下品法器';
    } else {
      tier = VALID_OVERLAY_EQUIP_TIERS.has(rawTier) ? rawTier : '凡品';
    }
    return {
      id,
      name,
      slot,
      tier,
      stats: sanitizeOverlayStats(rawEntry.stats),
      summary: typeof rawEntry.summary === 'string' ? rawEntry.summary.trim() : ''
    };
  }
  const rawCat = typeof rawEntry.category === 'string' ? rawEntry.category.trim() : '';
  const mappedCat = isXianxia ? (XIANXIA_OVERLAY_ITEM_CATEGORY_ALIAS[rawCat] || rawCat) : rawCat;
  const category = VALID_OVERLAY_ITEM_CATEGORIES.has(mappedCat) ? mappedCat : 'consumable';
  const effects = sanitizeOverlayEffects(rawEntry.effects);
  const fallbackUseMode = category === 'manual' ? 'study' : (category === 'curio' ? 'curio' : (effects.nextRollBuff ? 'combat_buff' : 'instant'));
  const useMode = VALID_OVERLAY_ITEM_USE_MODES.has(rawEntry.useMode) ? rawEntry.useMode : fallbackUseMode;
  return {
    id,
    name,
    category,
    useMode,
    req: sanitizeOverlayReq(rawEntry.req),
    effects,
    narrativeCue: typeof rawEntry.narrativeCue === 'string' ? rawEntry.narrativeCue.trim() : '',
    summary: typeof rawEntry.summary === 'string' ? rawEntry.summary.trim() : ''
  };
};

const getSafeLocalStorage = () => {
  try {
    if (typeof localStorage === 'undefined' || !localStorage) return null;
    if (typeof localStorage.getItem !== 'function' || typeof localStorage.setItem !== 'function') return null;
    return localStorage;
  } catch {
    return null;
  }
};

export const getOfflineCodexOverlay = (storyId) => {
  const empty = createEmptyOfflineOverlay(storyId);
  const storage = getSafeLocalStorage();
  if (!storage) return empty;
  try {
    const raw = storage.getItem(`${CODEX_OVERLAY_PREFIX}${sanitizeOverlayStoryId(storyId)}`);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return empty;
    return {
      storyId: typeof parsed.storyId === 'string' && parsed.storyId.trim() ? parsed.storyId.trim() : empty.storyId,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      npcs: Array.isArray(parsed.npcs) ? parsed.npcs : [],
      equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
      items: Array.isArray(parsed.items) ? parsed.items : []
    };
  } catch {
    return empty;
  }
};

const saveOfflineCodexOverlay = (storyId, overlay) => {
  const storage = getSafeLocalStorage();
  if (!storage) return;
  storage.setItem(`${CODEX_OVERLAY_PREFIX}${sanitizeOverlayStoryId(storyId)}`, JSON.stringify(overlay));
};

export const promoteOfflineCodexEntry = (storyId, bucket, rawEntry) => {
  if (typeof storyId !== 'string' || !storyId.trim()) {
    return { ok: false, error: '无效的剧本 ID' };
  }
  if (!VALID_CODEX_BUCKETS.has(bucket)) {
    return { ok: false, error: '非法收录分类，仅支持 npcs/equipment/items' };
  }
  if (!rawEntry || typeof rawEntry !== 'object' || Array.isArray(rawEntry)) {
    return { ok: false, error: '条目数据格式非法' };
  }
  if (typeof rawEntry.name !== 'string' || !rawEntry.name.trim()) {
    return { ok: false, error: '条目名称不能为空' };
  }
  const isXianxia = storyId.trim() === 'fanren_xiuxian' || rawEntry.genre === 'xianxia';
  if (containsOverlayBlacklistedText(rawEntry, { storyId: storyId.trim(), genre: rawEntry.genre })) {
    return {
      ok: false,
      error: isXianxia
        ? '条目包含修仙禁忌出戏词（系统/网游/西幻/油腻套话等），已被拦截'
        : '条目包含明代写实武侠禁用词，已被拦截'
    };
  }

  const normalizedId = normalizeOfflineCodexId(rawEntry.id, bucket, rawEntry.name.trim());
  const entry = sanitizeOfflineOverlayEntry(bucket, rawEntry, normalizedId, { isXianxia });
  const overlay = getOfflineCodexOverlay(storyId);
  const list = overlay[bucket].filter((item) => item && item.id !== normalizedId);
  list.push(entry);
  overlay[bucket] = list;
  overlay.updatedAt = new Date().toISOString();
  saveOfflineCodexOverlay(storyId, overlay);
  return { ok: true, entry, overlay };
};

export const deleteOfflineCodexEntry = (storyId, bucket, entryId) => {
  const overlay = getOfflineCodexOverlay(storyId);
  if (!VALID_CODEX_BUCKETS.has(bucket) || typeof entryId !== 'string' || !entryId.trim()) {
    return { ok: false, error: '非法的删除分类或条目 ID', overlay };
  }
  const targetId = entryId.trim();
  const nextList = overlay[bucket].filter((item) => item && item.id !== targetId);
  if (nextList.length !== overlay[bucket].length) {
    overlay[bucket] = nextList;
    overlay.updatedAt = new Date().toISOString();
    saveOfflineCodexOverlay(storyId, overlay);
  }
  return { ok: true, overlay };
};

const createOfflineCompendiumLookup = (storyId, story = null) => {
  const overlay = storyId ? getOfflineCodexOverlay(storyId) : null;
  const findOverlay = (list, idOrName) => {
    if (!Array.isArray(list) || typeof idOrName !== 'string' || !idOrName.trim()) return null;
    const raw = idOrName.trim();
    const norm = normalizeName(raw);
    return list.find((e) => e && (e.id === raw || e.name === raw || (norm && normalizeName(e.name) === norm))) || null;
  };
  if (storyId === 'fanren_xiuxian' || story?.genre === 'xianxia') {
    const baseItems = [...FANREN_TALISMANS, ...FANREN_PILLS, ...FANREN_ARRAYS_AND_MATERIALS];
    return {
      findMartial: () => null,
      findNeigong: (idOrName) => findOverlay(FANREN_ARTS, idOrName),
      findGear: (idOrName) => findOverlay(FANREN_EQUIPMENT, idOrName) || findOverlay(overlay?.equipment, idOrName),
      findItem: (idOrName) => findOverlay(baseItems, idOrName) || findOverlay(overlay?.items, idOrName)
    };
  }
  const base = createCompendiumLookup();
  return {
    findMartial: base.findMartial,
    findNeigong: base.findNeigong,
    findGear: (idOrName) => base.findGear(idOrName) || findOverlay(overlay?.equipment, idOrName),
    findItem: (idOrName) => base.findItem(idOrName) || findOverlay(overlay?.items, idOrName)
  };
};

export const useOfflineDossierItem = (gameState, itemId) => {
  if (!gameState || typeof gameState !== 'object' || !gameState.playerDossier) {
    return { ok: false, reason: '当前剧本未开启武学行囊档案' };
  }
  const dossierOptions = { storyId: gameState.storyId, genre: gameState.genre };
  const lookup = createOfflineCompendiumLookup(gameState.storyId, { genre: gameState.genre });
  const res = resolveDossierItemUse(gameState.playerDossier, itemId, gameState, lookup, dossierOptions);
  if (!res.ok) {
    return { ok: false, reason: res.reason || '物品使用失败' };
  }

  const prevBuffs = Array.isArray(gameState.activeBuffs) ? gameState.activeBuffs : [];
  let nextActiveBuffs = [...prevBuffs];
  if (res.activeBuffsDelta && typeof res.activeBuffsDelta === 'object') {
    const buffId = `buff_${res.activeBuffsDelta.sourceItemId || itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    nextActiveBuffs.push({
      id: buffId,
      label: res.activeBuffsDelta.tag || res.activeBuffsDelta.sourceItemName || '临阵增益',
      actionClass: res.activeBuffsDelta.actionClass || 'all',
      rollMod: res.activeBuffsDelta.rollMod,
      sourceItemId: res.activeBuffsDelta.sourceItemId,
      sourceItemName: res.activeBuffsDelta.sourceItemName
    });
  }

  let nextPendingRefinement = gameState.pendingRefinement ?? null;
  if (res.pendingRefinementDelta?.neili > 0) {
    const prevPr = gameState.pendingRefinement && typeof gameState.pendingRefinement === 'object' ? gameState.pendingRefinement : {};
    const prevNeili = Math.max(0, Math.round(Number(prevPr.neili || 0)));
    const prevSources = Array.isArray(prevPr.sources) ? prevPr.sources : [];
    nextPendingRefinement = {
      neili: prevNeili + res.pendingRefinementDelta.neili,
      sources: [...prevSources, res.pendingRefinementDelta.sourceItemName].filter(Boolean).slice(-6)
    };
  }

  const prevEvents = Array.isArray(gameState.pendingItemEvents) ? gameState.pendingItemEvents : [];
  const nextPendingItemEvents = res.itemEvent
    ? [...prevEvents, res.itemEvent].slice(-3)
    : [...prevEvents].slice(-3);

  const rawNextGameState = {
    ...gameState,
    playerDossier: res.nextDossier,
    playerAttributes: res.nextAttributes,
    ...(res.nextAttributeMax ? { playerAttributeMax: res.nextAttributeMax } : {}),
    activeBuffs: nextActiveBuffs,
    pendingRefinement: nextPendingRefinement,
    pendingItemEvents: nextPendingItemEvents
  };
  const nextGameState = (rawNextGameState.genre === 'xianxia' || rawNextGameState.storyId === 'fanren_xiuxian')
    ? syncXianxiaNeigongLayers(rawNextGameState, createFanrenCompendiumLookup())
    : rawNextGameState;

  return {
    ok: true,
    gameState: nextGameState,
    itemEvent: res.itemEvent,
    unlockedArt: res.unlockedArt,
    unlockedBlueprint: res.unlockedBlueprint || null,
    guardNotes: res.guardNotes || []
  };
};

export const discardStandaloneDossierItem = (story, gameState, itemId, qty = 'all') => {
  if (!gameState || typeof gameState !== 'object' || !gameState.playerDossier) {
    return { ok: false, reason: '当前剧本未开启行囊档案', gameState };
  }
  const options = {
    storyId: story?.id || gameState?.storyId,
    genre: story?.genre || gameState?.genre
  };
  const res = discardDossierItem(gameState.playerDossier, itemId, qty, options);
  if (!res.ok) {
    return { ok: false, reason: res.reason || '弃置物品失败', gameState };
  }
  return {
    ok: true,
    gameState: {
      ...gameState,
      playerDossier: res.nextDossier
    }
  };
};

export const previewStandaloneNeigongRespec = (story, gameState, neigongId) => {
  const lookup = createFanrenCompendiumLookup();
  return previewNeigongRespec(gameState, neigongId, lookup);
};

export const respecStandaloneNeigong = (story, gameState, neigongId) => {
  const lookup = createFanrenCompendiumLookup();
  const result = respecActiveNeigong(gameState, neigongId, lookup);
  if (!result.ok) {
    return { ok: false, reason: result.reason, preview: result.preview, gameState };
  }
  return {
    ok: true,
    reason: '',
    result,
    preview: result.preview,
    gameState: result.nextGameState
  };
};

const isXianxiaContextState = (story, gameState = null) => Boolean(
  story?.genre === 'xianxia'
  || story?.id === 'fanren_xiuxian'
  || gameState?.storyId === 'fanren_xiuxian'
  || gameState?.genre === 'xianxia'
);

const XIANXIA_MEDITATION_RE = /打坐|吐纳|闭关|炼化|运转|吸收药力|修炼|调息|引气/;
const XIANXIA_BREAKTHROUGH_RE = /筑基|结丹|凝丹|破境|冲关|突破瓶颈|大境界/;

const getActiveXianxiaNeigong = (gameState) => {
  const learned = Array.isArray(gameState?.playerDossier?.neigong?.learned)
    ? gameState.playerDossier.neigong.learned
    : [];
  if (learned.length === 0) return null;
  const activeId = gameState?.playerDossier?.neigong?.activeId;
  return learned.find((n) => n && n.id === activeId) || learned[0] || null;
};

const getXianxiaEffectiveCultivationRate = (gameState, activeNg) => {
  const baseRate = Number(activeNg?.cultivationRate) > 0 ? Number(activeNg.cultivationRate) : 1.0;
  const curNeili = Number(gameState?.playerAttributes?.neili ?? 0) || 0;
  const peakNeili = Number(gameState?.peakNeili || 0) || 0;
  return curNeili < peakNeili ? Number((baseRate + 0.25).toFixed(2)) : baseRate;
};

const settleXianxiaMeditationPreTurn = (gameState, playerInput, story) => {
  const events = [];
  if (!isXianxiaContextState(story, gameState) || typeof playerInput !== 'string' || !XIANXIA_MEDITATION_RE.test(playerInput)) {
    return { isMeditating: false, activeNg: null, effectiveRate: 1, hardNeiliCap: Infinity, ngMaxNeili: Infinity, cappedAtNeigong: false, events };
  }
  const activeNg = getActiveXianxiaNeigong(gameState);
  const attrs = gameState.playerAttributes || (gameState.playerAttributes = {});
  const curNeili = Math.max(0, Math.round(Number(attrs.neili ?? 0) || 0));
  const majorCap = getXianxiaMajorBreakthroughCap(curNeili);
  const ngMaxNeili = Number(activeNg?.maxNeili) > 0 ? Math.round(Number(activeNg.maxNeili)) : Infinity;
  const attrMaxNeili = Number(gameState?.playerAttributeMax?.neili);
  const hardNeiliCap = Math.min(majorCap, ngMaxNeili, Number.isFinite(attrMaxNeili) ? attrMaxNeili : Infinity);
  const effectiveRate = getXianxiaEffectiveCultivationRate(gameState, activeNg);
  const pendingNeili = Math.max(0, Math.round(Number(gameState?.pendingRefinement?.neili || 0)));
  let cappedAtNeigong = curNeili >= ngMaxNeili;

  if (pendingNeili > 0) {
    if (cappedAtNeigong) {
      events.push(`已至《${activeNg?.name || '当前功法'}》极境，打坐不再增修为，需转修高阶功法`);
    } else {
      const scaledGain = Math.max(1, Math.round(pendingNeili * effectiveRate));
      const nextNeili = Math.max(curNeili, Math.min(hardNeiliCap, curNeili + scaledGain));
      const gained = Math.max(0, nextNeili - curNeili);
      attrs.neili = nextNeili;
      gameState.pendingRefinement = null;
      if (nextNeili >= ngMaxNeili) {
        cappedAtNeigong = true;
        events.push(`本次打坐炼化丹药药力（修为+${gained}），已至《${activeNg?.name || '当前功法'}》极境，打坐不再增修为，需转修高阶功法`);
      } else if (curNeili + scaledGain > majorCap) {
        events.push(`本次打坐炼化丹药药力（修为+${gained}），已抵当前大境界圆满瓶颈（${majorCap}），须闭关冲关方能破境（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`);
      } else {
        const rateHint = effectiveRate !== 1 ? `（功法与明悟倍率×${effectiveRate}）` : '';
        events.push(`本次打坐已将体内丹药药力尽数炼化（修为+${gained}）${rateHint}（系统已精确结算，切勿在 attributeChanges 中重复加算丹药修为）`);
      }
    }
  } else if (cappedAtNeigong && activeNg?.name) {
    events.push(`已至《${activeNg.name}》极境，打坐不再增修为，需转修高阶功法`);
  }

  const side = activeNg?.meditateSideEffect && typeof activeNg.meditateSideEffect === 'object'
    ? activeNg.meditateSideEffect
    : null;
  if (side) {
    const sideNotes = [];
    const attrMax = gameState.playerAttributeMax || {};
    const getAttrMax = (key, fallback) => {
      if (Number.isFinite(Number(attrMax[key]))) return Number(attrMax[key]);
      const def = Array.isArray(story?.globalAttributes) ? story.globalAttributes.find((a) => a?.key === key) : null;
      return Number.isFinite(Number(def?.max)) ? Number(def.max) : fallback;
    };
    const injDelta = Math.round(Number(side.injuryDelta) || 0);
    if (injDelta !== 0 && attrs.injury !== undefined) {
      const prev = Number(attrs.injury) || 0;
      const maxInj = getAttrMax('injury', 100);
      const next = Math.max(0, Math.min(maxInj, prev + injDelta));
      if (next !== prev) {
        attrs.injury = next;
        sideNotes.push(`丹毒/道伤${next - prev > 0 ? `+${next - prev}` : next - prev}`);
      }
    }
    const karmaDelta = Math.round(Number(side.karmaDelta) || 0);
    if (karmaDelta !== 0 && attrs.karma !== undefined) {
      const prev = Number(attrs.karma) || 0;
      const maxK = getAttrMax('karma', Infinity);
      const next = Math.max(0, Math.min(maxK, prev + karmaDelta));
      if (next !== prev) {
        attrs.karma = next;
        sideNotes.push(`煞气${next - prev > 0 ? `+${next - prev}` : next - prev}`);
      }
    }
    const lingliBonus = Math.round(Number(side.lingliBonus) || 0);
    if (lingliBonus > 0 && attrs.lingli !== undefined) {
      const prev = Number(attrs.lingli) || 0;
      const maxL = getAttrMax('lingli', 100);
      const next = Math.max(0, Math.min(maxL, prev + lingliBonus));
      if (next !== prev) {
        attrs.lingli = next;
        sideNotes.push(`灵力+${next - prev}`);
      }
    }
    if (sideNotes.length > 0) {
      events.push(`运转《${activeNg.name}》吐纳余韵：${sideNotes.join('，')}`);
    }
  }

  return { isMeditating: true, activeNg, effectiveRate, hardNeiliCap, ngMaxNeili, cappedAtNeigong, events };
};

const buildXianxiaEffectiveRollBuffs = (gameState, playerInput, story) => {
  const baseBuffs = Array.isArray(gameState?.activeBuffs) ? gameState.activeBuffs : [];
  if (!isXianxiaContextState(story, gameState)) return baseBuffs;
  const text = String(playerInput || '');
  const isBreakthrough = XIANXIA_BREAKTHROUGH_RE.test(text);
  const mappedBuffs = baseBuffs.map((b) => (
    b && b.actionClass === 'breakthrough' && isBreakthrough
      ? { ...b, actionClass: 'all' }
      : b
  ));
  const virtualBuffs = [];
  const activeNg = getActiveXianxiaNeigong(gameState);
  if (activeNg) {
    const rb = activeNg.rollBonus && typeof activeNg.rollBonus === 'object' ? activeNg.rollBonus : null;
    if (rb && Number(rb.mod) > 0 && Array.isArray(rb.scopes) && rb.scopes.length > 0) {
      virtualBuffs.push({
        label: `功法·${activeNg.name}`,
        actionClasses: rb.scopes,
        rollMod: Math.round(Number(rb.mod))
      });
    }
    if (isBreakthrough && Number(activeNg.breakthroughMod) > 0) {
      virtualBuffs.push({
        label: `破境·${activeNg.name}`,
        actionClass: 'all',
        rollMod: Math.round(Number(activeNg.breakthroughMod))
      });
    }
  }
  const arts = Array.isArray(gameState?.playerDossier?.martialArts) ? gameState.playerDossier.martialArts : [];
  const matchedArt = arts.find((art) => {
    if (!art || typeof art !== 'object') return false;
    const profInfo = getSpellProficiencyInfo(art.proficiency);
    if (profInfo.rollMod <= 0) return false;
    if (art.name && text.includes(art.name)) return true;
    const moves = art.moves && typeof art.moves === 'object' ? art.moves : {};
    return ['real', 'feint', 'parry', 'rage'].some((slot) => (
      Array.isArray(moves[slot]) && moves[slot].some((m) => m?.name && text.includes(m.name))
    ));
  });
  if (matchedArt) {
    virtualBuffs.push({
      label: `术法火候·${matchedArt.name}`,
      actionClass: 'all',
      rollMod: 1
    });
  }
  return [...mappedBuffs, ...virtualBuffs];
};

export const initGameState = (story) => {
  const playerAttrs = {};
  const playerAttrMax = {};
  (story.globalAttributes || []).forEach(attr => {
    playerAttrs[attr.key] = attr.default !== undefined ? attr.default : 0;
    if (attr.max !== undefined) {
      playerAttrMax[attr.key] = attr.max;
    }
  });

  const npcs = {};
  (story.npcTemplates || []).forEach(npc => {
    const status = {};
    if (npc.attributes) {
      Object.entries(npc.attributes).forEach(([k, def]) => {
        status[k] = def.default !== undefined ? def.default : (typeof def === 'object' ? 50 : def);
      });
    }
    npcs[npc.id] = {
      name: npc.name || npc.id,
      description: npc.description || '',
      location: story.startNode?.currentLocation || '未知地点',
      innerThought: '',
      shortTermGoal: '',
      longTermGoal: '',
      disposition: resolveFallbackDisposition({ disposition: npc.disposition, status }),
      stanceIntent: npc.stanceIntent || '',
      status,
      ...(story.genre === 'xianxia' ? {
        ...(npc.tier !== undefined ? { tier: npc.tier } : {}),
        ...(npc.sectId !== undefined ? { sectId: npc.sectId } : {}),
        ...(npc.quirk !== undefined ? { quirk: npc.quirk } : {}),
        ...(Array.isArray(npc.teachableArts) ? { teachableArts: [...npc.teachableArts] } : {}),
        ...(Array.isArray(npc.lootTags) ? { lootTags: [...npc.lootTags] } : {})
      } : {})
    };
  });

  const activeNpcs = Array.isArray(story.startNode?.activeNpcs) ? [...story.startNode.activeNpcs] : [];

  const overlay = getOfflineCodexOverlay(story.id);
  (overlay.npcs || []).forEach((npc) => {
    if (!npc || typeof npc !== 'object' || !npc.id || npcs[npc.id]) return;
    npcs[npc.id] = {
      name: npc.name || npc.id,
      title: npc.title || '',
      description: npc.bio || npc.description || '',
      bio: npc.bio || '',
      sectId: npc.sectId || 'none',
      tier: npc.tier || 'mortal',
      quirk: npc.quirk || '',
      teachableArts: Array.isArray(npc.teachableArts) ? [...npc.teachableArts] : [],
      lootTags: Array.isArray(npc.lootTags) ? [...npc.lootTags] : [],
      location: '江湖各处',
      innerThought: '',
      shortTermGoal: '',
      longTermGoal: '',
      disposition: 'neutral',
      stanceIntent: '',
      isDynamic: true,
      isCodexOverlay: true,
      status: {}
    };
  });

  const initialHistory = [];
  if (story.startNode?.text) {
    initialHistory.push({
      role: 'director',
      content: story.startNode.text
    });
  }

  const rawChoices = Array.isArray(story.startNode?.choices) ? story.startNode.choices : [];
  const choices = rawChoices.map(c => typeof c === 'string' ? { text: c } : c);

  const gameState = {
    storyId: story.id,
    ...(story.genre ? { genre: story.genre } : {}),
    playerAttributes: playerAttrs,
    playerAttributeMax: playerAttrMax,
    npcs,
    activeNpcs,
    history: initialHistory,
    triggeredEvents: [],
    currentTime: story.startNode?.currentTime || '第1天 开始',
    currentLocation: story.startNode?.currentLocation || '起始地点',
    questStatus: story.startNode?.questStatus || '探索世界',
    playerInnerThought: '',
    playerShortTermGoal: '',
    playerLongTermGoal: '',
    turnCount: 0,
    chaosLevel: 20,
    chaosCooldown: 0,
    pendingHooks: [],
    worldClocks: Array.isArray(story.worldClocks)
      ? story.worldClocks.map((c) => (c && typeof c === 'object' ? { ...c } : null)).filter(Boolean)
      : [],
    activeBuffs: [],
    pendingItemEvents: [],
    currentChoices: choices
  };
  if (isDossierEnabledStory(story, null)) {
    gameState.playerDossier = sanitizePlayerDossier(null, { storyId: story.id, genre: story.genre });
  }
  const finalGameState = isXianxiaContextState(story, gameState)
    ? syncXianxiaNeigongLayers(gameState, createFanrenCompendiumLookup())
    : gameState;

  return {
    storyId: story.id,
    title: story.title,
    globalAttributes: story.globalAttributes || [],
    gameState: finalGameState,
    choices
  };
};

export const extractJson = (text) => {
  if (!text || typeof text !== 'string') return null;

  let cleaned = text.trim();
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/^```\s*/, '').replace(/\s*```$/, '');
  cleaned = cleaned.trim();

  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;

  const jsonStr = match[0];
  try {
    return JSON.parse(jsonStr);
  } catch {
    let fixedStr = jsonStr;
    const openBraces = (fixedStr.match(/\{/g) || []).length;
    const closeBraces = (fixedStr.match(/\}/g) || []).length;
    if (openBraces > closeBraces) {
      fixedStr += '}'.repeat(openBraces - closeBraces);
    }
    try {
      return JSON.parse(fixedStr);
    } catch {
      try {
        // eslint-disable-next-line no-control-regex
        const sanitized = jsonStr.replace(/[\u0000-\u0019]+/g, "").trim();
        return JSON.parse(sanitized);
      } catch {
        return null;
      }
    }
  }
};

export const applyAttributeChanges = (currentGameState, story, attributeChanges) => {
  if (!attributeChanges || typeof attributeChanges !== 'object') return;

  const globalAttrs = story.globalAttributes || [];

  const updatePlayerAttr = (key, delta) => {
    const attrDef = globalAttrs.find(a => a.key === key);
    if (!attrDef) return;

    let curVal = currentGameState.playerAttributes[key] !== undefined
      ? currentGameState.playerAttributes[key]
      : (attrDef.default !== undefined ? attrDef.default : 0);
    curVal += (Number(delta) || 0);
    if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
    const effectiveMax = getEffectiveAttrMax(currentGameState, attrDef);
    if (effectiveMax !== undefined) curVal = Math.min(effectiveMax, curVal);
    currentGameState.playerAttributes[key] = curVal;
  };

  const updateNpcStatus = (npcId, key, delta) => {
    if (!currentGameState.npcs || !currentGameState.npcs[npcId]) return;
    const npcObj = currentGameState.npcs[npcId];
    if (!npcObj || !npcObj.status) return;

    let curVal = npcObj.status[key] !== undefined ? npcObj.status[key] : 0;
    curVal += (Number(delta) || 0);

    const npcTemplates = story.npcTemplates || [];
    const template = npcTemplates.find(t => t.id === npcId);
    if (template && template.attributes && template.attributes[key]) {
      const attrDef = template.attributes[key];
      if (attrDef.min !== undefined) curVal = Math.max(attrDef.min, curVal);
      if (attrDef.max !== undefined) curVal = Math.min(attrDef.max, curVal);
    }

    npcObj.status[key] = curVal;
  };

  if (attributeChanges.player && typeof attributeChanges.player === 'object') {
    Object.entries(attributeChanges.player).forEach(([key, delta]) => {
      updatePlayerAttr(key, delta);
    });
  }

  Object.entries(attributeChanges).forEach(([target, updates]) => {
    if (target === 'player') return;

    if (currentGameState.npcs && currentGameState.npcs[target] && typeof updates === 'object' && updates !== null) {
      Object.entries(updates).forEach(([key, delta]) => {
        updateNpcStatus(target, key, delta);
      });
    } else if (globalAttrs.some(a => a.key === target) && !isNaN(Number(updates))) {
      updatePlayerAttr(target, updates);
    }
  });
};

export const evaluateActiveTriggers = (currentGameState, story, playerInput) => {
  const triggers = story.triggers || [];
  if (triggers.length === 0) return { activePromptsText: '', matchedTriggers: [] };

  if (!Array.isArray(currentGameState.triggeredEvents)) {
    currentGameState.triggeredEvents = [];
  }

  const activePrompts = [];
  const matchedTriggers = [];

  for (const trigger of triggers) {
    if (trigger.once && currentGameState.triggeredEvents.includes(trigger.id)) {
      continue;
    }

    const cond = trigger.conditions || {};
    let allSatisfied = true;

    if (cond.location) {
      const curLoc = currentGameState.currentLocation || '';
      if (curLoc !== cond.location && !curLoc.includes(cond.location)) {
        allSatisfied = false;
      }
    }

    if (cond.time && allSatisfied) {
      const curTime = currentGameState.currentTime || '';
      if (curTime !== cond.time && !curTime.includes(cond.time)) {
        allSatisfied = false;
      }
    }

    const rawKeyword = cond.contains !== undefined ? cond.contains : cond.keyword;
    if (rawKeyword && allSatisfied) {
      const inputVal = (playerInput || '').toLowerCase();
      if (Array.isArray(rawKeyword)) {
        const matched = rawKeyword.some(kw => inputVal.includes((kw || '').toLowerCase()));
        if (!matched) allSatisfied = false;
      } else {
        const targetKw = String(rawKeyword).toLowerCase();
        if (!inputVal.includes(targetKw)) allSatisfied = false;
      }
    }

    if (cond.attributes && allSatisfied) {
      const pAttrs = currentGameState.playerAttributes || {};
      for (const [attrKey, rules] of Object.entries(cond.attributes)) {
        const val = pAttrs[attrKey] !== undefined ? pAttrs[attrKey] : 0;
        if (typeof rules === 'object' && rules !== null) {
          for (const [op, targetVal] of Object.entries(rules)) {
            const numTarget = Number(targetVal);
            if (op === '>' && !(val > numTarget)) allSatisfied = false;
            else if (op === '<' && !(val < numTarget)) allSatisfied = false;
            else if (op === '>=' && !(val >= numTarget)) allSatisfied = false;
            else if (op === '<=' && !(val <= numTarget)) allSatisfied = false;
            else if ((op === '=' || op === '==') && !(val === numTarget)) allSatisfied = false;
          }
        }
      }
    }

    if (allSatisfied) {
      activePrompts.push(`【突发剧情触发器 - ${trigger.id}】: ${trigger.prompt}`);
      matchedTriggers.push(trigger);
      currentGameState.triggeredEvents.push(trigger.id);
    }
  }

  return {
    activePromptsText: activePrompts.length > 0 ? `\n\n【注意：以下剧情触发器当前被激活，你必须优先响应并将其自然编织进当前演义中】：\n${activePrompts.join('\n')}` : '',
    matchedTriggers
  };
};

export const normalizeBaseUrl = (baseUrl) => {
  let clean = (baseUrl || 'https://openrouter.ai/api/v1').trim().replace(/\/+$/, '');
  if (clean.endsWith('/chat/completions')) {
    clean = clean.slice(0, -'/chat/completions'.length).replace(/\/+$/, '');
  }
  if (clean === 'https://openrouter.ai' || clean === 'http://openrouter.ai' ||
      clean === 'https://openrouter.ai/api' || clean === 'http://openrouter.ai/api') {
    clean = 'https://openrouter.ai/api/v1';
  }
  return clean;
};

export const compressHistory = async (currentGameState, apiKey, baseUrl, modelName, compressThreshold = 20) => {
  const history = currentGameState.history || [];
  const threshold = Math.max(10, Number(compressThreshold) || 20);
  if (history.length <= threshold || !apiKey) return;

  const keepCount = Math.max(2, Math.min(6, Math.floor(threshold / 3)));
  const startIdx = 1;
  const endIdx = history.length - keepCount;
  if (endIdx <= startIdx) return;

  const sliceToCompress = history.slice(startIdx, endIdx);
  let oldSummary = '';
  const newActions = [];

  sliceToCompress.forEach(item => {
    if (item.content && item.content.startsWith('🎬 [前情提要]')) {
      oldSummary += item.content.replace('🎬 [前情提要]', '').trim() + '\n';
    } else {
      const roleLabel = item.role === 'player' ? '玩家行动' : '剧情/导演';
      newActions.push(`${roleLabel}: ${item.content}`);
    }
  });

  const prompt = oldSummary
    ? `你是一个小说整理师。目前已发生剧情的【前情提要】如下：\n${oldSummary}\n最新发生的一段【追加剧情历史】如下：\n${newActions.join('\n')}\n请将旧的【前情提要】与新发生的【追加剧情历史】进行信息合并与重新梳理，整理提炼出最新、最完整的剧情大纲、关键抉择与主角和NPC的关系状态。300字以内。`
    : `你是一个小说整理师。目前发生的【剧情历史】如下：\n${newActions.join('\n')}\n请根据这些历史，提炼出目前的剧情大纲摘要、关键抉择与主角和NPC的关系状态。300字以内。`;

  try {
    const endpoint = `${normalizeBaseUrl(baseUrl)}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Standalone Engine'
      },
      body: JSON.stringify({
        model: modelName || 'deepseek/deepseek-chat',
        messages: [{ role: 'user', content: prompt }]
      })
    });

    if (response.ok) {
      const resData = await response.json();
      const summaryText = resData.choices?.[0]?.message?.content?.trim();
      if (summaryText) {
        currentGameState.history = [
          history[0],
          { role: 'director', content: `🎬 [前情提要]\n${summaryText}` },
          ...history.slice(endIdx)
        ];
      }
    }
  } catch (err) {
    console.warn('Standalone history compression failed:', err);
  }
};

export const fetchLLMDirector = async ({
  playerInput,
  gameState,
  story,
  apiKey,
  baseUrl,
  modelName,
  activeTriggersText,
  chaosPromptBlock,
  matchedTriggers = []
}) => {
  const currentNpcs = gameState.npcs || {};
  const npcsContext = {};
  Object.entries(currentNpcs).forEach(([id, npc]) => {
    npcsContext[id] = {
      name: npc.name || id,
      description: npc.description || '',
      location: npc.location || gameState.currentLocation || '未知地点',
      innerThought: npc.innerThought || '',
      shortTermGoal: npc.shortTermGoal || '',
      longTermGoal: npc.longTermGoal || '',
      disposition: VALID_DISPOSITIONS.has(npc.disposition) ? npc.disposition : resolveFallbackDisposition(npc),
      stanceIntent: npc.stanceIntent || '',
      status: npc.status || {}
    };
  });

  const effectiveChaosBlock = chaosPromptBlock !== undefined
    ? chaosPromptBlock
    : buildDirectorChaosPromptBlock({ gameState });

  const dossierEnabled = isDossierEnabledStory(story, gameState);
  const isXianxia = story?.genre === 'xianxia' || story?.id === 'fanren_xiuxian' || gameState?.storyId === 'fanren_xiuxian' || gameState?.genre === 'xianxia';
  const derivedStats = dossierEnabled
    ? computeDerivedStats(gameState.playerDossier, { storyId: story?.id || gameState?.storyId, genre: story?.genre || gameState?.genre })
    : null;
  const sectProfile = dossierEnabled ? gameState.playerDossier?.sectProfile : null;
  const pendingItemEvents = Array.isArray(gameState.pendingItemEvents)
    ? gameState.pendingItemEvents.filter(Boolean).slice(-3)
    : [];
  const pendingItemEventsBlock = pendingItemEvents.length > 0
    ? `\n\n【本幕前序物品使用即时事件（须在本次正文自然呼应并消化；若标注已自动扣除，切勿在 dossierChanges.consumeItems 中重复扣除）】：\n${pendingItemEvents.map(e => `- ${typeof e === 'string' ? e : (e.summary || e.text || JSON.stringify(e))}`).join('\n')}`
    : '';
  const realmSummaryLine = isXianxia
    ? (() => {
      const realm = getXianxiaRealmInfo(gameState?.playerAttributes?.neili ?? 0);
      const realmHint = realm.nextMin ? `法力${realm.neili}，距${realm.nextLabel}需${realm.nextMin}` : `法力${realm.neili}，已臻极境`;
      return `\n主角当前修为境界：${realm.label}（${realmHint}，寿元大限${realm.lifespanCap}年）`;
    })()
    : '';
  const craftSummaryLine = (dossierEnabled && isXianxia)
    ? `\n修仙百艺熟练度：${XIANXIA_CRAFT_KEYS.map((k) => {
      const info = getCraftTierInfo(gameState?.playerDossier?.crafts?.[k] ?? 5);
      return `${XIANXIA_CRAFT_META[k].name} ${info.value}(${info.label}${info.rollMod > 0 ? `·+${info.rollMod}` : ''})`;
    }).join(' | ')}`
    : '';
  const bagItemsList = Array.isArray(gameState?.playerDossier?.bag?.items) ? gameState.playerDossier.bag.items : [];
  const bagGearsList = Array.isArray(gameState?.playerDossier?.bag?.gears) ? gameState.playerDossier.bag.gears : [];
  const equippedMap = gameState?.playerDossier?.equipment || {};
  const equippedSlots = ['weapon', 'armor', 'accessory'];
  const equippedText = equippedSlots.some((slot) => equippedMap[slot]?.name)
    ? equippedSlots.map((slot) => {
      const gear = equippedMap[slot];
      if (!gear || !gear.name) return `${slot}:空`;
      return `${slot}:${gear.name}${gear.tier ? `(${gear.tier})` : ''}`;
    }).join('；')
    : '无';
  const itemAttrLabels = isXianxia
    ? { neili: '修为', injury: '丹毒', lingli: '灵力', hp: '气血', comprehension: '神识', lifespan: '寿元', silver: '灵石' }
    : { neili: '内力', injury: '内伤', hp: '气血', comprehension: '悟性', silver: '银两' };
  const formatItemEffectTag = (item) => {
    const eff = item?.effects;
    if (!eff || typeof eff !== 'object') return '';
    const parts = [];
    if (eff.attrDelta && typeof eff.attrDelta === 'object') {
      for (const [k, v] of Object.entries(eff.attrDelta)) {
        const n = Math.round(Number(v) || 0);
        if (!n) continue;
        parts.push(`${itemAttrLabels[k] || k}${n > 0 ? `+${n}` : n}`);
      }
    }
    const buff = eff.nextRollBuff || eff.combatBuff;
    if (buff && typeof buff === 'object' && Number.isFinite(Number(buff.rollMod)) && Number(buff.rollMod) !== 0) {
      const rm = Math.round(Number(buff.rollMod));
      parts.push(`检定${rm > 0 ? `+${rm}` : rm}`);
    }
    return parts.length > 0 ? `[${parts.join(',')}]` : '';
  };
  const inventoryItemsText = bagItemsList.length > 0
    ? bagItemsList.map((i) => `${i.id}|${i.name}×${Math.max(1, Number(i.qty) || 1)}${formatItemEffectTag(i)}`).join('；')
    : '空';
  const inventoryLine = dossierEnabled
    ? `\n当前${isXianxia ? '储物袋' : '行囊'}实时台账（严禁超库存消耗）：已佩身${isXianxia ? '法器' : '装备'}=[${equippedText}] | 物品=[${inventoryItemsText}] | 备用${isXianxia ? '法器' : '器具'}=[${bagGearsList.length > 0 ? bagGearsList.map((g) => `${g.id}|${g.name}(${g.slot || 'gear'})`).join('；') : '无'}]`
    : '';
  const blueprintsList = Array.isArray(gameState?.playerDossier?.blueprints) ? gameState.playerDossier.blueprints : [];
  const blueprintsLine = (dossierEnabled && isXianxia && blueprintsList.length > 0)
    ? `\n【已悟丹方与阵诀】：[${blueprintsList.map((bp) => `${XIANXIA_BLUEPRINT_KIND_LABELS[bp.kind] || '图谱'}:${bp.name}${bp.summary ? `(${bp.summary})` : ''}`).join('；')}]`
    : '';
  const pendingRefinementNeili = Math.max(0, Math.round(Number(gameState?.pendingRefinement?.neili || 0)));
  const pendingRefinementLine = (dossierEnabled && isXianxia && pendingRefinementNeili > 0)
    ? `\n【体内待炼化药力】：修为 +${pendingRefinementNeili}（待主角打坐吐纳炼化，严禁未经打坐直接在 attributeChanges 中加算）`
    : '';
  const activeNgContextLine = (dossierEnabled && isXianxia)
    ? (() => {
      const activeNg = getActiveXianxiaNeigong(gameState);
      if (!activeNg) return '';
      const curNeiliVal = Number(gameState?.playerAttributes?.neili ?? 0) || 0;
      const ngTags = formatNeigongEffectTags(activeNg);
      const capNote = Number(activeNg.maxNeili) > 0 && curNeiliVal >= Number(activeNg.maxNeili)
        ? '【已至本卷极境，需转修】'
        : '';
      return `\n【主修功法】：《${activeNg.name}》（${formatLayerLabel(activeNg.layer)}${ngTags.length > 0 ? ` · ${ngTags.join(' / ')}` : ''}）${capNote}`;
    })()
    : '';
  const spellsContextLine = (dossierEnabled && isXianxia)
    ? (() => {
      const artsList = Array.isArray(gameState?.playerDossier?.martialArts) ? gameState.playerDossier.martialArts : [];
      if (artsList.length === 0) return '';
      return `\n【已学术法神通】：[${artsList.map((a) => {
        const pInfo = getSpellProficiencyInfo(a?.proficiency);
        const realmSuffix = pInfo.value >= 100 ? '·已臻化境·可施意境变招' : '';
        return `${a.name}(${pInfo.label}·${pInfo.value}/100${realmSuffix})`;
      }).join('；')}]`;
    })()
    : '';
  const dossierDerivedContext = dossierEnabled
    ? `${realmSummaryLine}${activeNgContextLine}${spellsContextLine}\n主角${isXianxia ? '宗门' : '门派'}身份：${sectProfile?.sectName || (isXianxia ? '无宗散修' : '江湖散人')}（阶位:${sectProfile?.rank || 'none'} | 贡献:${sectProfile?.contribution ?? 0} | 状态:${sectProfile?.status || 'free'}）\n${isXianxia ? '功法与法器' : '装备'}衍生战力：攻击+${derivedStats.totalAtk} | 防御+${derivedStats.totalDef} | 气血上限+${derivedStats.maxHpBonus} | 交手骰修正${derivedStats.combatRollMod >= 0 ? `+${derivedStats.combatRollMod}` : derivedStats.combatRollMod} | 潜踪骰修正${derivedStats.stealthRollMod >= 0 ? `+${derivedStats.stealthRollMod}` : derivedStats.stealthRollMod}${inventoryLine}${craftSummaryLine}${blueprintsLine}${pendingRefinementLine}`
    : realmSummaryLine;
  const compendiumBlock = dossierEnabled
    ? (isXianxia
      ? buildFanrenCompendiumPrompt({ gameState, playerInput, matchedTriggers })
      : buildCompendiumContextBlock({
        gameState,
        playerInput,
        matchedTriggers,
        storyId: story?.id,
        story
      }))
    : '';
  const dossierPromptRules = dossierEnabled
    ? (isXianxia
      ? `\n\n【修仙行囊与叙事隔离铁律】：
1. 斗法拆招须在返回 JSON 的隐藏推演槽 "combatEval" 中暗自推演起手、御器、护罩与相生相克（绝不写入正文与历史）。
2. 文案红线：放行古典修仙词（灵气、灵石、筑基、结丹、符宝、阵盘、寿元、心魔等），严禁系统面板/签到/抽卡/网文油腻词与顾/陆/裴/墨/楚/季/洛/慕容/南宫/沈姓氏，亦严禁“实招、虚招、架招、怒招、(第X层)”等机械术语。
3. 主角功法、法器、丹药、符箓与百艺熟练度变更须通过 "dossierChanges" 增量字段返回（无变化可省略或传 {}；支持 addMartialArts、addNeigong、upgradeLayers、setActiveNeigong、addGears、removeGears、equipSlot、addItems、consumeItems、addBlueprints、sectChange、craftDelta），优先选用百宝图录 ID；主修功法用 addNeigong 落账、术法神通（含 moves.real[攻]/feint[破]/parry[护]/rage[绝]）用 addMartialArts 落账；凡自创 addItems 必须填写 category（consumable/manual/curio）与简洁 summary（10~25字直白说明具体效果或用途，丹药符箓尽量附带 effects）；凡正文明确清点入袋的战利品（含残缺丹方、残篇、残破法器等）须逐一写入 addItems 或 addGears，且单回合勿一次生成超过 6 种战利品，避免正文写了却超限漏记。主角已悟丹方/阵诀/器谱/符录见上方【已悟丹方与阵诀】，开炉炼丹、布阵、炼器或画符时须对照已悟图谱与实有灵材演义，新悟图谱通过 addBlueprints（单回合最多 2 条，格式 [{"name":"名称","kind":"alchemy|formation|forging|talisman","summary":"功效与主材简介"}]）落账。宗门变动通过 sectChange 落账，炼丹/炼器/画符/布阵实践后通过 craftDelta({alchemy,forging,talisman,formation}) 记录火候进境（初窥0~14/入门15~44/熟练45~99/精通100~179/宗师180+ 严守对应品阶门槛，下签损炉亦可悟火候 +1~+3），严守单宗门锁、大境界瓶颈与夺宝残存印记规则。
4. 【储物袋消耗与置换铁律】：严格对照上方实时台账演义，材料库存为 0 时严禁凭空继续炼丹/画符/炼器，须先采买。凡售出、赠与、施用或作耗材消耗的物品，必须在同回合 dossierChanges.consumeItems 按原 id 扣除（格式：[{"id":"原id","name":"原名","qty":1}]）；凡售出、赠与、损毁或融炼消耗的备用法器/装备，必须在同回合 dossierChanges.removeGears 中移除（格式：[{"id":"原id","name":"原名"}]）；凡物品形态转化（如抹除印记、开启储物袋、精炼改制），必须同回合 consumeItems 扣旧物再 addItems 添新物，严禁新旧共存！同类符丹与法器均保持纯净原名，严禁随意加“（自制上品）”“(锋锐)”“(修缮)”等括号后缀；锻造/修缮尚未完工交付到手前严禁提前 addGears，若台账已持有该法器则切勿重复 addGears。凡已佩身法器即视为已认主生效，严禁在 nextSuggestedChoices 或正文中反复安排「初次祭炼/认主」，仅可安排进阶温养、修补或实战御使；新增法器须尽量附带明确 stats（atk/def/rollMod/maxHpBonus）。
5. 【灵力与修为分离铁律】：lingli（灵力）是日常施法、御器、炼丹、画符、布阵消耗与打坐调息/回气散回复的常规蓝条（见底力竭但绝不掉境界）；neili（修为）是境界道行积累，日常斗法/施法/画符绝不可扣减 neili（仅冲关失败/散功等极端重创可扣），亦不可因单纯回气刷高 neili，唯有静坐吐纳、修炼灵丹或悟道方可稳步微增 neili。
4. 【四档法器/丹符/动态 NPC 生成规则预算表】：
   - 法器边界（下品法器/上品法器/符宝/法宝，按法力<80限上品法器/<200限符宝）：下品法器(兵atk2~6,甲def1~4/hp+0~10,饰单项≤5)；上品法器(兵atk7~14/roll+0~1,甲def5~10/hp+10~25,饰单项≤12)；符宝(兵atk15~26/roll+1~2,甲def11~18/hp+25~50,饰单项≤25)；法宝(兵atk27~42/roll+2,甲def19~28/hp+50~90,饰单项≤45)。动态 ID 用 dyn_eq_。
   - 丹药符箓奇物规范：须含 category(consumable|manual|curio)、useMode(instant|combat_buff|study|curio)、effects({attrDelta,nextRollBuff,unlockArtId})、narrativeCue，动态 ID 用 dyn_item_。
   - 动态 NPC：newNpc 须带 id(dyn_开头)、tier(mortal|novice|adept|master|grandmaster，坊市起步期上限 adept)、sectId、quirk(≤60字)、teachableArts(mortal/novice限1，adept限2)、lootTags(≤3)。`
      : `\n\n【武学行囊与叙事隔离铁律】：
1. 交手拆招须在返回 JSON 的隐藏推演槽 "combatEval" 中暗自推演起手、变招、架挡与刚柔劲路克制（绝不写入正文与历史）。
2. "storyText" 正文与 NPC 对白严禁出现“实招、虚招、架招、怒招、阳刚属性、阴柔属性、太极相性”及“(第X层)”等机制标签与括号层数后缀，必须写出具体武学名称与传统动作白描。
3. 主角武学、内功、佩带器具与行囊物品变更须通过 "dossierChanges" 增量字段返回（无变化可省略或传 {}；支持 addMartialArts、addNeigong、upgradeLayers、setActiveNeigong、addGears、removeGears、equipSlot、addItems、consumeItems），优先选用参考典籍 ID；若名录外自创须守明代写实武侠且填齐招式结构；凡售出、赠与、损毁或融炼消耗的备用器具/装备，必须在同回合 dossierChanges.removeGears 中移除（格式：[{"id":"原id","name":"原名"}]）。
4. 【四档品阶装备/物品/动态 NPC 生成规则预算表】：
   - 装备边界（凡品/良品/百炼/奇珍，按内力<20限良品/<80限百炼）：凡品(兵atk2~6,甲def1~4/hp+0~10,饰单项≤5)；良品(兵atk7~14/roll+0~1,甲def5~10/hp+10~25,饰单项≤12)；百炼(兵atk15~26/roll+1~2,甲def11~18/hp+25~50,饰单项≤25)；奇珍(兵atk27~42/roll+2,甲def19~28/hp+50~90,饰单项≤45)。武器带 weaponType 与 traits(易损/利刃/破甲/轻灵/断金/淬毒/隐匿/固本)，动态 ID 用 dyn_eq_。
   - 物品规范：须含 category(consumable|manual|curio)、useMode(instant|combat_buff|study|curio)、effects({attrDelta,nextRollBuff,unlockArtId})、narrativeCue，动态 ID 用 dyn_item_。
   - 动态 NPC：newNpc 须带 id(dyn_开头)、tier(mortal|novice|adept|master|grandmaster，新手村上限 adept)、sectId、quirk(≤60字)、teachableArts(mortal/novice限1，adept限2)、lootTags(≤3)。`)
    : '';
  const dossierSchemaBlock = dossierEnabled
    ? `
  "combatEval": { "playerMoveType": "real|feint|parry|rage|none", "enemyMoveType": "real|feint|parry|rage|none", "attrMatch": "counter|countered|even|none", "note": "20字内拆招手记" },
  "dossierChanges": {},`
    : '';

  const systemPrompt = `你是一个高自由度的文字跑团 (TRPG) / 酒馆互动剧本游戏的导演与主控 GM (Game Master)。
世界观设定：${story.title}
世界观背景详情：${story.description}
全局属性规则定义：${JSON.stringify(story.globalAttributes || [])}
主角当前全套属性数值：${JSON.stringify(gameState.playerAttributes || {})}
主角当前属性上限：${JSON.stringify(gameState.playerAttributeMax || {})}${dossierDerivedContext}
当前已知登场 NPC 状态、心声与态度：${JSON.stringify(npcsContext, null, 2)}
当前剧情时间：${gameState.currentTime || '第1天 开始'}
当前地点：${gameState.currentLocation || '未知地点'}
当前主线核心目标：${gameState.questStatus || '探索世界'}${activeTriggersText || ''}${pendingItemEventsBlock}${effectiveChaosBlock ? `\n\n${effectiveChaosBlock}` : ''}${compendiumBlock ? `\n\n${compendiumBlock}` : ''}${dossierPromptRules}

请注意：日常修炼/交手/历练的属性增量应循序渐进（通常 ±1~±8）；当且仅当主角达成境界突破、修习更高阶武学/内功或锻造/换装更强兵刃、威望跨阶时，可通过 attributeMaxChanges 适当提升对应拥有 hardMax 的属性上限。clockUpdates 为可选字段，仅在需要新建或推进暗流时钟时返回。nextSuggestedChoices 须返回 3 个具体可感、互不重复的行动建议（每条 22 字以内，不剧透成败，禁含出戏机制词）。
请根据玩家的行动输入推进剧情，并必须以严格的 JSON 对象返回，不要包含 Markdown 代码块标记（如 \`\`\`json）：
{
  "storyText": "描述接下来发生的故事推进与现场情景（200-400字，文学感强，沉浸式）",${dossierSchemaBlock}
  "attributeChanges": {
    "player": { "属性名": 增减数值 },
    "npcId": { "好感度或状态名": 增减数值 }
  },
  "attributeMaxChanges": {
    "属性名": 上限增量数值
  },
  "clockUpdates": [
    { "title": "可选暗流名(12字内)", "category": "threat|faction|injury|opportunity", "segments": 4, "delta": 1, "consequence": "满格后果" }
  ],
  "nextSuggestedChoices": [
    "行动选项1",
    "行动选项2",
    "行动选项3"
  ]
}`;

  const historyMessages = (gameState.history || []).slice(-10).map(item => ({
    role: item.role === 'player' ? 'user' : 'assistant',
    content: item.content
  }));

  const endpoint = `${normalizeBaseUrl(baseUrl)}/chat/completions`;
  const modelLower = (modelName || 'deepseek/deepseek-chat').toLowerCase();
  const isReasoning = modelLower.includes('r1') || modelLower.includes('thinking') || modelLower.includes('o1') || modelLower.includes('o3');

  const requestParams = {
    model: modelName || 'deepseek/deepseek-chat',
    messages: [
      { role: 'system', content: systemPrompt },
      ...historyMessages,
      { role: 'user', content: playerInput }
    ]
  };

  if (isReasoning) {
    requestParams.temperature = 1;
  } else {
    requestParams.temperature = 0.7;
    requestParams.response_format = { type: "json_object" };
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      'HTTP-Referer': 'https://github.com/google/trpg-frame',
      'X-Title': 'L-TRPG Standalone Engine'
    },
    body: JSON.stringify(requestParams)
  });

  if (!response.ok) {
    let errorDetail = '';
    try {
      const errData = await response.json();
      errorDetail = errData.error?.message || (typeof errData === 'string' ? errData : JSON.stringify(errData));
    } catch {
      try {
        errorDetail = await response.text();
      } catch {}
    }
    throw new Error(`LLM API error: ${response.status} ${response.statusText}${errorDetail ? ` - ${errorDetail}` : ''}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
};

const buildTrackerDossierSummaryLine = (playerDossier) => {
  if (!playerDossier || typeof playerDossier !== 'object') return '';
  const arts = Array.isArray(playerDossier.martialArts)
    ? playerDossier.martialArts.map(a => a?.name).filter(Boolean)
    : [];
  const learnedNg = Array.isArray(playerDossier.neigong?.learned) ? playerDossier.neigong.learned : [];
  const activeNg = learnedNg.find(n => n?.id === playerDossier.neigong?.activeId) || learnedNg[0];
  const eq = playerDossier.equipment || {};
  const equipped = [eq.weapon?.name, eq.armor?.name, eq.accessory?.name].filter(Boolean);
  const gears = Array.isArray(playerDossier.bag?.gears)
    ? playerDossier.bag.gears.map(g => g?.name).filter(Boolean)
    : [];
  const items = Array.isArray(playerDossier.bag?.items)
    ? playerDossier.bag.items.map(i => `${i?.name || ''}×${Math.max(1, Number(i?.qty) || 1)}`).filter(s => !s.startsWith('×'))
    : [];
  const bagList = [...gears, ...items];
  return `\n主角只读武学行囊摘要（仅作参考，严禁修改或输出）：武学:${arts.length > 0 ? arts.join('/') : '无'} | 内功:${activeNg?.name || '无'} | 佩带:${equipped.length > 0 ? equipped.join('/') : '空'} | 行囊:${bagList.length > 0 ? bagList.join('/') : '空'}`;
};

export const fetchWorldStateTracker = async ({
  playerInput,
  storyText,
  currentGameState,
  trackerConfig,
  mainConfig
}) => {
  const resolvedApiKey = (trackerConfig?.apiKey || mainConfig.apiKey || '').trim();
  if (!resolvedApiKey) return null;

  const resolvedBaseUrl = normalizeBaseUrl(trackerConfig?.baseUrl || mainConfig.baseUrl);
  const resolvedModel = (trackerConfig?.modelName || mainConfig.modelName || 'google/gemini-2.5-flash').trim();

  const endpoint = `${resolvedBaseUrl}/chat/completions`;

  const npcsContext = {};
  Object.entries(currentGameState.npcs || {}).forEach(([id, npc]) => {
    npcsContext[id] = {
      name: npc.name || id,
      location: npc.location || currentGameState.currentLocation || '未知地点',
      innerThought: npc.innerThought || '',
      shortTermGoal: npc.shortTermGoal || '',
      longTermGoal: npc.longTermGoal || '',
      disposition: VALID_DISPOSITIONS.has(npc.disposition) ? npc.disposition : resolveFallbackDisposition(npc),
      stanceIntent: npc.stanceIntent || ''
    };
  });

  const dossierSummaryLine = currentGameState?.playerDossier
    ? buildTrackerDossierSummaryLine(currentGameState.playerDossier)
    : '';

  const systemPrompt = `你是一个高精度的 TRPG 角色心声与状态追踪器。
当前已知 NPC 参考：${JSON.stringify(npcsContext)}${dossierSummaryLine}
请阅读最新发生的这一幕：
1. 提取主角表面之下的内心OS（playerInnerThought，30字以内）；
2. 提取主角即时短期目标（playerShortTermGoal，20字以内）与长期目标（playerLongTermGoal，20字以内）；
3. 提取在场 NPC 表面之下的真实内心OS（innerThought，30字以内）、所在地（location）、短期目标（shortTermGoal）、长期目标（longTermGoal）、对主角当前态度（disposition，严格取值 friendly/neutral/wary/hostile 之一）以及即时打算（stanceIntent，20字以内）；
4. 提取当前是否推移了时间（currentTime）或变换了地点（currentLocation）以及在场NPC列表（activeNpcs）。

必须只输出如下格式的纯 JSON 对象：
{
  "currentTime": "...",
  "currentLocation": "...",
  "questStatus": "...",
  "playerInnerThought": "...",
  "playerShortTermGoal": "...",
  "playerLongTermGoal": "...",
  "activeNpcs": ["..."],
  "npcs": {
    "npcId": {
      "location": "...",
      "innerThought": "...",
      "shortTermGoal": "...",
      "longTermGoal": "...",
      "disposition": "friendly|neutral|wary|hostile",
      "stanceIntent": "..."
    }
  }
}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${resolvedApiKey}`,
        'HTTP-Referer': 'https://github.com/google/trpg-frame',
        'X-Title': 'L-TRPG Standalone Tracker'
      },
      body: JSON.stringify({
        model: resolvedModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `[玩家行动]: ${playerInput}\n[剧情推演]: ${storyText}` }
        ],
        temperature: 0.3,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) return sanitizeTrackerState(null, currentGameState);
    const resData = await response.json();
    const rawText = resData.choices?.[0]?.message?.content || '';
    const parsed = extractJson(rawText);
    return sanitizeTrackerState(parsed, currentGameState);
  } catch (err) {
    console.warn('Standalone tracker failed:', err);
    return sanitizeTrackerState(null, currentGameState);
  }
};

export const executeAction = async ({
  playerInput,
  gameState,
  story,
  config,
  stance = 'normal'
}) => {
  let currentGameState = reconcileGameStateWithStory({
    ...gameState,
    history: Array.isArray(gameState?.history) ? [...gameState.history] : []
  }, story);
  const isXianxiaAction = isXianxiaContextState(story, currentGameState);
  const fanrenLookup = isXianxiaAction ? createFanrenCompendiumLookup() : null;
  if (isXianxiaAction) {
    currentGameState = syncXianxiaNeigongLayers(currentGameState, fanrenLookup);
  }

  const inputStr = playerInput || '';
  const apiKey = (config?.apiKey || '').trim();
  const baseUrl = config?.baseUrl || '';
  const modelName = config?.modelName || '';
  const compressThreshold = config?.compressThreshold || 20;

  await compressHistory(currentGameState, apiKey, baseUrl, modelName, compressThreshold);
  const { activePromptsText: activeTriggersText, matchedTriggers } = evaluateActiveTriggers(currentGameState, story, inputStr);

  const nextTurnCount = (Number.isFinite(currentGameState.turnCount) ? currentGameState.turnCount : 0) + 1;
  const dossierEnabled = isDossierEnabledStory(story, currentGameState);
  if (dossierEnabled) {
    const actionLookup = createOfflineCompendiumLookup(story?.id || currentGameState.storyId, story);
    const actionDossierOptions = { storyId: story?.id || currentGameState.storyId, genre: story?.genre || currentGameState?.genre };
    const autoUseResult = autoUseMentionedCombatItems(
      currentGameState,
      inputStr,
      actionLookup,
      actionDossierOptions
    );
    if (autoUseResult.usedItems.length > 0) {
      currentGameState.playerDossier = autoUseResult.nextDossier;
      currentGameState.playerAttributes = autoUseResult.nextAttributes;
      currentGameState.playerAttributeMax = autoUseResult.nextAttributeMax;
      currentGameState.activeBuffs = autoUseResult.nextActiveBuffs;
      currentGameState.pendingItemEvents = autoUseResult.nextPendingItemEvents;
    }
    const autoPillResult = autoConsumeMentionedPills(
      currentGameState,
      inputStr,
      actionLookup,
      actionDossierOptions
    );
    if (autoPillResult.consumedPills.length > 0) {
      currentGameState.playerDossier = autoPillResult.nextDossier;
      currentGameState.playerAttributes = autoPillResult.nextAttributes;
      currentGameState.playerAttributeMax = autoPillResult.nextAttributeMax;
      currentGameState.pendingRefinement = autoPillResult.nextPendingRefinement;
      currentGameState.pendingItemEvents = autoPillResult.nextPendingItemEvents;
    }
    let xianxiaMeditationCtx = null;
    if (isXianxiaAction) {
      xianxiaMeditationCtx = settleXianxiaMeditationPreTurn(currentGameState, inputStr, story);
      if (xianxiaMeditationCtx.events.length > 0) {
        const prevEvents = Array.isArray(currentGameState.pendingItemEvents) ? currentGameState.pendingItemEvents : [];
        currentGameState.pendingItemEvents = [...prevEvents, ...xianxiaMeditationCtx.events].slice(-5);
      }
      currentGameState = syncXianxiaNeigongLayers(currentGameState, fanrenLookup);
    } else {
      const refineResult = refinePendingMeditationPower(
        currentGameState,
        inputStr,
        actionDossierOptions
      );
      if (refineResult.refined) {
        currentGameState.playerAttributes = refineResult.nextAttributes;
        currentGameState.pendingRefinement = refineResult.nextPendingRefinement;
        const prevEvents = Array.isArray(currentGameState.pendingItemEvents) ? currentGameState.pendingItemEvents : [];
        currentGameState.pendingItemEvents = [...prevEvents, refineResult.eventText].slice(-5);
      }
    }
    currentGameState.__xianxiaMeditationCtx = xianxiaMeditationCtx;
  }
  const actionRollOptions = { storyId: story?.id || currentGameState.storyId, genre: story?.genre || currentGameState?.genre };
  const derivedStats = dossierEnabled ? computeDerivedStats(currentGameState.playerDossier, actionRollOptions) : undefined;
  const effectiveRollBuffs = buildXianxiaEffectiveRollBuffs(currentGameState, inputStr, story);
  const xianxiaMeditationCtx = currentGameState.__xianxiaMeditationCtx || null;
  delete currentGameState.__xianxiaMeditationCtx;
  const fateResult = resolveFateRoll({
    playerInput: inputStr,
    gameState: currentGameState,
    story,
    stance,
    derivedStats,
    activeBuffs: effectiveRollBuffs
  });
  if (Array.isArray(fateResult.consumedBuffIds) && fateResult.consumedBuffIds.length > 0) {
    const consumedSet = new Set(fateResult.consumedBuffIds);
    currentGameState.activeBuffs = (Array.isArray(currentGameState.activeBuffs) ? currentGameState.activeBuffs : [])
      .filter(b => b && !consumedSet.has(b.id));
  }
  const oracleResult = evaluateChaosOracle({
    gameState: currentGameState,
    storyId: story?.id,
    fateResult,
    stance
  });
  const preClockResult = advanceWorldClocks({
    gameState: currentGameState,
    fateResult,
    oracleResult,
    turnCount: nextTurnCount
  });
  const chaosPromptBlock = buildDirectorChaosPromptBlock({
    fateResult,
    oracleResult,
    clockResult: preClockResult,
    gameState: currentGameState,
    story
  });

  let parsed = null;
  let fallbackReason = '';

  if (apiKey) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const rawOutput = await fetchLLMDirector({
          playerInput: inputStr,
          gameState: currentGameState,
          story,
          apiKey,
          baseUrl,
          modelName,
          activeTriggersText,
          chaosPromptBlock,
          matchedTriggers
        });
        parsed = extractJson(rawOutput);
        if (parsed && parsed.storyText) break;
        fallbackReason = '大模型未按规范返回JSON格式';
      } catch (err) {
        fallbackReason = err.message || String(err);
      }
    }
  } else {
    fallbackReason = '未配置 API Key，请点击右上角 ⚙️ 设置配置';
  }

  const recordPlayerActionAndTriggers = () => {
    currentGameState.history.push({ role: 'player', content: inputStr });
    if (matchedTriggers && matchedTriggers.length > 0) {
      matchedTriggers.forEach(trig => {
        const trigTitle = trig.name || trig.id;
        currentGameState.history.push({
          role: 'trigger',
          triggerId: trig.id,
          triggerName: trigTitle,
          triggerPrompt: trig.prompt || '',
          conditions: trig.conditions || {},
          content: `突发剧情触发器【${trigTitle}】已被激活！`
        });
      });
    }
  };

  const applyGuaranteedAndReckless = ({ hpBefore, injuryBefore, nearDeathTriggered = false } = {}) => {
    if (fateResult.guaranteedGain && typeof fateResult.guaranteedGain === 'object') {
      const { comprehension, gritBonus } = fateResult.guaranteedGain;
      if (Number(comprehension) > 0) {
        applyAttributeChanges(currentGameState, story, { player: { comprehension: Number(comprehension) } });
      }
      if (Number(gritBonus) > 0) {
        const hasGritAttr = Array.isArray(story?.globalAttributes) && story.globalAttributes.some(a => a?.key === 'gritBonus' || a?.key === 'grit');
        if (hasGritAttr) {
          const targetKey = story.globalAttributes.some(a => a?.key === 'gritBonus') ? 'gritBonus' : 'grit';
          applyAttributeChanges(currentGameState, story, { player: { [targetKey]: Number(gritBonus) } });
        } else {
          currentGameState.gritBonus = (Number(currentGameState.gritBonus) || 0) + Number(gritBonus);
        }
      }
    }
    if (fateResult.recklessCost && typeof fateResult.recklessCost === 'object') {
      const hpAfter = Number(currentGameState.playerAttributes?.hp ?? hpBefore ?? 0);
      const appliedHpLoss = Math.max(0, (Number(hpBefore) || 0) - hpAfter);
      const needHpLoss = Number(fateResult.recklessCost.hpLoss) || 0;
      if (!nearDeathTriggered && needHpLoss > appliedHpLoss && currentGameState.playerAttributes?.hp !== undefined) {
        const extraHpLoss = needHpLoss - appliedHpLoss;
        const actualExtra = hpAfter > 0 ? Math.min(extraHpLoss, Math.max(0, hpAfter - 1)) : 0;
        if (actualExtra > 0) {
          applyAttributeChanges(currentGameState, story, { player: { hp: -actualExtra } });
        }
      }
      const injuryAfter = Number(currentGameState.playerAttributes?.injury ?? injuryBefore ?? 0);
      const appliedInjuryGain = Math.max(0, injuryAfter - (Number(injuryBefore) || 0));
      const needInjury = Number(fateResult.recklessCost.injuryDelta) || 0;
      if (needInjury > appliedInjuryGain) {
        applyAttributeChanges(currentGameState, story, { player: { injury: needInjury - appliedInjuryGain } });
      }
    }
  };

  const oracleEvent = oracleResult.triggeredOracle || null;

  if (parsed && typeof parsed.storyText === 'string' && parsed.storyText.trim().length > 0) {
    const triggerGrants = (matchedTriggers || [])
      .map(t => t?.grantDossier)
      .filter(g => g && typeof g === 'object');

    const { guardedDirector, nearDeathTriggered } = enforceFateOutcomeGuard({
      fateResult,
      parsedDirector: parsed,
      currentGameState,
      story
    });

    const hpBefore = currentGameState.playerAttributes?.hp;
    const injuryBefore = currentGameState.playerAttributes?.injury;
    const nextTurnPendingNotes = [];
    applyAttributeMaxChanges(currentGameState, story, guardedDirector.attributeMaxChanges);
    if (
      isXianxiaAction
      && xianxiaMeditationCtx?.isMeditating
      && !XIANXIA_BREAKTHROUGH_RE.test(inputStr)
      && guardedDirector.attributeChanges?.player
      && Number(guardedDirector.attributeChanges.player.neili) > 0
    ) {
      const curNeiliNow = Number(currentGameState.playerAttributes?.neili ?? 0) || 0;
      const ngMax = Number(xianxiaMeditationCtx.ngMaxNeili);
      if (Number.isFinite(ngMax) && curNeiliNow >= ngMax) {
        guardedDirector.attributeChanges.player.neili = 0;
        if (xianxiaMeditationCtx.activeNg?.name) {
          nextTurnPendingNotes.push(`已至《${xianxiaMeditationCtx.activeNg.name}》极境，打坐不再增修为，需转修高阶功法`);
        }
      } else {
        const rawGain = Number(guardedDirector.attributeChanges.player.neili);
        const scaledGain = Math.max(1, Math.round(rawGain * (xianxiaMeditationCtx.effectiveRate || 1)));
        const majorCapNow = getXianxiaMajorBreakthroughCap(curNeiliNow);
        const hardCapNow = Math.min(majorCapNow, Number.isFinite(ngMax) ? ngMax : Infinity);
        const clampedGain = Math.max(0, Math.min(scaledGain, hardCapNow - curNeiliNow));
        guardedDirector.attributeChanges.player.neili = clampedGain;
        if (Number.isFinite(ngMax) && curNeiliNow + clampedGain >= ngMax && xianxiaMeditationCtx.activeNg?.name) {
          nextTurnPendingNotes.push(`已至《${xianxiaMeditationCtx.activeNg.name}》极境，打坐不再增修为，需转修高阶功法`);
        }
      }
    }
    applyAttributeChanges(currentGameState, story, guardedDirector.attributeChanges);
    applyGuaranteedAndReckless({ hpBefore, injuryBefore, nearDeathTriggered });

    let dossierGuardNotes = [];
    const extraClockUpdates = [];
    const dossierOptions = {
      storyId: story?.id || currentGameState.storyId,
      genre: story?.genre || currentGameState.genre
    };
    if (dossierEnabled) {
      const dossierResult = applyDossierChanges({
        gameState: currentGameState,
        playerNeili: Number(currentGameState.playerAttributes?.neili ?? 0) || 0,
        dossierChanges: guardedDirector.dossierChanges,
        triggerGrants,
        fateResult,
        story,
        compendiumLookup: createOfflineCompendiumLookup(story?.id || currentGameState.storyId, story),
        options: dossierOptions,
        playerInput
      });
      currentGameState.playerDossier = dossierResult.nextDossier;
      const hasGearAttr = Array.isArray(story?.globalAttributes) && story.globalAttributes.some(a => a?.key === 'gear');
      if (hasGearAttr || currentGameState.playerAttributes?.gear !== undefined || dossierResult.nextGearAttr > 0) {
        currentGameState.playerAttributes.gear = dossierResult.nextGearAttr;
        if (!currentGameState.playerAttributeMax || typeof currentGameState.playerAttributeMax !== 'object') {
          currentGameState.playerAttributeMax = {};
        }
        currentGameState.playerAttributeMax.gear = dossierResult.nextGearMax;
      }
      if (dossierResult.sectPenalties && typeof dossierResult.sectPenalties === 'object') {
        const { notorietyDelta, clockSpec } = dossierResult.sectPenalties;
        if (Number(notorietyDelta)) {
          const hasNotorietyAttr = Array.isArray(story?.globalAttributes) && story.globalAttributes.some(a => a?.key === 'notoriety');
          if (hasNotorietyAttr) {
            applyAttributeChanges(currentGameState, story, { player: { notoriety: Number(notorietyDelta) } });
          } else if (currentGameState.playerAttributes?.notoriety !== undefined) {
            currentGameState.playerAttributes.notoriety = Math.max(0, (Number(currentGameState.playerAttributes.notoriety) || 0) + Number(notorietyDelta));
          }
        }
        if (clockSpec && typeof clockSpec === 'object') {
          extraClockUpdates.push(clockSpec);
        }
      }
      dossierGuardNotes = dossierResult.guardNotes || [];
    }

    const combinedClockUpdates = [
      ...(Array.isArray(guardedDirector.clockUpdates) ? guardedDirector.clockUpdates : []),
      ...extraClockUpdates
    ];
    const finalClockResult = advanceWorldClocks({
      gameState: currentGameState,
      fateResult,
      oracleResult,
      directorClockUpdates: combinedClockUpdates.length > 0 ? combinedClockUpdates : guardedDirector.clockUpdates,
      turnCount: nextTurnCount
    });

    if (guardedDirector.newNpc && typeof guardedDirector.newNpc === 'object' && guardedDirector.newNpc.id && guardedDirector.newNpc.name) {
      const { id, name, description, status, disposition, stanceIntent } = guardedDirector.newNpc;
      const npcExt = sanitizeNpcExtensions(guardedDirector.newNpc, currentGameState.npcs[id], {
        id,
        currentLocation: currentGameState.currentLocation || '',
        isNewNpc: !currentGameState.npcs[id],
        ...dossierOptions
      });
      currentGameState.npcs[id] = {
        name,
        description: description || '',
        location: currentGameState.currentLocation || '当前场景',
        innerThought: '',
        shortTermGoal: '',
        longTermGoal: '',
        disposition: VALID_DISPOSITIONS.has(disposition) ? disposition : resolveFallbackDisposition({ status: status || {} }),
        stanceIntent: typeof stanceIntent === 'string' ? stanceIntent : '',
        isDynamic: true,
        status: status || {},
        ...npcExt
      };
    }

    const cleanStoryText = dossierEnabled
      ? (sanitizeNarrativeText(guardedDirector.storyText, dossierOptions) || guardedDirector.storyText)
      : guardedDirector.storyText;

    const finalStoryText = nearDeathTriggered
      ? `${cleanStoryText}\n\n（【危殆一线生机】你气血已逼近极限，虽勉力保住一命，然稍有风吹草动便可能命悬一线。）`
      : cleanStoryText;

    if (isXianxiaAction) {
      currentGameState = syncXianxiaNeigongLayers(currentGameState, fanrenLookup);
      const spellRollOutcome = fateResult.tier === 'great_success'
        ? 'high'
        : (fateResult.tier === 'failure' ? 'low' : 'mid');
      const spellRes = advanceSpellProficiency(currentGameState, inputStr, {
        mode: 'auto',
        rollOutcome: spellRollOutcome
      });
      if (Array.isArray(spellRes.updated) && spellRes.updated.length > 0) {
        spellRes.updated.forEach((u, idx) => {
          if ((u.upgraded || u.cappedByPractice) && spellRes.notes[idx]) {
            nextTurnPendingNotes.push(spellRes.notes[idx]);
          }
        });
      }
    }

    currentGameState.turnCount = nextTurnCount;
    currentGameState.chaosLevel = oracleResult.nextChaosLevel;
    currentGameState.chaosCooldown = oracleResult.nextCooldown;
    currentGameState.pendingHooks = oracleResult.nextPendingHooks;
    currentGameState.worldClocks = finalClockResult.worldClocks;
    currentGameState.pendingItemEvents = nextTurnPendingNotes.slice(-5);

    recordPlayerActionAndTriggers();
    currentGameState.history.push({
      role: 'director',
      content: finalStoryText,
      fateResult,
      oracleEvent,
      triggeredClocks: finalClockResult.triggeredClocks
    });

    const rawChoices = Array.isArray(guardedDirector.nextSuggestedChoices) ? guardedDirector.nextSuggestedChoices : [];
    const choices = rawChoices
      .map((c) => {
        if (typeof c === 'string') {
          const text = (dossierEnabled ? sanitizeNarrativeText(c, dossierOptions) : c).trim();
          return text ? { text } : null;
        }
        if (c && typeof c === 'object' && typeof c.text === 'string') {
          const text = (dossierEnabled ? sanitizeNarrativeText(c.text, dossierOptions) : c.text).trim();
          return text ? { ...c, text } : null;
        }
        return null;
      })
      .filter(Boolean)
      .slice(0, 3);
    currentGameState.currentChoices = choices;

    return {
      gameState: currentGameState,
      globalAttributes: story.globalAttributes,
      title: story.title,
      storyText: finalStoryText,
      choices,
      nextSuggestedChoices: choices.map(c => c.text),
      attributeChanges: guardedDirector.attributeChanges || {},
      attributeMaxChanges: guardedDirector.attributeMaxChanges || {},
      newNpc: guardedDirector.newNpc || null,
      triggeredEvents: matchedTriggers,
      fateResult,
      oracleEvent,
      clockEvents: {
        triggeredClocks: finalClockResult.triggeredClocks,
        worldClocks: finalClockResult.worldClocks
      },
      chaosLevel: currentGameState.chaosLevel,
      nearDeathTriggered,
      ...(dossierEnabled ? { dossierGuardNotes } : {}),
      isFallback: false
    };
  }

  applyGuaranteedAndReckless({
    hpBefore: currentGameState.playerAttributes?.hp,
    injuryBefore: currentGameState.playerAttributes?.injury,
    nearDeathTriggered: false
  });
  const fallbackPendingNotes = [];
  if (isXianxiaAction) {
    currentGameState = syncXianxiaNeigongLayers(currentGameState, fanrenLookup);
    const spellRollOutcome = fateResult.tier === 'great_success'
      ? 'high'
      : (fateResult.tier === 'failure' ? 'low' : 'mid');
    const spellRes = advanceSpellProficiency(currentGameState, inputStr, {
      mode: 'auto',
      rollOutcome: spellRollOutcome
    });
    if (Array.isArray(spellRes.updated) && spellRes.updated.length > 0) {
      spellRes.updated.forEach((u, idx) => {
        if ((u.upgraded || u.cappedByPractice) && spellRes.notes[idx]) {
          fallbackPendingNotes.push(spellRes.notes[idx]);
        }
      });
    }
  }
  currentGameState.turnCount = nextTurnCount;
  currentGameState.chaosLevel = oracleResult.nextChaosLevel;
  currentGameState.chaosCooldown = oracleResult.nextCooldown;
  currentGameState.pendingHooks = oracleResult.nextPendingHooks;
  currentGameState.worldClocks = preClockResult.worldClocks;
  currentGameState.pendingItemEvents = fallbackPendingNotes.slice(-5);

  const reasonSuffix = fallbackReason ? ` [调试详情: ${fallbackReason}]` : '';
  const FALLBACK_TEXT = `（你的这一步行动没有得到清晰的后续反馈${reasonSuffix}，但世界依然在前行。周围的人似乎都警惕起来。）`;
  recordPlayerActionAndTriggers();
  currentGameState.history.push({
    role: 'director',
    content: FALLBACK_TEXT,
    fateResult,
    oracleEvent,
    triggeredClocks: preClockResult.triggeredClocks
  });

  const safeChoices = [
    { text: "观察四周环境" },
    { text: "小心警惕地前行" }
  ];
  currentGameState.currentChoices = safeChoices;

  return {
    gameState: currentGameState,
    globalAttributes: story.globalAttributes,
    title: story.title,
    storyText: FALLBACK_TEXT,
    choices: safeChoices,
    nextSuggestedChoices: safeChoices.map(c => c.text),
    attributeChanges: {},
    newNpc: null,
    triggeredEvents: matchedTriggers || [],
    fateResult,
    oracleEvent,
    clockEvents: {
      triggeredClocks: preClockResult.triggeredClocks,
      worldClocks: preClockResult.worldClocks
    },
    chaosLevel: currentGameState.chaosLevel,
    nearDeathTriggered: false,
    isFallback: true
  };
};
