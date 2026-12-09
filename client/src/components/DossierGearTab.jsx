import React, { useEffect, useMemo, useState } from 'react';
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

const XIANXIA_EQUIP_SLOTS = [
  { key: 'weapon', label: '攻伐法器' },
  { key: 'armor', label: '护体法宝' },
  { key: 'accessory', label: '灵饰法宝' }
];

const WUXIA_SLOT_LABELS = {
  weapon: '兵刃',
  armor: '护甲',
  accessory: '饰品'
};

const XIANXIA_SLOT_LABELS = {
  weapon: '攻伐法器',
  armor: '护体法宝',
  accessory: '灵饰法宝'
};

const GEAR_TIER_LABELS = {
  寻常: '凡品',
  精良: '良品',
  传世: '奇珍'
};

const XIANXIA_TIER_ALIAS = {
  '1档·下品': '下品法器',
  中品法器: '下品法器',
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
  上品法器: { color: 'var(--jy-indigo)', background: 'var(--jy-indigo-soft)', borderColor: 'rgba(48, 79, 128, 0.38)' },
  符宝: { color: 'var(--jy-gold)', background: 'var(--jy-gold-soft)', borderColor: 'var(--jy-gold)', fontWeight: 700 },
  法宝: { color: 'var(--jy-crimson)', background: 'var(--jy-crimson-soft)', borderColor: 'var(--jy-crimson)', fontWeight: 700 }
};

const EFFECT_ATTR_LABELS = {
  hp: '气血',
  injury: '内伤',
  neili: '内力',
  comprehension: '悟性',
  silver: '银两',
  reputation: '声望',
  karma: '善恶',
  notoriety: '恶名'
};

const XIANXIA_EFFECT_ATTR_LABELS = {
  hp: '气血',
  lingli: '灵力',
  injury: '丹毒',
  neili: '修为',
  comprehension: '神识',
  silver: '灵石',
  lifespan: '寿元',
  reputation: '道号声望',
  karma: '煞气',
  notoriety: '追杀风声'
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
  if (!tier) return { label: '', dataTier: null, style: undefined };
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
      style: XIANXIA_TIER_STYLES[mappedXianxia]
    };
  }
  return {
    label: GEAR_TIER_LABELS[tier] || tier,
    dataTier: null,
    style: undefined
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

const buildGearStatTags = (gear, isXianxia = false) => {
  const s = gear?.stats && typeof gear.stats === 'object' ? gear.stats : null;
  if (!s) return [];
  const tags = [];
  if (s.weaponType) tags.push(s.weaponType);
  const numericMap = isXianxia
    ? [
        ['atk', '攻'],
        ['def', '护'],
        ['maxHpBonus', '血'],
        ['rollMod', '斗法'],
        ['stealthMod', '敛息'],
        ['neiliBonus', '法力'],
        ['compBonus', '神识'],
        ['karmaBonus', '煞气'],
        ['notorietyMod', '风声']
      ]
    : [
        ['atk', '劲'],
        ['def', '护'],
        ['maxHpBonus', '血'],
        ['rollMod', '交手'],
        ['stealthMod', '隐匿'],
        ['neiliBonus', '内力'],
        ['compBonus', '悟性'],
        ['karmaBonus', '善恶'],
        ['notorietyMod', '恶名']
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

const buildItemTooltip = (item) => {
  const desc = buildItemDescription(item);
  return desc || item.name;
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

  useEffect(() => {
    if (!confirmDiscardId) return undefined;
    const timer = setTimeout(() => setConfirmDiscardId(null), 3000);
    return () => clearTimeout(timer);
  }, [confirmDiscardId]);

  const isXianxia = resolveIsXianxia({ isXianxia: isXianxiaProp, story, gameState, storyKey });
  const fanrenLookup = useMemo(() => (isXianxia ? createFanrenCompendiumLookup() : null), [isXianxia]);
  const equipSlots = isXianxia ? XIANXIA_EQUIP_SLOTS : WUXIA_EQUIP_SLOTS;
  const slotLabels = isXianxia ? XIANXIA_SLOT_LABELS : WUXIA_SLOT_LABELS;
  const categoryMetaMap = isXianxia ? XIANXIA_ITEM_CATEGORY_META : ITEM_CATEGORY_META;
  const safeEquipment = equipment && typeof equipment === 'object' ? equipment : {};
  const safeBag = bag && typeof bag === 'object' ? bag : {};
  const bagGears = Array.isArray(safeBag.gears) ? safeBag.gears : [];
  const bagItems = Array.isArray(safeBag.items) ? safeBag.items : [];
  const derivedStats = computeDerivedStats(playerDossier || { equipment: safeEquipment }, {
    isXianxia,
    storyId: story?.id || gameState?.storyId,
    genre: story?.genre || gameState?.genre
  });
  const maxActiveGears = isXianxia ? getXianxiaMaxActiveGears(playerComprehension) : 3;
  const activeGears = !isXianxia
    ? []
    : (Array.isArray(playerDossier?.activeGears)
      ? playerDossier.activeGears.filter((g) => g && typeof g === 'object' && g.name)
      : ['weapon', 'armor', 'accessory']
          .map((k) => safeEquipment[k])
          .filter((g) => g && typeof g === 'object' && g.name));
  const isActiveGearFull = isXianxia && activeGears.length >= maxActiveGears;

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

  return (
    <div className="jy-dossier-pane">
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

      {/* 佩身装备三槽 / 修仙神识御器阵位 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '神识御器阵位' : '佩身装备'}</h3>
          {isXianxia && (
            <span
              className={`jy-active-gear-count${isActiveGearFull ? ' is-full' : ''}`}
              title="神识50→4件 · 100→5件 · 200→6件，主器100% + 副器35%协同，词条全生效"
            >
              已御 {activeGears.length} / {maxActiveGears} 件
            </span>
          )}
        </div>

        {isXianxia ? (
          activeGears.length === 0 ? (
            <p className="jy-dossier-empty">尚未御使法器，可从下方储物袋点选『御使』</p>
          ) : (
            <div className="jy-dossier-list">
              {activeGears.map((rawGear, idx) => {
                const gear = enrichEntryForDisplay('equipment', rawGear, true);
                const gearKey = gear.id || gear.name || `active-gear-${idx}`;
                const slotLabel = slotLabels[gear.slot] || gear.slot || '法器';
                const gearDesc = typeof gear.summary === 'string' ? gear.summary.trim() : '';

                return (
                  <div
                    key={gearKey}
                    className="jy-dossier-equip-slot is-filled"
                    title={gearDesc || gear.name}
                  >
                    <div className="jy-dossier-row">
                      <div className="jy-dossier-equip-info">
                        <span className="jy-dossier-slot-label">{slotLabel}</span>
                        <span className="jy-dossier-name">{gear.name}</span>
                      </div>
                      <div className="jy-dossier-actions">
                        {renderPromoteBtn('equipment', rawGear)}
                        <button
                          type="button"
                          className="jy-dossier-mini-btn"
                          title={`收回「${gear.name}」入储物袋`}
                          aria-label={`收回「${gear.name}」`}
                          onClick={() => onUnequipSlot?.(gear.id || gear.name)}
                        >
                          收回
                        </button>
                      </div>
                    </div>
                    {renderGearMeta(gear)}
                    {gearDesc && (
                      <div className="jy-dossier-item-desc">{gearDesc}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="jy-dossier-list">
            {equipSlots.map((slot) => {
              const rawGear = safeEquipment[slot.key];
              const hasGear = Boolean(rawGear && typeof rawGear === 'object' && rawGear.name);
              const gear = hasGear ? enrichEntryForDisplay('equipment', rawGear, isXianxia) : null;
              const gearDesc = gear && typeof gear.summary === 'string' ? gear.summary.trim() : '';

              return (
                <div
                  key={slot.key}
                  className={`jy-dossier-equip-slot${hasGear ? ' is-filled' : ' is-empty'}`}
                  title={hasGear ? (gearDesc || gear.name) : `${slot.label}空悬未佩`}
                >
                  {hasGear ? (
                    <>
                      <div className="jy-dossier-row">
                        <div className="jy-dossier-equip-info">
                          <span className="jy-dossier-slot-label">{slot.label}</span>
                          <span className="jy-dossier-name">{gear.name}</span>
                        </div>
                        <div className="jy-dossier-actions">
                          {renderPromoteBtn('equipment', rawGear)}
                          <button
                            type="button"
                            className="jy-dossier-mini-btn"
                            title={`卸下${slot.label}「${gear.name}」收入行囊`}
                            aria-label={`卸下${slot.label}「${gear.name}」`}
                            onClick={() => onUnequipSlot?.(slot.key)}
                          >
                            卸下
                          </button>
                        </div>
                      </div>
                      {renderGearMeta(gear)}
                      {gearDesc && (
                        <div className="jy-dossier-item-desc">{gearDesc}</div>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="jy-dossier-slot-label">{slot.label}</span>
                      <span className="jy-dossier-empty-slot">空悬未佩</span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 行囊备用器具 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '储物法器' : '行囊器具'}</h3>
        </div>

        {bagGears.length === 0 ? (
          <p className="jy-dossier-empty">{isXianxia ? '储物袋内无备用灵器法宝' : '行囊内无备用兵刃护具'}</p>
        ) : (
          <div className="jy-dossier-list">
            {bagGears.map((rawGear, idx) => {
              if (!rawGear || typeof rawGear !== 'object') return null;
              const gear = enrichEntryForDisplay('equipment', rawGear, isXianxia);
              const gearKey = gear.id || gear.name || `gear-${idx}`;
              const slotLabel = slotLabels[gear.slot] || gear.slot || (isXianxia ? '法器' : '器具');
              const gearDesc = typeof gear.summary === 'string' ? gear.summary.trim() : '';

              return (
                <div
                  key={gearKey}
                  className="jy-dossier-card jy-dossier-gear-card"
                  title={gearDesc || gear.name}
                >
                  <div className="jy-dossier-row">
                    <div className="jy-dossier-equip-info">
                      <span className="jy-dossier-name">{gear.name}</span>
                    </div>
                    <div className="jy-dossier-actions">
                      {renderPromoteBtn('equipment', rawGear)}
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
                          title={`佩带「${gear.name}」至${slotLabel}槽`}
                          aria-label={`佩带「${gear.name}」`}
                          onClick={() => onEquipGear?.(gear.id)}
                        >
                          佩带
                        </button>
                      )}
                    </div>
                  </div>
                  {renderGearMeta(gear, slotLabel)}
                  {gearDesc && (
                    <div className="jy-dossier-item-desc">{gearDesc}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 丹药书册与杂物 */}
      <div className="status-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '丹符玉简' : '丹药书册'}</h3>
        </div>

        {bagItems.length === 0 ? (
          <p className="jy-dossier-empty">{isXianxia ? '储物袋空空，未携丹符灵材' : '随身空空，未携丹药秘札'}</p>
        ) : (
          <div className="jy-dossier-list">
            {bagItems.map((rawItem, idx) => {
              if (!rawItem || typeof rawItem !== 'object') return null;
              const item = enrichEntryForDisplay('items', rawItem, isXianxia);
              const itemKey = item.id || item.name || `item-${idx}`;
              const catMeta = categoryMetaMap[item.category] || {
                label: isXianxia ? '灵材杂物' : '杂物',
                actionText: null,
                actionTitle: ''
              };
              const qty = Number.isFinite(Number(item.qty)) ? Number(item.qty) : 1;
              const tooltip = buildItemTooltip(item);
              const effectTags = buildItemEffectTags(item, isXianxia);
              const itemDesc = buildItemDescription(item);

              return (
                <div
                  key={itemKey}
                  className="jy-dossier-card jy-dossier-item-card"
                  title={tooltip}
                >
                  <div className="jy-dossier-row">
                    <div className="jy-dossier-equip-info">
                      <span className="jy-dossier-name">{item.name}</span>
                      <span className="jy-dossier-qty">×{qty}</span>
                    </div>
                    <div className="jy-dossier-actions">
                      {renderPromoteBtn('items', rawItem)}
                      {typeof onDiscardItem === 'function' && (
                        <button
                          type="button"
                          className={`jy-dossier-mini-btn jy-dossier-discard-btn${confirmDiscardId === itemKey ? ' is-confirming' : ''}`}
                          title={confirmDiscardId === itemKey ? `再次点击确认弃置「${item.name}」` : `弃置并从${isXianxia ? '储物袋' : '行囊'}清理「${item.name}」`}
                          aria-label={confirmDiscardId === itemKey ? `确认弃置「${item.name}」` : `弃置「${item.name}」`}
                          onClick={() => {
                            if (confirmDiscardId === itemKey) {
                              setConfirmDiscardId(null);
                              onDiscardItem(item.id || item.name);
                            } else {
                              setConfirmDiscardId(itemKey);
                            }
                          }}
                        >
                          {confirmDiscardId === itemKey ? '确认?' : '弃置'}
                        </button>
                      )}
                      {catMeta.actionText && (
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
                      )}
                    </div>
                  </div>
                  <div className="jy-dossier-tags-row">
                    <span className="jy-dossier-cat-tag" data-category={item.category || 'curio'}>
                      {catMeta.label}
                    </span>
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
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default DossierGearTab;
