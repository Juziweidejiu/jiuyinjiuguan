import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { L0_L1_BLACKLIST_RE, XIANXIA_BLACKLIST_RE } from './dossierEngine.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_SAVES_DIR = path.resolve(__dirname, '../saves');

export const VALID_CODEX_BUCKETS = new Set(['npcs', 'equipment', 'items']);

const VALID_NPC_TIERS = new Set(['mortal', 'novice', 'adept', 'master', 'grandmaster']);
const NPC_TIER_ALIASES = { grassroots: 'mortal', elite: 'adept' };
const VALID_EQUIP_SLOTS = new Set(['weapon', 'armor', 'accessory']);
const VALID_EQUIP_TIERS = new Set(['凡品', '良品', '百炼', '奇珍']);
const XIANXIA_EQUIP_TIERS = new Set(['下品法器', '上品法器', '符宝', '法宝']);
const XIANXIA_EQUIP_TIER_ALIAS = { 中品法器: '下品法器', 顶阶法器: '上品法器', 伪法宝: '符宝', 本命法宝: '法宝', 上古奇宝: '法宝' };
const VALID_ITEM_CATEGORIES = new Set(['consumable', 'manual', 'curio']);
const XIANXIA_ITEM_CATEGORY_ALIAS = { pill: 'consumable', elixir: 'consumable', talisman: 'consumable', jade_slip: 'manual', formation: 'curio', material: 'curio', 丹药: 'consumable', 符箓: 'consumable', 玉简: 'manual', 功法: 'manual', 术法: 'manual', 秘籍: 'manual', 阵盘: 'curio', 灵材: 'curio', 灵草: 'curio', 妖丹: 'curio', 灵矿: 'curio', 奇物: 'curio' };
const VALID_ITEM_USE_MODES = new Set(['instant', 'combat_buff', 'study', 'curio']);
const VALID_BUFF_ACTIONS = new Set(['conflict', 'stealth', 'craft', 'explore', 'social', 'all']);

function sanitizeStoryId(storyId) {
  const cleaned = String(storyId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned || 'default';
}

export function getCodexOverlayPath(storyId, savesDir = DEFAULT_SAVES_DIR) {
  const safeId = sanitizeStoryId(storyId);
  const dir = savesDir || DEFAULT_SAVES_DIR;
  return path.join(dir, `codex_overlay_${safeId}.json`);
}

function createEmptyOverlay(storyId) {
  const raw = typeof storyId === 'string' && storyId.trim() ? storyId.trim() : sanitizeStoryId(storyId);
  return { storyId: raw, updatedAt: null, npcs: [], equipment: [], items: [] };
}

function containsBlacklistedText(value, blacklistRe = L0_L1_BLACKLIST_RE) {
  if (typeof value === 'string') return blacklistRe.test(value);
  if (Array.isArray(value)) return value.some((item) => containsBlacklistedText(item, blacklistRe));
  if (value && typeof value === 'object') {
    return Object.values(value).some((v) => containsBlacklistedText(v, blacklistRe));
  }
  return false;
}

function normalizeCodexId(rawId, bucket, name) {
  const trimmed = typeof rawId === 'string' ? rawId.trim() : '';
  if (trimmed) {
    const cleaned = trimmed.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_').replace(/^_+|_+$/g, '');
    if (cleaned.startsWith('codex_') && cleaned.length > 6) return cleaned;
    if (cleaned) return `codex_${cleaned}`;
    return `codex_${crypto.createHash('sha1').update(trimmed).digest('hex').slice(0, 10)}`;
  }
  const hash = crypto.createHash('sha1').update(`${bucket}:${name}`).digest('hex').slice(0, 10);
  return `codex_${hash}`;
}

function cleanStringList(rawList, maxLen = Infinity) {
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
}

function sanitizeStatsObject(rawStats) {
  if (!rawStats || typeof rawStats !== 'object' || Array.isArray(rawStats)) return {};
  const stats = {};
  for (const [k, v] of Object.entries(rawStats)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      stats[k] = v;
    } else if (typeof v === 'string' && v.trim()) {
      stats[k] = v.trim();
    } else if (Array.isArray(v)) {
      stats[k] = cleanStringList(v);
    }
  }
  return stats;
}

function sanitizeReqObject(rawReq) {
  if (!rawReq || typeof rawReq !== 'object' || Array.isArray(rawReq)) return {};
  const req = {};
  for (const [k, v] of Object.entries(rawReq)) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) req[k] = num;
  }
  return req;
}

function sanitizeEffectsObject(rawEffects) {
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
    const actionClass = typeof rawBuff.actionClass === 'string' && VALID_BUFF_ACTIONS.has(rawBuff.actionClass) ? rawBuff.actionClass : '';
    if (Number.isFinite(rollMod)) {
      nextRollBuff = { rollMod, ...(tag ? { tag } : {}), ...(actionClass ? { actionClass } : {}) };
    }
  }
  const unlockArtId = typeof rawEffects.unlockArtId === 'string' && rawEffects.unlockArtId.trim()
    ? rawEffects.unlockArtId.trim()
    : null;
  return { attrDelta, nextRollBuff, unlockArtId };
}

function resolveCodexNpcTier(rawTier, isXianxia = false) {
  const cleaned = typeof rawTier === 'string' ? rawTier.trim() : '';
  const lower = cleaned.toLowerCase();
  const mapped = NPC_TIER_ALIASES[lower] || lower;
  if (VALID_NPC_TIERS.has(mapped)) return mapped;
  if (isXianxia && cleaned) {
    if (/元婴|化神|炼虚|合体|大乘|渡劫/.test(cleaned)) return 'grandmaster';
    if (/结丹|金丹|假丹/.test(cleaned)) return 'master';
    if (/筑基/.test(cleaned)) return 'adept';
    if (/炼气/.test(cleaned)) return 'novice';
    if (/凡人|俗世|杂役/.test(cleaned)) return 'mortal';
  }
  return 'mortal';
}

function sanitizeOverlayEntry(bucket, rawEntry, id, { isXianxia = false } = {}) {
  const name = rawEntry.name.trim().slice(0, 40);
  if (bucket === 'npcs') {
    const tier = resolveCodexNpcTier(rawEntry.tier, isXianxia);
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
      teachableArts: cleanStringList(rawEntry.teachableArts),
      lootTags: cleanStringList(rawEntry.lootTags, 3),
      bio: bioSource.trim(),
      disposition: 'neutral',
      status: 'alive'
    };
  }

  if (bucket === 'equipment') {
    const slot = VALID_EQUIP_SLOTS.has(rawEntry.slot) ? rawEntry.slot : 'weapon';
    const rawTier = typeof rawEntry.tier === 'string' ? rawEntry.tier.trim() : '';
    let tier = '凡品';
    if (isXianxia) {
      const aliased = XIANXIA_EQUIP_TIER_ALIAS[rawTier] || rawTier;
      tier = (XIANXIA_EQUIP_TIERS.has(aliased) || VALID_EQUIP_TIERS.has(aliased)) ? aliased : '下品法器';
    } else {
      tier = VALID_EQUIP_TIERS.has(rawTier) ? rawTier : '凡品';
    }
    return {
      id,
      name,
      slot,
      tier,
      stats: sanitizeStatsObject(rawEntry.stats),
      summary: typeof rawEntry.summary === 'string' ? rawEntry.summary.trim() : ''
    };
  }

  // items
  const rawCat = typeof rawEntry.category === 'string' ? rawEntry.category.trim() : '';
  const mappedCat = isXianxia ? (XIANXIA_ITEM_CATEGORY_ALIAS[rawCat] || rawCat) : rawCat;
  const category = VALID_ITEM_CATEGORIES.has(mappedCat) ? mappedCat : 'consumable';
  const effects = sanitizeEffectsObject(rawEntry.effects);
  const fallbackUseMode = category === 'manual' ? 'study' : (category === 'curio' ? 'curio' : (effects.nextRollBuff ? 'combat_buff' : 'instant'));
  const useMode = VALID_ITEM_USE_MODES.has(rawEntry.useMode) ? rawEntry.useMode : fallbackUseMode;
  return {
    id,
    name,
    category,
    useMode,
    req: sanitizeReqObject(rawEntry.req),
    effects,
    narrativeCue: typeof rawEntry.narrativeCue === 'string' ? rawEntry.narrativeCue.trim() : '',
    summary: typeof rawEntry.summary === 'string' ? rawEntry.summary.trim() : ''
  };
}

function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {
      // ignore cleanup failure
    }
    throw err;
  }
}

export function readCodexOverlay(storyId, savesDir = DEFAULT_SAVES_DIR) {
  const empty = createEmptyOverlay(storyId);
  const filePath = getCodexOverlayPath(storyId, savesDir);
  if (!fs.existsSync(filePath)) return empty;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return empty;
    return {
      storyId: typeof parsed.storyId === 'string' && parsed.storyId.trim() ? parsed.storyId.trim() : empty.storyId,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      npcs: Array.isArray(parsed.npcs) ? parsed.npcs : [],
      equipment: Array.isArray(parsed.equipment) ? parsed.equipment : [],
      items: Array.isArray(parsed.items) ? parsed.items : []
    };
  } catch (_) {
    return empty;
  }
}

export function promoteCodexEntry(storyId, bucket, rawEntry, savesDir = DEFAULT_SAVES_DIR) {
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
  const blacklistRe = isXianxia ? XIANXIA_BLACKLIST_RE : L0_L1_BLACKLIST_RE;
  if (containsBlacklistedText(rawEntry, blacklistRe)) {
    return { ok: false, error: isXianxia ? '条目包含修仙禁用词（系统/出戏词），已被拦截' : '条目包含明代写实武侠禁用词，已被拦截' };
  }

  const normalizedId = normalizeCodexId(rawEntry.id, bucket, rawEntry.name.trim());
  const entry = sanitizeOverlayEntry(bucket, rawEntry, normalizedId, { isXianxia });
  const overlay = readCodexOverlay(storyId, savesDir);
  const list = overlay[bucket].filter((item) => item && item.id !== normalizedId);
  list.push(entry);
  overlay[bucket] = list;
  overlay.updatedAt = new Date().toISOString();

  writeJsonAtomic(getCodexOverlayPath(storyId, savesDir), overlay);
  return { ok: true, entry, overlay };
}

export function deleteCodexEntry(storyId, bucket, entryId, savesDir = DEFAULT_SAVES_DIR) {
  const overlay = readCodexOverlay(storyId, savesDir);
  if (!VALID_CODEX_BUCKETS.has(bucket) || typeof entryId !== 'string' || !entryId.trim()) {
    return overlay;
  }
  const targetId = entryId.trim();
  const nextList = overlay[bucket].filter((item) => item && item.id !== targetId);
  if (nextList.length !== overlay[bucket].length) {
    overlay[bucket] = nextList;
    overlay.updatedAt = new Date().toISOString();
    writeJsonAtomic(getCodexOverlayPath(storyId, savesDir), overlay);
  }
  return overlay;
}

export function mergeOverlayWithCompendium(baseCompendium = {}, overlay = {}) {
  const baseGears = Array.isArray(baseCompendium?.gears) ? baseCompendium.gears : [];
  const baseItems = Array.isArray(baseCompendium?.items) ? baseCompendium.items : [];
  const seenGearIds = new Set(baseGears.map((g) => g?.id).filter(Boolean));
  const seenItemIds = new Set(baseItems.map((i) => i?.id).filter(Boolean));

  const addedGears = [];
  for (const g of (Array.isArray(overlay?.equipment) ? overlay.equipment : [])) {
    if (!g || typeof g !== 'object' || typeof g.id !== 'string' || !g.id.trim()) continue;
    if (seenGearIds.has(g.id)) continue;
    seenGearIds.add(g.id);
    addedGears.push(g);
  }

  const addedItems = [];
  for (const it of (Array.isArray(overlay?.items) ? overlay.items : [])) {
    if (!it || typeof it !== 'object' || typeof it.id !== 'string' || !it.id.trim()) continue;
    if (seenItemIds.has(it.id)) continue;
    seenItemIds.add(it.id);
    addedItems.push(it);
  }

  return {
    ...(baseCompendium || {}),
    gears: [...baseGears, ...addedGears],
    items: [...baseItems, ...addedItems]
  };
}
