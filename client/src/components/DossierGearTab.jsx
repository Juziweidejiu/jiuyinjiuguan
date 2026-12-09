import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { computeDerivedStats, getXianxiaMaxActiveGears } from '../utils/dossierEngine';
import {
  lookupFanrenEntry,
  createFanrenCompendiumLookup,
  estimateItemPrice
} from '../utils/fanrenCompendium';
import { findCompendiumEntry } from '../utils/jiuyinCompendium';

const WUXIA_EQUIP_SLOTS = [
  { key: 'weapon', label: '兵刃' },
  { key: 'armor', label: '护甲' },
  { key: 'accessory', label: '饰品' }
];

const WUXIA_SLOT_LABELS = { weapon: '兵刃', armor: '护甲', accessory: '饰品' };
const XIANXIA_SLOT_LABELS = { weapon: '攻伐法器', armor: '护体法宝', accessory: '灵饰法宝' };
const GEAR_TIER_LABELS = { 寻常: '凡品', 精良: '良品', 传世: '奇珍' };

const XIANXIA_TIER_ALIAS = {
  '1档·下品': '下品法器',
  '2档·顶阶法器': '上品法器',
  '2档·上品': '上品法器',
  顶阶法器: '上品法器',
  '3档·符宝': '符宝',
  '3档·伪法宝': '符宝',
  伪法宝: '符宝',
  '4档·本命法宝': '法宝',
  '4档·上古奇宝': '法宝',
  本命法宝: '法宝',
  上古奇宝: '法宝',
  凡品: '下品法器',
  寻常: '下品法器',
  良品: '上品法器',
  精良: '上品法器',
  百炼: '符宝',
  奇珍: '法宝',
  传世: '法宝'
};

const XIANXIA_TIER_STYLES = {
  下品法器: { color: 'var(--jy-jade)', background: 'var(--jy-jade-soft)', borderColor: 'rgba(33, 110, 94, 0.35)' },
  中品法器: { color: 'var(--jy-jade)', background: 'var(--jy-jade-soft)', borderColor: 'var(--jy-jade)', fontWeight: 600 },
  上品法器: { color: 'var(--jy-indigo)', background: 'var(--jy-indigo-soft)', borderColor: 'rgba(48, 79, 128, 0.38)' },
  符宝: { color: 'var(--jy-gold)', background: 'var(--jy-gold-soft)', borderColor: 'var(--jy-gold)', fontWeight: 700 },
  法宝: { color: 'var(--jy-crimson)', background: 'var(--jy-crimson-soft)', borderColor: 'var(--jy-crimson)', fontWeight: 700 }
};

const XIANXIA_TIER_TONE = {
  下品法器: 'jade',
  中品法器: 'jade',
  上品法器: 'indigo',
  符宝: 'gold',
  法宝: 'crimson'
};

const XIANXIA_QUALITY_PILL = {
  中品: '中',
  上品: '上',
  极品: '极'
};

const resolveItemQuality = (item, isXianxia) => {
  if (!isXianxia || !item || typeof item !== 'object') return null;
  const q = typeof item.quality === 'string' ? item.quality.trim() : '';
  return XIANXIA_QUALITY_PILL[q] ? q : null;
};

const EFFECT_ATTR_LABELS = {
  hp: '气血', injury: '内伤', neili: '内力', comprehension: '悟性',
  silver: '银两', reputation: '声望', karma: '善恶', notoriety: '恶名'
};

const XIANXIA_EFFECT_ATTR_LABELS = {
  hp: '气血', lingli: '灵力', injury: '丹毒', neili: '修为', comprehension: '神识',
  silver: '灵石', lifespan: '寿元', reputation: '道号声望', karma: '煞气', notoriety: '追杀风声'
};

const ITEM_CATEGORY_META = {
  consumable: { label: '丹药饮馔', actionText: '使用', actionTitle: '取出使用并填入输入框' },
  manual: { label: '书册', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  curio: { label: '奇珍', actionText: null, actionTitle: '' }
};

const XIANXIA_ITEM_CATEGORY_META = {
  consumable: { label: '丹药符箓', actionText: '使用', actionTitle: '取出使用并填入输入框' },
  pill: { label: '丹药', actionText: '使用', actionTitle: '取出服用并填入输入框' },
  elixir: { label: '灵丹', actionText: '使用', actionTitle: '取出服用并填入输入框' },
  丹药: { label: '丹药', actionText: '使用', actionTitle: '取出服用并填入输入框' },
  talisman: { label: '符箓', actionText: '使用', actionTitle: '取出催动并填入输入框' },
  符箓: { label: '符箓', actionText: '使用', actionTitle: '取出催动并填入输入框' },
  manual: { label: '玉简典籍', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  jade_slip: { label: '玉简', actionText: '研读', actionTitle: '神识探查并填入输入框' },
  玉简: { label: '玉简', actionText: '研读', actionTitle: '神识探查并填入输入框' },
  功法: { label: '功法', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  秘籍: { label: '典籍', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  curio: { label: '灵材奇物', actionText: null, actionTitle: '' },
  formation: { label: '阵盘', actionText: null, actionTitle: '' },
  阵盘: { label: '阵盘', actionText: null, actionTitle: '' },
  material: { label: '灵材', actionText: null, actionTitle: '' },
  灵材: { label: '灵材', actionText: null, actionTitle: '' },
  灵草: { label: '灵草', actionText: null, actionTitle: '' },
  奇物: { label: '灵材奇物', actionText: null, actionTitle: '' }
};

const XIANXIA_BAG_TABS = [
  { key: 'all', label: '全部' },
  { key: 'gear', label: '法器' },
  { key: 'pill', label: '丹药' },
  { key: 'talisman', label: '符箓' },
  { key: 'manual', label: '玉简' },
  { key: 'curio', label: '奇物' },
  { key: 'material', label: '灵材' }
];

const WUXIA_BAG_TABS = [
  { key: 'all', label: '全部' },
  { key: 'gear', label: '器具' },
  { key: 'pill', label: '丹药' },
  { key: 'manual', label: '秘籍' },
  { key: 'misc', label: '杂物' }
];

const CURIO_OBJECT_RE = /阵盘|阵旗|罗盘|丹炉|药炉|炉鼎|引荐信|推荐信|信函|信笺|密信|信物|信符|令牌|玉佩|储物袋|储物戒|香囊|残具|傀儡|法盘|禁制|透骨锥|暗器|飞针|灵具|印信|请帖|路引|手令/;
const FORMATION_NAME_RE = /阵盘|阵旗|法盘|禁制/;
const PILL_NAME_RE = /(?:丹|散|膏|丸|露|液|乳|茶|丹药|灵丹|药膏|药散|汤药|灵酒)$/;

const resolveIsXianxia = ({ isXianxia, story, gameState, storyKey } = {}) => {
  if (typeof isXianxia === 'boolean') return isXianxia;
  return Boolean(
    story?.genre === 'xianxia'
    || story?.id === 'fanren_xiuxian'
    || gameState?.storyId === 'fanren_xiuxian'
    || gameState?.genre === 'xianxia'
    || storyKey === 'fanren_xiuxian'
  );
};

const formatSigned = (num) => {
  const n = Number(num);
  if (!Number.isFinite(n)) return '+0';
  return n >= 0 ? `+${n}` : `${n}`;
};

const formatGearBonus = (bonus) => {
  const num = Number(bonus);
  return Number.isFinite(num) && num !== 0 ? `+${num}` : '+0';
};

const resolveTierMeta = (tier, isXianxia) => {
  if (!tier) return { label: '', dataTier: null, style: undefined, tone: 'gold' };
  const mappedXianxia = XIANXIA_TIER_STYLES[tier]
    ? tier
    : (isXianxia || XIANXIA_TIER_ALIAS[tier] ? XIANXIA_TIER_ALIAS[tier] : null);
  const isIntrinsicXianxiaTier = Boolean(
    XIANXIA_TIER_STYLES[tier]
    || (mappedXianxia && !['凡品', '寻常', '良品', '精良', '百炼', '奇珍', '传世'].includes(tier))
  );
  if ((isXianxia || isIntrinsicXianxiaTier) && mappedXianxia && XIANXIA_TIER_STYLES[mappedXianxia]) {
    return {
      label: mappedXianxia,
      dataTier: mappedXianxia,
      style: XIANXIA_TIER_STYLES[mappedXianxia],
      tone: XIANXIA_TIER_TONE[mappedXianxia] || 'gold'
    };
  }
  return {
    label: GEAR_TIER_LABELS[tier] || tier,
    dataTier: null,
    style: undefined,
    tone: 'gold'
  };
};

const isIdPromoted = (id, promotedCodexIds) => {
  if (!id || !promotedCodexIds) return false;
  const normalizedCodexId = id.startsWith('codex_') ? id : `codex_${id}`;
  if (promotedCodexIds instanceof Set) {
    return promotedCodexIds.has(id) || promotedCodexIds.has(normalizedCodexId);
  }
  if (Array.isArray(promotedCodexIds)) {
    return promotedCodexIds.includes(id) || promotedCodexIds.includes(normalizedCodexId);
  }
  return false;
};

const classifyBagItem = (item, isXianxia) => {
  const cat = typeof item?.category === 'string' ? item.category.trim() : '';
  const name = typeof item?.name === 'string' ? item.name.trim() : '';
  if (isXianxia) {
    if (['manual', 'jade_slip', '玉简', '功法', '秘籍'].includes(cat)) return 'manual';
    if (['formation', '阵盘'].includes(cat) || CURIO_OBJECT_RE.test(name)) return 'curio';
    if (['talisman', '符箓'].includes(cat) || (name.includes('符') && !name.includes('信符'))) return 'talisman';
    if (['pill', 'elixir', '丹药', 'consumable'].includes(cat) || PILL_NAME_RE.test(name)) return 'pill';
    return 'material';
  }
  if (cat === 'manual') return 'manual';
  if (CURIO_OBJECT_RE.test(name)) return 'misc';
  if (cat === 'consumable' || PILL_NAME_RE.test(name)) return 'pill';
  return 'misc';
};

const resolveItemStamp = (subCat, isXianxia, itemName = '') => {
  if (subCat === 'pill') return { stamp: '丹', tone: 'jade' };
  if (subCat === 'talisman') return { stamp: '符', tone: 'crimson' };
  if (subCat === 'manual') return { stamp: isXianxia ? '简' : '籍', tone: 'indigo' };
  if (subCat === 'curio') {
    return FORMATION_NAME_RE.test(itemName)
      ? { stamp: '阵', tone: 'gold' }
      : { stamp: '奇', tone: 'gold' };
  }
  return { stamp: isXianxia ? '材' : '物', tone: 'ochre' };
};

const buildGearCompactBadge = (gear, isXianxia) => {
  const s = gear?.stats && typeof gear.stats === 'object' ? gear.stats : null;
  if (s) {
    if (Number.isFinite(Number(s.atk)) && Number(s.atk) !== 0) return `${isXianxia ? '攻' : '劲'}${Number(s.atk)}`;
    if (Number.isFinite(Number(s.def)) && Number(s.def) !== 0) return `防${Number(s.def)}`;
    if (Number.isFinite(Number(s.rollMod)) && Number(s.rollMod) !== 0) return `斗${formatSigned(s.rollMod)}`;
    if (Number.isFinite(Number(s.compBonus)) && Number(s.compBonus) !== 0) return `${isXianxia ? '识' : '悟'}${formatSigned(s.compBonus)}`;
    if (Number.isFinite(Number(s.neiliBonus)) && Number(s.neiliBonus) !== 0) return `${isXianxia ? '法' : '内'}${formatSigned(s.neiliBonus)}`;
    if (Number.isFinite(Number(s.maxHpBonus)) && Number(s.maxHpBonus) !== 0) return `血${formatSigned(s.maxHpBonus)}`;
  }
  if (!isXianxia && Number.isFinite(Number(gear?.gearBonus)) && Number(gear.gearBonus) !== 0) {
    return `重+${Number(gear.gearBonus)}`;
  }
  const tierMeta = resolveTierMeta(gear?.tier, isXianxia);
  return tierMeta.label ? tierMeta.label.slice(0, 2) : '';
};

const buildGearStatTags = (gear, isXianxia = false) => {
  const s = gear?.stats && typeof gear.stats === 'object' ? gear.stats : null;
  if (!s) return [];
  const tags = [];
  if (s.weaponType) tags.push(s.weaponType);
  const numericMap = isXianxia
    ? [
        ['atk', '攻'], ['def', '护'], ['maxHpBonus', '血'], ['rollMod', '斗法'],
        ['stealthMod', '敛息'], ['neiliBonus', '法力'], ['compBonus', '神识'],
        ['karmaBonus', '煞气'], ['notorietyMod', '风声']
      ]
    : [
        ['atk', '劲'], ['def', '护'], ['maxHpBonus', '血'], ['rollMod', '交手'],
        ['stealthMod', '隐匿'], ['neiliBonus', '内力'], ['compBonus', '悟性'],
        ['karmaBonus', '善恶'], ['notorietyMod', '恶名']
      ];
  for (const [key, label] of numericMap) {
    const val = Number(s[key]);
    if (s[key] !== undefined && Number.isFinite(val) && val !== 0) {
      tags.push(`${label}${formatSigned(val)}`);
    }
  }
  if (Array.isArray(s.traits)) {
    for (const trait of s.traits) {
      if (typeof trait === 'string' && trait.trim()) tags.push(trait.trim());
    }
  }
  return tags;
};

const COMPACT_EFFECT_ATTR_LABELS = {
  hp: '血', neili: '内', injury: '伤', comprehension: '悟', silver: '银', reputation: '望'
};

const XIANXIA_COMPACT_EFFECT_ATTR_LABELS = {
  lingli: '灵', neili: '修', hp: '血', injury: '毒', comprehension: '识',
  lifespan: '寿', silver: '石', reputation: '望'
};

const buildItemCompactEffect = (item, isXianxia = false) => {
  const eff = item?.effects && typeof item.effects === 'object' ? item.effects : null;
  if (!eff) return '';
  if (eff.attrDelta && typeof eff.attrDelta === 'object') {
    const labelMap = isXianxia ? XIANXIA_COMPACT_EFFECT_ATTR_LABELS : COMPACT_EFFECT_ATTR_LABELS;
    for (const [key, rawVal] of Object.entries(eff.attrDelta)) {
      const val = Number(rawVal);
      if (!Number.isFinite(val) || val === 0) continue;
      const isPositive = key === 'injury' ? val < 0 : val > 0;
      if (isPositive && labelMap[key]) {
        return `${labelMap[key]}${formatSigned(val)}`;
      }
    }
  }
  if (eff.nextRollBuff && typeof eff.nextRollBuff === 'object') {
    const rm = Number(eff.nextRollBuff.rollMod);
    if (Number.isFinite(rm) && rm !== 0) {
      return `${isXianxia ? '斗' : '战'}${formatSigned(rm)}`;
    }
  }
  if (typeof eff.unlockArtId === 'string' && eff.unlockArtId.trim()) {
    return isXianxia ? '功法' : '武学';
  }
  return '';
};

const buildItemEffectTags = (item, isXianxia = false) => {
  const eff = item?.effects && typeof item.effects === 'object' ? item.effects : null;
  if (!eff) return [];
  const attrLabels = isXianxia ? XIANXIA_EFFECT_ATTR_LABELS : EFFECT_ATTR_LABELS;
  const tags = [];
  if (eff.attrDelta && typeof eff.attrDelta === 'object') {
    for (const [key, rawVal] of Object.entries(eff.attrDelta)) {
      const val = Number(rawVal);
      if (Number.isFinite(val) && val !== 0) {
        tags.push(`${attrLabels[key] || key}${formatSigned(val)}`);
      }
    }
  }
  if (eff.nextRollBuff && typeof eff.nextRollBuff === 'object') {
    const rm = Number(eff.nextRollBuff.rollMod);
    if (Number.isFinite(rm) && rm !== 0) {
      tags.push(`${isXianxia ? '下次斗法' : '下次交手'}${formatSigned(rm)}`);
    }
  }
  if (typeof eff.unlockArtId === 'string' && eff.unlockArtId.trim()) {
    tags.push(isXianxia ? '研读解锁功法' : '研读解锁武学');
  }
  return tags;
};

const resolveCompendiumFallback = (kind, entry, isXianxia) => {
  if (!entry || typeof entry !== 'object') return null;
  if (isXianxia) {
    return lookupFanrenEntry(entry.id) || lookupFanrenEntry(entry.name) || null;
  }
  return findCompendiumEntry(kind, entry.id) || findCompendiumEntry(kind, entry.name) || null;
};

const enrichEntryForDisplay = (kind, entry, isXianxia) => {
  if (!entry || typeof entry !== 'object') return entry;
  const hasSummary = typeof entry.summary === 'string' && entry.summary.trim().length > 0;
  const hasHint = typeof entry.effectHint === 'string' && entry.effectHint.trim().length > 0;
  const hasEffects = Boolean(entry.effects && typeof entry.effects === 'object' && Object.keys(entry.effects).length > 0);
  const hasStats = Boolean(entry.stats && typeof entry.stats === 'object' && Object.keys(entry.stats).length > 0);
  if (hasSummary && (kind === 'equipment' ? hasStats : (hasHint || hasEffects))) return entry;
  const comp = resolveCompendiumFallback(kind, entry, isXianxia);
  if (!comp) return entry;
  return {
    ...entry,
    ...(!hasStats && comp.stats ? { stats: comp.stats } : {}),
    ...(!hasEffects && comp.effects ? { effects: comp.effects } : {}),
    ...(!hasHint && comp.effectHint ? { effectHint: comp.effectHint } : {}),
    ...(!hasSummary && comp.summary ? { summary: comp.summary } : {})
  };
};

const buildItemDescription = (item) => {
  const hint = typeof item?.effectHint === 'string' ? item.effectHint.trim() : '';
  const summary = typeof item?.summary === 'string' ? item.summary.trim() : '';
  if (hint && summary) {
    if (summary.includes(hint)) return summary;
    if (hint.includes(summary)) return hint;
    return `${hint} · ${summary}`;
  }
  return hint || summary || '';
};

export function DossierGearTab({
  equipment = {},
  bag = {},
  playerDossier = null,
  playerComprehension = 0,
  onEquipGear,
  onUnequipSlot,
  onInvokeGear,
  onQuickInsert,
  onUseItem,
  onDiscardItem,
  onPromoteCodex,
  promotedCodexIds,
  story = null,
  gameState = null,
  storyKey = '',
  isXianxia: isXianxiaProp
}) {
  const [confirmDiscardId, setConfirmDiscardId] = useState(null);
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [hoverTip, setHoverTip] = useState(null);

  useEffect(() => {
    if (!confirmDiscardId) return undefined;
    const timer = setTimeout(() => setConfirmDiscardId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDiscardId]);

  useEffect(() => {
    setActiveCategory('all');
    setSelectedEntry(null);
    setConfirmDiscardId(null);
    setHoverTip(null);
  }, [storyKey]);

  useEffect(() => {
    if (!hoverTip || typeof window === 'undefined') return undefined;
    const clearTip = () => setHoverTip(null);
    window.addEventListener('scroll', clearTip, true);
    window.addEventListener('resize', clearTip);
    return () => {
      window.removeEventListener('scroll', clearTip, true);
      window.removeEventListener('resize', clearTip);
    };
  }, [hoverTip]);

  const handleCellEnter = (entry, e) => {
    const el = e?.currentTarget;
    if (!el || typeof el.getBoundingClientRect !== 'function') return;
    const rect = el.getBoundingClientRect();
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const left = rect.right + 270 > vw
      ? Math.max(12, rect.left - 266)
      : rect.right + 10;
    const top = Math.max(12, Math.min(rect.top, vh - 220));
    setHoverTip({ entry, top, left });
  };

  const handleCellLeave = () => setHoverTip(null);

  const isXianxia = resolveIsXianxia({ isXianxia: isXianxiaProp, story, gameState, storyKey });
  const fanrenLookup = useMemo(() => (isXianxia ? createFanrenCompendiumLookup() : null), [isXianxia]);
  const slotLabels = isXianxia ? XIANXIA_SLOT_LABELS : WUXIA_SLOT_LABELS;
  const categoryMetaMap = isXianxia ? XIANXIA_ITEM_CATEGORY_META : ITEM_CATEGORY_META;
  const bagTabs = isXianxia ? XIANXIA_BAG_TABS : WUXIA_BAG_TABS;
  const safeEquipment = equipment && typeof equipment === 'object' ? equipment : {};
  const derivedStats = computeDerivedStats(playerDossier || { equipment: safeEquipment }, {
    isXianxia,
    storyId: story?.id || gameState?.storyId,
    genre: story?.genre || gameState?.genre
  });
  const maxActiveGears = isXianxia ? getXianxiaMaxActiveGears(playerComprehension) : 3;

  // 归一化已御/已佩装备列表
  const activeEntries = useMemo(() => {
    const eq = equipment && typeof equipment === 'object' ? equipment : {};
    const dossierActive = Array.isArray(playerDossier?.activeGears)
      ? playerDossier.activeGears.filter((g) => g && typeof g === 'object' && g.name)
      : ['weapon', 'armor', 'accessory'].map((k) => eq[k]).filter((g) => g && typeof g === 'object' && g.name);
    if (isXianxia) {
      return dossierActive.map((rawGear, idx) => {
        const gear = enrichEntryForDisplay('equipment', rawGear, true);
        const id = String(gear.id || gear.name || `active-gear-${idx}`);
        const tierMeta = resolveTierMeta(gear.tier, true);
        return {
          kind: 'activeGear',
          id,
          slotKey: gear.slot || 'weapon',
          slotLabel: slotLabels[gear.slot] || gear.slot || '法器',
          raw: rawGear,
          data: gear,
          tierMeta,
          tone: tierMeta.tone,
          compactBadge: buildGearCompactBadge(gear, true)
        };
      });
    }
    return WUXIA_EQUIP_SLOTS
      .map((slot) => {
        const rawGear = eq[slot.key];
        if (!rawGear || typeof rawGear !== 'object' || !rawGear.name) return null;
        const gear = enrichEntryForDisplay('equipment', rawGear, false);
        return {
          kind: 'activeGear',
          id: slot.key,
          slotKey: slot.key,
          slotLabel: slot.label,
          raw: rawGear,
          data: gear,
          tierMeta: resolveTierMeta(gear.tier, false),
          tone: 'gold',
          compactBadge: buildGearCompactBadge(gear, false)
        };
      })
      .filter(Boolean);
  }, [isXianxia, equipment, playerDossier?.activeGears, slotLabels]);

  const isActiveGearFull = isXianxia && activeEntries.length >= maxActiveGears;

  // 归一化储物袋/行囊全部物件
  const allBagEntries = useMemo(() => {
    const curBag = bag && typeof bag === 'object' ? bag : {};
    const gears = Array.isArray(curBag.gears) ? curBag.gears : [];
    const items = Array.isArray(curBag.items) ? curBag.items : [];
    const entries = [];
    gears.forEach((rawGear, idx) => {
      if (!rawGear || typeof rawGear !== 'object') return;
      const gear = enrichEntryForDisplay('equipment', rawGear, isXianxia);
      const id = String(gear.id || gear.name || `gear-${idx}`);
      const tierMeta = resolveTierMeta(gear.tier, isXianxia);
      entries.push({
        kind: 'bagGear',
        id,
        subCat: 'gear',
        stamp: '器',
        tone: tierMeta.tone,
        slotLabel: slotLabels[gear.slot] || gear.slot || (isXianxia ? '法器' : '器具'),
        raw: rawGear,
        data: gear,
        tierMeta,
        compactBadge: buildGearCompactBadge(gear, isXianxia)
      });
    });
    const preparedItems = [];
    const baseIdCounts = new Map();
    items.forEach((rawItem, idx) => {
      if (!rawItem || typeof rawItem !== 'object') return;
      const item = enrichEntryForDisplay('items', rawItem, isXianxia);
      const baseId = String(item.id || item.name || `item-${idx}`);
      baseIdCounts.set(baseId, (baseIdCounts.get(baseId) || 0) + 1);
      preparedItems.push({ rawItem, item, baseId, idx });
    });
    const seenItemIds = new Set();
    preparedItems.forEach(({ rawItem, item, baseId, idx }) => {
      const quality = resolveItemQuality(item, isXianxia);
      const rawQuality = typeof item.quality === 'string' ? item.quality.trim() : '';
      let id = (baseIdCounts.get(baseId) || 0) > 1 ? `${baseId}::${rawQuality}` : baseId;
      if (seenItemIds.has(id)) {
        id = `${id}::${idx}`;
      }
      seenItemIds.add(id);
      const subCat = classifyBagItem(item, isXianxia);
      const { stamp, tone } = resolveItemStamp(subCat, isXianxia, item.name);
      const qty = Number.isFinite(Number(item.qty)) ? Number(item.qty) : 1;
      entries.push({
        kind: 'bagItem',
        id,
        subCat,
        stamp,
        tone,
        quality,
        qualityPill: quality ? XIANXIA_QUALITY_PILL[quality] : null,
        qty,
        raw: rawItem,
        data: item,
        compactEffect: buildItemCompactEffect(item, isXianxia),
        compactBadge: `×${qty}`
      });
    });
    return entries;
  }, [bag, isXianxia, slotLabels]);

  const categoryCounts = useMemo(() => {
    const counts = { all: allBagEntries.length };
    for (const tab of bagTabs) {
      if (tab.key !== 'all') counts[tab.key] = 0;
    }
    for (const entry of allBagEntries) {
      if (counts[entry.subCat] !== undefined) counts[entry.subCat] += 1;
    }
    return counts;
  }, [allBagEntries, bagTabs]);

  const effectiveCategory = bagTabs.some((t) => t.key === activeCategory) ? activeCategory : 'all';

  const filteredEntries = useMemo(() => {
    if (effectiveCategory === 'all') return allBagEntries;
    return allBagEntries.filter((entry) => entry.subCat === effectiveCategory);
  }, [allBagEntries, effectiveCategory]);

  // 派生当前有效选中项：优先保留用户选中；失效则自动回退到当前分类第 1 项
  const resolvedEntry = useMemo(() => {
    if (selectedEntry) {
      if (selectedEntry.kind === 'dismissTop') {
        return filteredEntries.length > 0 ? filteredEntries[0] : null;
      }
      if (selectedEntry.kind === 'activeGear') {
        const found = activeEntries.find((e) => e.id === selectedEntry.id);
        if (found) return found;
      } else {
        const found = filteredEntries.find(
          (e) => e.kind === selectedEntry.kind && e.id === selectedEntry.id
        );
        if (found) return found;
      }
    }
    if (filteredEntries.length > 0) return filteredEntries[0];
    if (effectiveCategory === 'all' && activeEntries.length > 0) return activeEntries[0];
    return null;
  }, [selectedEntry, activeEntries, filteredEntries, effectiveCategory]);

  const isSelected = (kind, id) => Boolean(resolvedEntry && resolvedEntry.kind === kind && resolvedEntry.id === id);
  const isTopDetailActive = resolvedEntry?.kind === 'activeGear';

  const handleActiveGearClick = (entry) => {
    setConfirmDiscardId(null);
    if (isSelected('activeGear', entry.id)) {
      setSelectedEntry({ kind: 'dismissTop' });
    } else {
      setSelectedEntry({ kind: 'activeGear', id: entry.id });
    }
  };

  const renderPriceTag = (entry) => {
    if (!isXianxia || !entry) return null;
    const est = estimateItemPrice(entry, fanrenLookup);
    if (!est) return null;
    const rangeLabel = est.min === est.max ? `${est.min}` : `${est.min}~${est.max}`;
    const title = `坊市零售 ${rangeLabel} 灵石 · 百宝阁收购约 ${est.buybackMid} 灵石 · 鬼市约 ${est.blackMarketMid} 灵石`;
    return (
      <span className="jy-price-tag" title={title}>
        估 {rangeLabel} 灵石
      </span>
    );
  };

  const renderGearMeta = (gear, extraTag = null) => {
    const tierMeta = resolveTierMeta(gear.tier, isXianxia);
    const statTags = buildGearStatTags(gear, isXianxia);
    return (
      <div className="jy-dossier-tags-row">
        {extraTag && <span className="jy-dossier-tag">{extraTag}</span>}
        {tierMeta.label && (
          <span
            className="jy-dossier-tag jy-gear-tier-badge"
            data-tier={tierMeta.dataTier || undefined}
            style={tierMeta.style}
          >
            {tierMeta.label}
          </span>
        )}
        {statTags.length > 0 ? (
          statTags.map((tag, i) => (
            <span key={`${tag}-${i}`} className="jy-dossier-tag">{tag}</span>
          ))
        ) : isXianxia ? (
          <span className="jy-dossier-tag">待查属性</span>
        ) : (
          <span className="jy-dossier-bonus" title="基础器重评分加成">
            器重 {formatGearBonus(gear.gearBonus)}
          </span>
        )}
        {renderPriceTag(gear)}
      </div>
    );
  };

  const renderPromoteBtn = (bucket, entry) => {
    const id = entry?.id;
    const prefix = bucket === 'equipment' ? 'dyn_eq_' : 'dyn_item_';
    if (typeof id !== 'string' || !id.startsWith(prefix) || typeof onPromoteCodex !== 'function') {
      return null;
    }
    const promoted = isIdPromoted(id, promotedCodexIds);
    return (
      <button
        type="button"
        className="jy-dossier-mini-btn jy-dossier-promote-btn"
        disabled={promoted}
        title={promoted ? `「${entry.name}」已永久记入本剧本图鉴` : `将「${entry.name}」永久记入本剧本图鉴，后续回合与新开档均可沿用此设定`}
        aria-label={promoted ? `「${entry.name}」已入志` : `将「${entry.name}」收录入志`}
        onClick={() => onPromoteCodex(bucket, entry)}
      >
        {promoted ? '已入志' : '入志'}
      </button>
    );
  };

  const renderDiscardBtn = (entry) => {
    if (typeof onDiscardItem !== 'function') return null;
    const item = entry.data;
    const key = `${entry.kind}:${entry.id}`;
    const confirming = confirmDiscardId === key;
    return (
      <button
        type="button"
        className={`jy-dossier-mini-btn jy-dossier-discard-btn${confirming ? ' is-confirming' : ''}`}
        title={confirming ? `再次点击确认弃置「${item.name}」` : `弃置并从${isXianxia ? '储物袋' : '行囊'}清理「${item.name}」`}
        aria-label={confirming ? `确认弃置「${item.name}」` : `弃置「${item.name}」`}
        onClick={() => {
          if (confirming) {
            setConfirmDiscardId(null);
            onDiscardItem(item.id || item.name);
          } else {
            setConfirmDiscardId(key);
          }
        }}
      >
        {confirming ? '确认?' : '弃置'}
      </button>
    );
  };

  const renderDetailCard = (placement = 'bottom') => {
    const placementClass = placement === 'top' ? ' is-inline-top' : ' is-sticky';
    if (!resolvedEntry) {
      return (
        <div className={`jy-bag-detail-card is-empty${placementClass}`}>
          <p className="jy-bag-detail-empty">当前分类暂无物件</p>
        </div>
      );
    }

    if (resolvedEntry.kind === 'bagItem') {
      const item = resolvedEntry.data;
      const catMeta = categoryMetaMap[item.category] || {
        label: isXianxia ? '灵材杂物' : '杂物',
        actionText: null,
        actionTitle: ''
      };
      const effectTags = buildItemEffectTags(item, isXianxia);
      const itemDesc = buildItemDescription(item);
      const tooltip = itemDesc || item.name;

      return (
        <div className={`jy-bag-detail-card${placementClass}`} data-tone={resolvedEntry.tone}>
          <div className="jy-bag-detail-header">
            <div className="jy-bag-detail-title-group">
              <span className="jy-bag-detail-name">{item.name}</span>
              {resolvedEntry.quality && (
                <span className="jy-quality-badge" data-quality={resolvedEntry.quality}>
                  {resolvedEntry.quality}
                </span>
              )}
              <span className="jy-dossier-qty">×{resolvedEntry.qty}</span>
            </div>
            <span className="jy-dossier-cat-tag" data-category={item.category || 'curio'}>
              {catMeta.label}
            </span>
          </div>
          <div className="jy-dossier-tags-row">
            {effectTags.map((tag, i) => (
              <span key={`${tag}-${i}`} className="jy-dossier-tag">{tag}</span>
            ))}
            {renderPriceTag(item)}
          </div>
          {itemDesc ? (
            <div className="jy-dossier-item-desc">{itemDesc}</div>
          ) : (
            effectTags.length === 0 && (
              <div className="jy-dossier-item-desc is-muted">未录详述，可在剧情中探查用途</div>
            )
          )}
          <div className="jy-bag-detail-actions">
            {renderPromoteBtn('items', resolvedEntry.raw)}
            {renderDiscardBtn(resolvedEntry)}
            {catMeta.actionText ? (
              <button
                type="button"
                className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                title={typeof onUseItem === 'function' ? `${catMeta.actionText}「${item.name}」：${tooltip}` : `${catMeta.actionTitle}：${tooltip}`}
                aria-label={`${catMeta.actionText}「${item.name}」`}
                onClick={() => {
                  if (typeof onUseItem === 'function') {
                    onUseItem(item.id);
                  } else {
                    onQuickInsert?.({ kind: 'item', item });
                  }
                }}
              >
                {catMeta.actionText}
              </button>
            ) : (isXianxia && resolvedEntry.subCat === 'curio' && typeof onQuickInsert === 'function' && (
              <button
                type="button"
                className="jy-dossier-mini-btn jy-invoke-gear-btn"
                title={`将「${item.name}」填入行动输入框以催动/使用`}
                aria-label={`祭用「${item.name}」`}
                onClick={() => onQuickInsert({ kind: 'item', item })}
              >
                祭用
              </button>
            ))}
          </div>
        </div>
      );
    }

    const gear = resolvedEntry.data;
    const gearDesc = typeof gear.summary === 'string' ? gear.summary.trim() : '';
    const isActive = resolvedEntry.kind === 'activeGear';

    return (
      <div className={`jy-bag-detail-card${placementClass}`} data-tone={resolvedEntry.tone}>
        <div className="jy-bag-detail-header">
          <div className="jy-bag-detail-title-group">
            <span className="jy-bag-detail-name">{gear.name}</span>
            {isActive && (
              <span className="jy-bag-detail-equipped-pill">{isXianxia ? '御使中' : '已佩带'}</span>
            )}
          </div>
          <span className="jy-bag-detail-slot-tag">{resolvedEntry.slotLabel}</span>
        </div>
        {renderGearMeta(gear)}
        {gearDesc && <div className="jy-dossier-item-desc">{gearDesc}</div>}
        <div className="jy-bag-detail-actions">
          {placement === 'top' && (
            <button
              type="button"
              className="jy-dossier-mini-btn jy-bag-detail-close-btn"
              aria-label={`收起「${gear.name}」详情`}
              onClick={() => setSelectedEntry({ kind: 'dismissTop' })}
            >
              收起
            </button>
          )}
          {renderPromoteBtn('equipment', resolvedEntry.raw)}
          {isActive ? (
            isXianxia ? (
              <button
                type="button"
                className="jy-dossier-mini-btn"
                title={`收回「${gear.name}」入储物袋`}
                aria-label={`收回「${gear.name}」`}
                onClick={() => onUnequipSlot?.(gear.id || gear.name)}
              >
                收回
              </button>
            ) : (
              <button
                type="button"
                className="jy-dossier-mini-btn"
                title={`卸下${resolvedEntry.slotLabel}「${gear.name}」收入行囊`}
                aria-label={`卸下${resolvedEntry.slotLabel}「${gear.name}」`}
                onClick={() => onUnequipSlot?.(resolvedEntry.slotKey)}
              >
                卸下
              </button>
            )
          ) : (
            <>
              {renderDiscardBtn(resolvedEntry)}
              {isXianxia ? (
                <>
                  <button
                    type="button"
                    className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                    disabled={isActiveGearFull}
                    title={isActiveGearFull
                      ? '神识御器位已满，请先收回一件或直接点「祭出」临阵使用'
                      : `以神识御使「${gear.name}」`}
                    aria-label={`御使「${gear.name}」`}
                    onClick={() => onEquipGear?.(gear.id)}
                  >
                    御使
                  </button>
                  <button
                    type="button"
                    className="jy-dossier-mini-btn jy-invoke-gear-btn"
                    title="临阵祭出（本回合自动生效，耗灵力6）"
                    aria-label={`祭出「${gear.name}」`}
                    onClick={() => onInvokeGear?.(gear)}
                  >
                    祭出
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                  title={`佩带「${gear.name}」至${resolvedEntry.slotLabel}槽`}
                  aria-label={`佩带「${gear.name}」`}
                  onClick={() => onEquipGear?.(gear.id)}
                >
                  佩带
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  const renderHoverTooltip = () => {
    if (!hoverTip?.entry || typeof document === 'undefined' || !document.body) return null;
    const { entry, top, left } = hoverTip;
    const isItem = entry.kind === 'bagItem';
    const isActive = entry.kind === 'activeGear';
    const data = entry.data;
    const catMeta = isItem
      ? (categoryMetaMap[data.category] || { label: isXianxia ? '灵材杂物' : '杂物' })
      : null;
    const effectTags = isItem ? buildItemEffectTags(data, isXianxia) : [];
    const desc = isItem
      ? buildItemDescription(data)
      : (typeof data.summary === 'string' ? data.summary.trim() : '');

    return createPortal(
      <div
        className="jy-bag-hover-tooltip"
        role="tooltip"
        data-tone={entry.tone}
        style={{ top: `${top}px`, left: `${left}px` }}
      >
        <div className="jy-bag-hover-header">
          <div className="jy-bag-hover-title-group">
            <span className="jy-bag-hover-name">{data.name}</span>
            {isItem && entry.quality && (
              <span className="jy-quality-badge" data-quality={entry.quality}>
                {entry.quality}
              </span>
            )}
            {isItem && <span className="jy-dossier-qty">×{entry.qty}</span>}
            {isActive && (
              <span className="jy-bag-detail-equipped-pill">{isXianxia ? '御使中' : '已佩带'}</span>
            )}
          </div>
          {isItem ? (
            <span className="jy-dossier-cat-tag" data-category={data.category || 'curio'}>
              {catMeta.label}
            </span>
          ) : (
            <span className="jy-bag-detail-slot-tag">{entry.slotLabel}</span>
          )}
        </div>
        {isItem ? (
          <div className="jy-dossier-tags-row">
            {effectTags.map((tag, i) => (
              <span key={`${tag}-${i}`} className="jy-dossier-tag">{tag}</span>
            ))}
            {renderPriceTag(data)}
          </div>
        ) : (
          renderGearMeta(data)
        )}
        {desc ? (
          <div className="jy-dossier-item-desc jy-bag-hover-desc">{desc}</div>
        ) : (
          isItem && effectTags.length === 0 && (
            <div className="jy-dossier-item-desc is-muted jy-bag-hover-desc">未录详述，可在剧情中探查用途</div>
          )
        )}
      </div>,
      document.body
    );
  };

  const emptyActiveSlotsCount = isXianxia ? Math.max(0, maxActiveGears - activeEntries.length) : 0;

  return (
    <div className="jy-dossier-pane jy-bag-pane">
      {/* 装备衍生数值汇总 */}
      <div className="jy-dossier-card jy-derived-summary">
        <div className="jy-dossier-subrow">
          <span className="jy-dossier-tag">{isXianxia ? '攻伐' : '劲力'} {derivedStats.totalAtk}</span>
          <span className="jy-dossier-tag">{isXianxia ? '护体' : '护身'} {derivedStats.totalDef}</span>
          <span className="jy-dossier-tag">{isXianxia ? '斗法修正' : '交手修正'} {formatSigned(derivedStats.combatRollMod)}</span>
          <span className="jy-dossier-tag">气血加成 {formatSigned(derivedStats.maxHpBonus)}</span>
          {derivedStats.compBonus > 0 && (
            <span className="jy-dossier-tag">{isXianxia ? '神识加成' : '悟性加成'} {formatSigned(derivedStats.compBonus)}</span>
          )}
          {derivedStats.neiliBonus > 0 && (
            <span className="jy-dossier-tag">{isXianxia ? '法力加成' : '内力加成'} {formatSigned(derivedStats.neiliBonus)}</span>
          )}
        </div>
      </div>

      {/* 顶部常驻：修仙神识御器阵位 / 武侠佩身三槽 */}
      <div className="status-section jy-dossier-section jy-equipped-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '神识御器阵位' : '佩身装备'}</h3>
          {isXianxia && (
            <span
              className={`jy-active-gear-count${isActiveGearFull ? ' is-full' : ''}`}
              title="神识50→4件 · 100→5件 · 200→6件，主器100% + 副器35%协同，词条全生效"
            >
              已御 {activeEntries.length} / {maxActiveGears} 件
            </span>
          )}
        </div>

        {isXianxia ? (
          <>
            <div className="jy-equipped-grid">
              {activeEntries.map((entry) => {
                const selected = isSelected('activeGear', entry.id);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className={`jy-bag-cell jy-equipped-cell is-filled${selected ? ' is-selected' : ''}`}
                    data-tone={entry.tone}
                    data-tier={entry.tierMeta.dataTier || undefined}
                    aria-pressed={selected}
                    aria-label={`查看已御法器「${entry.data.name}」`}
                    onMouseEnter={(e) => handleCellEnter(entry, e)}
                    onMouseLeave={handleCellLeave}
                    onFocus={(e) => handleCellEnter(entry, e)}
                    onBlur={handleCellLeave}
                    onClick={() => handleActiveGearClick(entry)}
                  >
                    <span className="jy-bag-cell-stamp" data-tone={entry.tone}>器</span>
                    <span className="jy-bag-cell-name">{entry.data.name}</span>
                    {entry.compactBadge && (
                      <span className="jy-bag-cell-corner">{entry.compactBadge}</span>
                    )}
                  </button>
                );
              })}
              {Array.from({ length: emptyActiveSlotsCount }).map((_, idx) => (
                <div key={`empty-slot-${idx}`} className="jy-bag-cell jy-equipped-cell is-empty-slot">
                  <span className="jy-equipped-empty-plus">+ 空位</span>
                </div>
              ))}
            </div>
            {activeEntries.length === 0 && (
              <p className="jy-dossier-empty jy-equipped-hint">尚未御使法器，可从下方储物袋点选『御使』</p>
            )}
          </>
        ) : (
          <div className="jy-equipped-grid">
            {WUXIA_EQUIP_SLOTS.map((slot) => {
              const entry = activeEntries.find((e) => e.slotKey === slot.key);
              if (!entry) {
                return (
                  <div
                    key={slot.key}
                    className="jy-bag-cell jy-equipped-cell is-empty-slot"
                    title={`${slot.label}空悬未佩`}
                  >
                    <span className="jy-dossier-slot-label jy-equipped-slot-tag">{slot.label}</span>
                    <span className="jy-dossier-empty-slot">空悬未佩</span>
                  </div>
                );
              }
              const selected = isSelected('activeGear', entry.id);
              return (
                <button
                  key={slot.key}
                  type="button"
                  className={`jy-bag-cell jy-equipped-cell is-filled${selected ? ' is-selected' : ''}`}
                  data-tone="gold"
                  aria-pressed={selected}
                  aria-label={`查看${slot.label}「${entry.data.name}」`}
                  onMouseEnter={(e) => handleCellEnter(entry, e)}
                  onMouseLeave={handleCellLeave}
                  onFocus={(e) => handleCellEnter(entry, e)}
                  onBlur={handleCellLeave}
                  onClick={() => handleActiveGearClick(entry)}
                >
                  <span className="jy-dossier-slot-label jy-equipped-slot-tag">{slot.label}</span>
                  <span className="jy-bag-cell-name">{entry.data.name}</span>
                  {entry.compactBadge && (
                    <span className="jy-bag-cell-corner">{entry.compactBadge}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* 选中顶部已御法器/佩身装备时，就近直接展开详情卡，免下拉 */}
        {isTopDetailActive && renderDetailCard('top')}
      </div>

      {/* 中部：自动分类页签 + 3 列古风百宝格 */}
      <div className="status-section jy-dossier-section jy-bag-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '储物百宝格' : '行囊百宝格'}</h3>
        </div>

        <div className="jy-bag-cat-tabs" role="tablist" aria-label={isXianxia ? '储物袋分类' : '行囊分类'}>
          {bagTabs.map((tab) => {
            const count = categoryCounts[tab.key] || 0;
            const active = effectiveCategory === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                className={`jy-bag-cat-pill${active ? ' is-active' : ''}${count === 0 ? ' is-empty' : ''}`}
                onClick={() => {
                  setActiveCategory(tab.key);
                  setSelectedEntry(null);
                  setConfirmDiscardId(null);
                  setHoverTip(null);
                }}
              >
                <span>{tab.label}</span>
                <span className="jy-bag-cat-count">{count}</span>
              </button>
            );
          })}
        </div>

        {filteredEntries.length === 0 ? (
          <div className="jy-bag-grid-empty">
            {allBagEntries.length === 0
              ? (isXianxia ? '储物袋空空，未携灵器丹符' : '行囊空空，未携器具杂物')
              : '当前分类暂无物件'}
          </div>
        ) : (
          <div className="jy-bag-grid">
            {filteredEntries.map((entry) => {
              const selected = isSelected(entry.kind, entry.id);
              return (
                <button
                  key={`${entry.kind}:${entry.id}`}
                  type="button"
                  className={`jy-bag-cell${selected ? ' is-selected' : ''}`}
                  data-tone={entry.tone}
                  data-kind={entry.kind}
                  data-tier={entry.tierMeta?.dataTier || undefined}
                  aria-pressed={selected}
                  aria-label={`查看「${entry.data.name}」`}
                  onMouseEnter={(e) => handleCellEnter(entry, e)}
                  onMouseLeave={handleCellLeave}
                  onFocus={(e) => handleCellEnter(entry, e)}
                  onBlur={handleCellLeave}
                  onClick={() => {
                    setSelectedEntry({ kind: entry.kind, id: entry.id });
                    setConfirmDiscardId(null);
                  }}
                >
                  <span className="jy-bag-cell-top">
                    <span className="jy-bag-cell-stamp" data-tone={entry.tone}>{entry.stamp}</span>
                    {entry.qualityPill && (
                      <span className="jy-bag-quality-pill" data-quality={entry.quality}>
                        {entry.qualityPill}
                      </span>
                    )}
                  </span>
                  <span className="jy-bag-cell-name">{entry.data.name}</span>
                  <span className="jy-bag-cell-footer">
                    {entry.compactEffect && (
                      <span className="jy-bag-cell-eff" data-tone={entry.tone}>{entry.compactEffect}</span>
                    )}
                    {entry.compactBadge && (
                      <span className="jy-bag-cell-corner">{entry.compactBadge}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 底部：选中储物袋物品/法器时吸底展示详情卡 */}
      {!isTopDetailActive && renderDetailCard('bottom')}

      {/* 鼠标悬停侧边古风 Game Tooltip 浮窗 */}
      {renderHoverTooltip()}
    </div>
  );
}

export default DossierGearTab;
