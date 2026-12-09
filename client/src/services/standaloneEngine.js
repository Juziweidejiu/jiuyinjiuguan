import { DEFAULT_STORIES } from '../data/defaultStories';
import {
  reconcileGameStateWithStory,
  sanitizeTrackerState,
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
  getXianxiaMajorBreakthroughCap,
  sanitizeNarrativeText,
  computeDerivedStats,
  useDossierItem as resolveDossierItemUse,
  discardDossierItem,
  autoUseMentionedCombatItems,
  autoConsumeMentionedPills,
  refinePendingMeditationPower,
  syncXianxiaNeigongLayers,
  previewNeigongRespec,
  respecActiveNeigong,
  advanceSpellProficiency,
  normalizeName,
  hasBlacklistedTerm,
  deployAbodeFormation,
  plantAbodeHerb,
  harvestAbodeHerb,
  advanceAbodeTurn,
  getAbodeDefenseProfile
} from '../utils/dossierEngine';
import { createCompendiumLookup } from '../utils/jiuyinCompendium';
import {
  createFanrenCompendiumLookup,
  FANREN_ARTS,
  FANREN_EQUIPMENT,
  FANREN_TALISMANS,
  FANREN_PILLS,
  FANREN_ARRAYS_AND_MATERIALS,
  FANREN_HERB_SEEDS
} from '../utils/fanrenCompendium';
import {
  normalizeLlmBaseUrl,
  isGoogleGeminiEndpoint,
  buildLlmHeaders,
  extractJson,
  compressHistory
} from '../../../shared/llmClient.js';
import { absorbSpiritStone, resolveInvokedBagGears } from '../../../shared/dossierEngine.js';
import {
  ensureNpcLoadout,
  deductNpcPouchItems,
  giftAssetToNpc,
  applyNarrativeNpcTransfers,
  diffRemovedBagAssets,
  consumePendingNpcGiftEvents
} from '../utils/npcPouch';
import {
  XIANXIA_BREAKTHROUGH_RE,
  isXianxiaStory,
  ensureXianxiaAbode,
  isPlayerAtAbode,
  hasWoodAffinity,
  mergeItemIntoDossierBag,
  applyAbodeChangesFromDossier,
  settleXianxiaMeditationPreTurn,
  buildXianxiaEffectiveRollBuffs,
  buildInitialGameState,
  applyAttributeChanges,
  evaluateActiveTriggers
} from '../../../shared/turnRules.js';
import {
  buildDirectorPromptPayload,
  buildTrackerPromptPayload
} from '../../../shared/prompts.js';
import {
  getStoryWorldMap,
  resolveLocationNode
} from '../../../shared/worldMap.js';
import {
  isMarketEnabledStory,
  sanitizeMarketState,
  advanceMarketTurn,
  buyMarketListing,
  sellDossierAsset,
  placeAuctionBid,
  passAuctionLot,
  consignAuctionLot,
  claimAuctionPayout,
  consumePendingMarketEvents
} from '../utils/marketEngine';

export {
  normalizeLlmBaseUrl as normalizeBaseUrl,
  extractJson,
  compressHistory,
  applyAttributeChanges,
  evaluateActiveTriggers,
  isPlayerAtAbode
};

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

export const absorbOfflineSpiritStone = (gameState, story = null, count = 1) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, error: '当前状态不可汲取灵石' };
  }
  const res = absorbSpiritStone(gameState, story, count);
  if (!res.ok) {
    return { ok: false, error: res.reason };
  }
  const prevEvents = Array.isArray(gameState.pendingItemEvents) ? gameState.pendingItemEvents : [];
  const nextPendingItemEvents = res.itemEvent
    ? [...prevEvents, res.itemEvent].slice(-5)
    : [...prevEvents].slice(-5);
  const nextGameState = {
    ...gameState,
    playerAttributes: {
      ...(gameState.playerAttributes || {}),
      silver: res.nextSilver,
      lingli: res.nextLingli
    },
    pendingItemEvents: nextPendingItemEvents
  };
  return {
    ok: true,
    gameState: nextGameState,
    spentSilver: res.spentSilver,
    gainedLingli: res.gainedLingli,
    nextLingli: res.nextLingli,
    maxLingli: res.maxLingli,
    nextSilver: res.nextSilver,
    itemEvent: res.itemEvent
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

const readStandaloneSaveForAbode = (storyId, payload = {}) => {
  if (payload && payload.gameState && typeof payload.gameState === 'object') {
    return {
      rawSave: null,
      hasWrapper: false,
      fromStorage: false,
      gameState: JSON.parse(JSON.stringify(payload.gameState))
    };
  }
  if (!storyId || typeof storyId !== 'string') return null;
  try {
    const rawStr = typeof localStorage !== 'undefined' ? localStorage.getItem(`trpg_save_${storyId}`) : null;
    if (!rawStr) return null;
    const rawSave = JSON.parse(rawStr);
    const hasWrapper = Boolean(rawSave && typeof rawSave === 'object' && rawSave.gameState && typeof rawSave.gameState === 'object');
    const gameState = hasWrapper ? rawSave.gameState : rawSave;
    if (!gameState || typeof gameState !== 'object') return null;
    return { rawSave, hasWrapper, fromStorage: true, gameState };
  } catch {
    return null;
  }
};

const persistStandaloneSaveForAbode = (storyId, ctx, gameState) => {
  if (!ctx?.fromStorage || !storyId || typeof localStorage === 'undefined') return;
  try {
    const nextPayload = ctx.hasWrapper
      ? { ...ctx.rawSave, gameState, playerAttributes: gameState.playerAttributes, savedAt: new Date().toISOString() }
      : gameState;
    localStorage.setItem(`trpg_save_${storyId}`, JSON.stringify(nextPayload));
  } catch {
    // Ignore storage quota errors in offline mode
  }
};

export const deployStandaloneAbodeFormation = (storyId, payload = {}) => {
  const { formationName, itemId, blueprintId, tier, role } = payload || {};
  const ctx = readStandaloneSaveForAbode(storyId, payload);
  if (!ctx) {
    return { ok: false, error: '未找到对应存档' };
  }
  const { gameState } = ctx;
  const story = payload?.story || (storyId ? getAvailableStories().find((s) => s.id === storyId) : null) || null;
  if (!isXianxiaStory(story, gameState)) {
    return { ok: false, error: '当前剧本未开启修仙洞府系统', gameState };
  }
  ensureXianxiaAbode(gameState, story);
  const dossierOptions = { storyId: story?.id || gameState?.storyId || storyId, genre: story?.genre || gameState?.genre };
  gameState.playerDossier = sanitizePlayerDossier(gameState.playerDossier, dossierOptions);
  if (!gameState.playerAttributes || typeof gameState.playerAttributes !== 'object') {
    gameState.playerAttributes = {};
  }

  let deployRes = null;
  if (typeof itemId === 'string' && itemId.trim()) {
    const targetItemId = itemId.trim();
    const bagItems = gameState.playerDossier.bag.items;
    const itemIdx = bagItems.findIndex((i) => i && i.id === targetItemId);
    if (itemIdx === -1) {
      return { ok: false, error: '储物袋中未找到该阵盘物品', gameState };
    }
    const item = bagItems[itemIdx];
    deployRes = deployAbodeFormation(gameState.abode, {
      id: `form_${item.id}`,
      name: (typeof formationName === 'string' && formationName.trim()) ? formationName.trim() : item.name,
      tier: tier ?? item.tier,
      role,
      summary: item.summary || ''
    });
    if (!deployRes.ok) {
      return { ok: false, error: deployRes.error || '布阵失败', gameState };
    }
    const curQty = Math.max(1, Number(item.qty) || 1);
    if (curQty > 1) {
      item.qty = curQty - 1;
    } else {
      bagItems.splice(itemIdx, 1);
    }
  } else if (typeof blueprintId === 'string' && blueprintId.trim()) {
    const targetBpId = blueprintId.trim();
    const blueprints = Array.isArray(gameState.playerDossier.blueprints) ? gameState.playerDossier.blueprints : [];
    const bp = blueprints.find((b) => b && b.id === targetBpId && b.kind === 'formation');
    if (!bp) {
      return { ok: false, error: '尚未参悟该阵诀图谱', gameState };
    }
    const curSilver = Number(gameState.playerAttributes.silver ?? 0) || 0;
    if (curSilver < 3) {
      return { ok: false, error: '灵石不足（布阵耗材需 3 下品灵石）', gameState };
    }
    deployRes = deployAbodeFormation(gameState.abode, {
      id: `form_${bp.id}`,
      name: (typeof formationName === 'string' && formationName.trim()) ? formationName.trim() : bp.name,
      tier,
      role,
      summary: bp.summary || ''
    });
    if (!deployRes.ok) {
      return { ok: false, error: deployRes.error || '布阵失败', gameState };
    }
    gameState.playerAttributes.silver = curSilver - 3;
  } else if (typeof formationName === 'string' && formationName.trim()) {
    const curSilver = Number(gameState.playerAttributes.silver ?? 0) || 0;
    if (curSilver < 3) {
      return { ok: false, error: '灵石不足（布阵耗材需 3 下品灵石）', gameState };
    }
    deployRes = deployAbodeFormation(gameState.abode, {
      name: formationName.trim(),
      tier: Number(tier) || 1,
      role
    });
    if (!deployRes.ok) {
      return { ok: false, error: deployRes.error || '布阵失败', gameState };
    }
    gameState.playerAttributes.silver = curSilver - 3;
  } else {
    return { ok: false, error: '请指定阵盘、阵诀或阵法名称', gameState };
  }

  gameState.abode = deployRes.abode;
  persistStandaloneSaveForAbode(storyId, ctx, gameState);
  return { ok: true, gameState, message: deployRes.message };
};

export const plantStandaloneAbodeHerb = (storyId, payload = {}) => {
  const { slotIndex, seedId } = payload || {};
  const ctx = readStandaloneSaveForAbode(storyId, payload);
  if (!ctx) {
    return { ok: false, error: '未找到对应存档' };
  }
  const { gameState } = ctx;
  const story = payload?.story || (storyId ? getAvailableStories().find((s) => s.id === storyId) : null) || null;
  if (!isXianxiaStory(story, gameState)) {
    return { ok: false, error: '当前剧本未开启修仙洞府系统', gameState };
  }
  ensureXianxiaAbode(gameState, story);
  const seed = FANREN_HERB_SEEDS.find((s) => s.id === seedId);
  if (!seed) {
    return { ok: false, error: '未找到该灵草种子', gameState };
  }
  if (seed.tier > gameState.abode.maxHerbTier) {
    return { ok: false, error: `当前洞府灵田最高仅能培育 ${gameState.abode.maxHerbTier} 阶灵草，无法栽种 ${seed.tier} 阶灵药`, gameState };
  }
  if (!gameState.playerAttributes || typeof gameState.playerAttributes !== 'object') {
    gameState.playerAttributes = {};
  }
  const curSilver = Number(gameState.playerAttributes.silver ?? 0) || 0;
  const seedCost = Math.max(0, Math.round(Number(seed.seedPrice) || 0));
  if (curSilver < seedCost) {
    return { ok: false, error: `灵石不足（购种需 ${seedCost} 下品灵石）`, gameState };
  }
  const woodAffinity = hasWoodAffinity(gameState, story);
  const plantRes = plantAbodeHerb(gameState.abode, slotIndex, seed, {
    woodAffinity,
    currentTurn: gameState.turnCount || 0
  });
  if (!plantRes.ok) {
    return { ok: false, error: plantRes.error || '播种失败', gameState };
  }
  gameState.playerAttributes.silver = curSilver - seedCost;
  gameState.abode = plantRes.abode;
  persistStandaloneSaveForAbode(storyId, ctx, gameState);
  return { ok: true, gameState, message: plantRes.message };
};

export const harvestStandaloneAbodeHerb = (storyId, payload = {}) => {
  const { slotIndex } = payload || {};
  const ctx = readStandaloneSaveForAbode(storyId, payload);
  if (!ctx) {
    return { ok: false, error: '未找到对应存档' };
  }
  const { gameState } = ctx;
  const story = payload?.story || (storyId ? getAvailableStories().find((s) => s.id === storyId) : null) || null;
  if (!isXianxiaStory(story, gameState)) {
    return { ok: false, error: '当前剧本未开启修仙洞府系统', gameState };
  }
  ensureXianxiaAbode(gameState, story);
  const woodAffinity = hasWoodAffinity(gameState, story);
  const harvestRes = harvestAbodeHerb(gameState.abode, slotIndex, { woodAffinity });
  if (!harvestRes.ok) {
    return { ok: false, error: harvestRes.error || '采收失败', gameState };
  }
  const dossierOptions = { storyId: story?.id || gameState?.storyId || storyId, genre: story?.genre || gameState?.genre };
  mergeItemIntoDossierBag(gameState, harvestRes.yieldItem, dossierOptions);
  gameState.abode = harvestRes.abode;
  persistStandaloneSaveForAbode(storyId, ctx, gameState);
  return { ok: true, gameState, yieldItem: harvestRes.yieldItem, message: harvestRes.message };
};

const wrapOfflineMarketResult = (res, fallbackError, fallbackGameState = null) => {
  if (!res?.ok) {
    return {
      ok: false,
      gameState: res?.gameState ?? fallbackGameState,
      eventSummary: '',
      error: res?.reason || res?.error || fallbackError
    };
  }
  return {
    ...res,
    ok: true,
    gameState: res.gameState,
    eventSummary: res.message || '',
    error: ''
  };
};

export const buyOfflineMarketListing = (gameState, { shopId, listingId, qty = 1 } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, gameState: gameState || null, eventSummary: '', error: '当前存档状态无效' };
  }
  return wrapOfflineMarketResult(
    buyMarketListing(gameState, { shopId, listingId, qty }),
    '购买坊市商品失败',
    gameState
  );
};

export const sellOfflineDossierAsset = (gameState, { shopId, assetType, assetId, qty = 1 } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, gameState: gameState || null, eventSummary: '', error: '当前存档状态无效' };
  }
  return wrapOfflineMarketResult(
    sellDossierAsset(gameState, { shopId, assetType, assetId, qty }),
    '出售储物袋物品失败',
    gameState
  );
};

export const bidOfflineAuctionLot = (gameState, { lotId, bidAmount } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, gameState: gameState || null, eventSummary: '', error: '当前存档状态无效' };
  }
  return wrapOfflineMarketResult(
    placeAuctionBid(gameState, { lotId, bidAmount }),
    '拍卖竞价失败',
    gameState
  );
};

export const passOfflineAuctionLot = (gameState, { lotId } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, gameState: gameState || null, eventSummary: '', error: '当前存档状态无效' };
  }
  return wrapOfflineMarketResult(
    passAuctionLot(gameState, { lotId }),
    '放弃拍品失败',
    gameState
  );
};

export const consignOfflineAuctionLot = (gameState, { assetType, assetId } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return { ok: false, gameState: gameState || null, eventSummary: '', error: '当前存档状态无效' };
  }
  return wrapOfflineMarketResult(
    consignAuctionLot(gameState, { assetType, assetId }),
    '寄拍登记失败',
    gameState
  );
};

export const giftOfflineAssetToNpc = (gameState, { npcId, assetType, assetId, qty = 1, silver = 0 } = {}) => {
  if (!gameState || typeof gameState !== 'object') {
    return {
      ok: false,
      gameState: gameState || null,
      eventSummary: '',
      relationDelta: 0,
      equippedUpgrade: null,
      error: '当前存档状态无效'
    };
  }
  const res = giftAssetToNpc(gameState, { npcId, assetType, assetId, qty, silver });
  if (!res?.ok) {
    return {
      ok: false,
      gameState: res?.gameState ?? gameState,
      eventSummary: '',
      relationDelta: 0,
      equippedUpgrade: null,
      error: res?.error || '赠礼失败'
    };
  }
  return {
    ok: true,
    gameState: res.gameState,
    eventSummary: res.eventSummary || '',
    relationDelta: Number(res.relationDelta) || 0,
    equippedUpgrade: res.equippedUpgrade || null,
    error: ''
  };
};

export const initGameState = (story) => {
  const overlay = getOfflineCodexOverlay(story?.id);
  const finalGameState = buildInitialGameState(story, {
    storyId: story?.id,
    overlayNpcs: overlay.npcs,
    initialHistoryRole: 'director',
    defaultLocation: '起始地点'
  });

  if (isXianxiaStory(story, finalGameState) && finalGameState.npcs && typeof finalGameState.npcs === 'object') {
    Object.entries(finalGameState.npcs).forEach(([npcId, npcObj]) => {
      if (npcObj && typeof npcObj === 'object') {
        finalGameState.npcs[npcId] = ensureNpcLoadout(
          { id: npcId, ...npcObj },
          { story, gameState: finalGameState }
        );
      }
    });
  }

  if (isMarketEnabledStory(story, finalGameState)) {
    finalGameState.marketState = sanitizeMarketState(finalGameState.marketState, finalGameState);
  }

  return {
    storyId: story?.id,
    title: story?.title,
    globalAttributes: story?.globalAttributes || [],
    gameState: finalGameState,
    choices: finalGameState.currentChoices
  };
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
  matchedTriggers = [],
  compendiumBlock = null
}) => {
  const effectiveChaosBlock = chaosPromptBlock !== undefined
    ? chaosPromptBlock
    : buildDirectorChaosPromptBlock({ gameState });

  const { messages } = buildDirectorPromptPayload({
    playerInput,
    gameState,
    story,
    activeTriggersText,
    chaosPromptBlock: effectiveChaosBlock,
    matchedTriggers,
    compendiumBlock
  });

  const resolvedBaseUrl = normalizeLlmBaseUrl(baseUrl);
  const endpoint = `${resolvedBaseUrl}/chat/completions`;
  const resolvedModel = modelName || 'deepseek/deepseek-chat';
  const modelLower = resolvedModel.toLowerCase();
  const isReasoning = modelLower.includes('r1') || modelLower.includes('thinking') || modelLower.includes('o1') || modelLower.includes('o3');

  const requestParams = {
    model: resolvedModel,
    messages
  };

  if (isReasoning) {
    requestParams.temperature = 1;
  } else {
    requestParams.temperature = 0.7;
    requestParams.response_format = { type: 'json_object' };
  }
  if (isGoogleGeminiEndpoint(resolvedBaseUrl)) {
    requestParams.reasoning_effort = 'low';
  }

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: buildLlmHeaders(apiKey, resolvedBaseUrl),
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
      } catch {
        // ignore unreadable response body
      }
    }
    throw new Error(`LLM API error: ${response.status} ${response.statusText}${errorDetail ? ` - ${errorDetail}` : ''}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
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

  const resolvedBaseUrl = normalizeLlmBaseUrl(trackerConfig?.baseUrl || mainConfig.baseUrl);
  const resolvedModel = (trackerConfig?.modelName || mainConfig.modelName || 'google/gemini-2.5-flash').trim();
  const endpoint = `${resolvedBaseUrl}/chat/completions`;
  const { messages } = buildTrackerPromptPayload({
    playerInput,
    storyText,
    currentGameState
  });

  const requestParams = {
    model: resolvedModel,
    messages,
    temperature: 0.3,
    response_format: { type: 'json_object' }
  };
  if (isGoogleGeminiEndpoint(resolvedBaseUrl)) {
    requestParams.reasoning_effort = 'low';
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: buildLlmHeaders(resolvedApiKey, resolvedBaseUrl),
      body: JSON.stringify(requestParams)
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
  const isXianxiaAction = isXianxiaStory(story, currentGameState);
  const worldMap = getStoryWorldMap(story || currentGameState?.storyId);
  const fanrenLookup = isXianxiaAction ? createFanrenCompendiumLookup() : null;
  if (isXianxiaAction) {
    currentGameState = ensureXianxiaAbode(syncXianxiaNeigongLayers(currentGameState, fanrenLookup), story);
  }
  const marketEnabled = isMarketEnabledStory(story, currentGameState);
  if (marketEnabled) {
    currentGameState.marketState = sanitizeMarketState(currentGameState.marketState, currentGameState);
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
  let invokedBagCtx = { invokedGears: [], lingliSpent: 0, nextLingli: currentGameState.playerAttributes?.lingli ?? 0, events: [] };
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
      invokedBagCtx = resolveInvokedBagGears(inputStr, currentGameState, story);
      if (invokedBagCtx.lingliSpent > 0) {
        currentGameState.playerAttributes = {
          ...(currentGameState.playerAttributes || {}),
          lingli: invokedBagCtx.nextLingli
        };
      }
      if (invokedBagCtx.events.length > 0) {
        const prevEvents = Array.isArray(currentGameState.pendingItemEvents) ? currentGameState.pendingItemEvents : [];
        currentGameState.pendingItemEvents = [...prevEvents, ...invokedBagCtx.events].slice(-5);
      }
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
  const actionRollOptions = {
    storyId: story?.id || currentGameState.storyId,
    genre: story?.genre || currentGameState?.genre,
    ...(invokedBagCtx.invokedGears.length > 0 ? { tempGears: invokedBagCtx.invokedGears } : {})
  };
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
  const abodeContext = (isXianxiaAction && currentGameState.abode)
    ? (() => {
      const isAtAbode = isPlayerAtAbode(currentGameState);
      const defense = getAbodeDefenseProfile(currentGameState.abode);
      return {
        isAtAbode,
        effectiveTier: defense.effectiveTier,
        hasConceal: defense.hasConceal,
        concealTier: defense.concealTier,
        abodeName: currentGameState.abode.name,
        activeFormations: defense.activeFormationNames
      };
    })()
    : null;
  const oracleResult = evaluateChaosOracle({
    gameState: currentGameState,
    storyId: story?.id,
    story,
    fateResult,
    stance,
    ...(abodeContext ? { abodeContext } : {})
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

    const {
      guardedDirector,
      nearDeathTriggered,
      mitigatedHp = 0,
      guardNotes: fateGuardNotes = []
    } = enforceFateOutcomeGuard({
      fateResult,
      parsedDirector: parsed,
      currentGameState,
      story,
      derivedStats
    });
    const initialGuardNotes = Array.isArray(fateGuardNotes) ? [...fateGuardNotes] : [];
    if (mitigatedHp > 0) {
      if (fateResult && typeof fateResult === 'object') {
        fateResult.mitigatedHp = mitigatedHp;
      }
      const mitigationNote = `护体法器减伤 ${mitigatedHp} 点气血`;
      if (!initialGuardNotes.includes(mitigationNote)) {
        initialGuardNotes.push(mitigationNote);
      }
    }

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
    const silverBeforeAttrs = Number(currentGameState.playerAttributes?.silver ?? 0) || 0;
    applyAttributeChanges(currentGameState, story, guardedDirector.attributeChanges);
    applyGuaranteedAndReckless({ hpBefore, injuryBefore, nearDeathTriggered });

    let dossierGuardNotes = [...initialGuardNotes];
    const extraClockUpdates = [];
    const dossierOptions = {
      storyId: story?.id || currentGameState.storyId,
      genre: story?.genre || currentGameState.genre
    };
    const removedItems = [];
    const removedGears = [];
    if (dossierEnabled) {
      const prevBagItems = Array.isArray(currentGameState.playerDossier?.bag?.items)
        ? currentGameState.playerDossier.bag.items.map((it) => ({ ...it }))
        : [];
      const prevBagGears = Array.isArray(currentGameState.playerDossier?.bag?.gears)
        ? currentGameState.playerDossier.bag.gears.map((g) => ({ ...g }))
        : [];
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
      const bagDiff = diffRemovedBagAssets(
        { bag: { items: prevBagItems, gears: prevBagGears } },
        dossierResult.nextDossier
      );
      removedItems.push(...bagDiff.removedItems);
      removedGears.push(...bagDiff.removedGears);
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
      dossierGuardNotes = [...initialGuardNotes, ...(dossierResult.guardNotes || [])];
    }

    if (isXianxiaAction && Array.isArray(currentGameState.activeNpcs) && currentGameState.activeNpcs.length > 0 && currentGameState.npcs) {
      let remainingItems = Array.isArray(guardedDirector.dossierChanges?.addItems) ? [...guardedDirector.dossierChanges.addItems] : [];
      let remainingGears = Array.isArray(guardedDirector.dossierChanges?.addGears) ? [...guardedDirector.dossierChanges.addGears] : [];
      const rawSilverDelta = guardedDirector.attributeChanges?.player?.silver ?? guardedDirector.attributeChanges?.silver ?? 0;
      let remainingSilver = Number(rawSilverDelta) > 0 ? Math.round(Number(rawSilverDelta)) : 0;
      if (remainingItems.length > 0 || remainingGears.length > 0 || remainingSilver > 0) {
        for (const ref of currentGameState.activeNpcs) {
          if (remainingItems.length === 0 && remainingGears.length === 0 && remainingSilver <= 0) break;
          const npcId = typeof ref === 'string' ? ref : ref?.id;
          const npcObj = npcId ? currentGameState.npcs[npcId] : null;
          if (!npcObj || typeof npcObj !== 'object') continue;
          const prevSilver = Math.max(0, Math.round(Number(npcObj?.pouch?.silver) || 0));
          const { nextNpc, deductedNames } = deductNpcPouchItems(npcObj, {
            items: remainingItems,
            gears: remainingGears,
            silverDelta: remainingSilver
          });
          if (deductedNames.length > 0) {
            currentGameState.npcs[npcId] = nextNpc;
            const nextSilver = Math.max(0, Math.round(Number(nextNpc?.pouch?.silver) || 0));
            remainingSilver = Math.max(0, remainingSilver - Math.max(0, prevSilver - nextSilver));
            const deductedSet = new Set(deductedNames);
            const prevItemQtyById = new Map((npcObj?.pouch?.items || []).map((it) => [it.id, Number(it.qty) || 0]));
            const nextItemQtyById = new Map((nextNpc?.pouch?.items || []).map((it) => [it.id, Number(it.qty) || 0]));
            const prevGearIds = new Set([
              ...(npcObj?.pouch?.gears || []).map((g) => g?.id),
              npcObj?.equipped?.weapon?.id,
              npcObj?.equipped?.armor?.id
            ].filter(Boolean));
            const nextGearIds = new Set([
              ...(nextNpc?.pouch?.gears || []).map((g) => g?.id),
              nextNpc?.equipped?.weapon?.id,
              nextNpc?.equipped?.armor?.id
            ].filter(Boolean));
            remainingItems = remainingItems.filter((it) => {
              const name = typeof it === 'string' ? it : it?.name;
              if (name && deductedSet.has(name)) return false;
              const id = typeof it === 'object' ? it?.id : null;
              if (id && prevItemQtyById.has(id) && (nextItemQtyById.get(id) || 0) < prevItemQtyById.get(id)) return false;
              return true;
            });
            remainingGears = remainingGears.filter((g) => {
              const name = typeof g === 'string' ? g : g?.name;
              if (name && deductedSet.has(name)) return false;
              const id = typeof g === 'object' ? g?.id : null;
              if (id && prevGearIds.has(id) && !nextGearIds.has(id)) return false;
              return true;
            });
          }
        }
      }
      const narrativeTransferRes = applyNarrativeNpcTransfers(currentGameState, {
        npcTransfers: Array.isArray(guardedDirector?.npcTransfers) ? guardedDirector.npcTransfers : [],
        removedItems,
        removedGears,
        removedSilver: Math.max(0, silverBeforeAttrs - (Number(currentGameState.playerAttributes?.silver ?? 0) || 0)),
        storyText: guardedDirector.storyText || ''
      });
      if (narrativeTransferRes?.nextGameState) {
        currentGameState = narrativeTransferRes.nextGameState;
      }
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
      if (isXianxiaAction) {
        currentGameState.npcs[id] = ensureNpcLoadout(
          { id, ...currentGameState.npcs[id] },
          { story, gameState: currentGameState }
        );
      }
    }

    const cleanStoryText = dossierEnabled
      ? (sanitizeNarrativeText(guardedDirector.storyText, dossierOptions) || guardedDirector.storyText)
      : guardedDirector.storyText;

    const finalStoryText = nearDeathTriggered
      ? `${cleanStoryText}\n\n（【危殆一线生机】你气血已逼近极限，虽勉力保住一命，然稍有风吹草动便可能命悬一线。）`
      : cleanStoryText;

    if (isXianxiaAction) {
      if (guardedDirector.dossierChanges?.abodeChanges) {
        applyAbodeChangesFromDossier(currentGameState, guardedDirector.dossierChanges.abodeChanges);
      }
      currentGameState = syncXianxiaNeigongLayers(currentGameState, fanrenLookup);
      if (currentGameState.abode) {
        currentGameState.abode = advanceAbodeTurn(currentGameState.abode, 1);
      }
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
    if (marketEnabled) {
      const consumedMarket = consumePendingMarketEvents(currentGameState.marketState);
      currentGameState.marketState = advanceMarketTurn(consumedMarket, currentGameState);
      if ((currentGameState.marketState?.pendingPayoutSilver || 0) > 0) {
        const payoutRes = claimAuctionPayout(currentGameState);
        if (payoutRes?.ok && payoutRes.gameState) {
          currentGameState = payoutRes.gameState;
        }
      }
    }
    currentGameState = consumePendingNpcGiftEvents(currentGameState);
    currentGameState.chaosLevel = oracleResult.nextChaosLevel;
    currentGameState.chaosCooldown = oracleResult.nextCooldown;
    currentGameState.pendingHooks = oracleResult.nextPendingHooks;
    currentGameState.worldClocks = finalClockResult.worldClocks;
    currentGameState.pendingItemEvents = nextTurnPendingNotes.slice(-5);
    if (isXianxiaAction) {
      if (oracleResult.intercepted && oracleResult.pendingOutsideThreat) {
        currentGameState.pendingOutsideThreat = oracleResult.pendingOutsideThreat;
      } else if (oracleResult.consumedOutsideThreat) {
        currentGameState.pendingOutsideThreat = null;
      }
    }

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
    if (worldMap) {
      currentGameState.mapState = resolveLocationNode(currentGameState.currentLocation, worldMap, currentGameState.mapState).nextMapState;
    }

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
    if (currentGameState.abode) {
      currentGameState.abode = advanceAbodeTurn(currentGameState.abode, 1);
    }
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
  if (marketEnabled) {
    const consumedMarket = consumePendingMarketEvents(currentGameState.marketState);
    currentGameState.marketState = advanceMarketTurn(consumedMarket, currentGameState);
    if ((currentGameState.marketState?.pendingPayoutSilver || 0) > 0) {
      const payoutRes = claimAuctionPayout(currentGameState);
      if (payoutRes?.ok && payoutRes.gameState) {
        currentGameState = payoutRes.gameState;
      }
    }
  }
  currentGameState = consumePendingNpcGiftEvents(currentGameState);
  currentGameState.chaosLevel = oracleResult.nextChaosLevel;
  currentGameState.chaosCooldown = oracleResult.nextCooldown;
  currentGameState.pendingHooks = oracleResult.nextPendingHooks;
  currentGameState.worldClocks = preClockResult.worldClocks;
  currentGameState.pendingItemEvents = fallbackPendingNotes.slice(-5);
  if (isXianxiaAction) {
    if (oracleResult.intercepted && oracleResult.pendingOutsideThreat) {
      currentGameState.pendingOutsideThreat = oracleResult.pendingOutsideThreat;
    } else if (oracleResult.consumedOutsideThreat) {
      currentGameState.pendingOutsideThreat = null;
    }
  }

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
  if (worldMap) {
    currentGameState.mapState = resolveLocationNode(currentGameState.currentLocation, worldMap, currentGameState.mapState).nextMapState;
  }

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
