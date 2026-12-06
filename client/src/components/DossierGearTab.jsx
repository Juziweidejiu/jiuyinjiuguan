import React from 'react';
import { computeDerivedStats } from '../utils/dossierEngine';

const EQUIP_SLOTS = [
  { key: 'weapon', label: '兵刃' },
  { key: 'armor', label: '护甲' },
  { key: 'accessory', label: '饰品' }
];

const SLOT_LABELS = {
  weapon: '兵刃',
  armor: '护甲',
  accessory: '饰品'
};

const GEAR_TIER_LABELS = {
  寻常: '凡品',
  精良: '良品',
  传世: '奇珍'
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

const ITEM_CATEGORY_META = {
  consumable: { label: '丹药饮馔', actionText: '使用', actionTitle: '取出使用并填入输入框' },
  manual: { label: '书册', actionText: '研读', actionTitle: '翻阅研读并填入输入框' },
  curio: { label: '奇珍', actionText: null, actionTitle: '' }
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

const resolveTierLabel = (tier) => (tier ? (GEAR_TIER_LABELS[tier] || tier) : '');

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

const buildGearStatTags = (gear) => {
  const s = gear?.stats && typeof gear.stats === 'object' ? gear.stats : null;
  if (!s) return [];
  const tags = [];
  if (s.weaponType) tags.push(s.weaponType);
  const numericMap = [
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

const buildItemEffectTags = (item) => {
  const eff = item?.effects && typeof item.effects === 'object' ? item.effects : null;
  if (!eff) return [];
  const tags = [];
  if (eff.attrDelta && typeof eff.attrDelta === 'object') {
    for (const [key, rawVal] of Object.entries(eff.attrDelta)) {
      const val = Number(rawVal);
      if (Number.isFinite(val) && val !== 0) {
        tags.push(`${EFFECT_ATTR_LABELS[key] || key}${formatSigned(val)}`);
      }
    }
  }
  if (eff.nextRollBuff && typeof eff.nextRollBuff === 'object') {
    const rm = Number(eff.nextRollBuff.rollMod);
    if (Number.isFinite(rm) && rm !== 0) {
      tags.push(`下次交手${formatSigned(rm)}`);
    }
  }
  if (typeof eff.unlockArtId === 'string' && eff.unlockArtId.trim()) {
    tags.push('研读解锁武学');
  }
  return tags;
};

const buildItemTooltip = (item) => {
  const parts = [];
  if (item.effectHint) parts.push(item.effectHint);
  if (item.summary) parts.push(item.summary);
  return parts.join(' · ') || item.name;
};

export function DossierGearTab({
  equipment = {},
  bag = {},
  playerDossier = null,
  onEquipGear,
  onUnequipSlot,
  onQuickInsert,
  onUseItem,
  onPromoteCodex,
  promotedCodexIds
}) {
  const safeEquipment = equipment && typeof equipment === 'object' ? equipment : {};
  const safeBag = bag && typeof bag === 'object' ? bag : {};
  const bagGears = Array.isArray(safeBag.gears) ? safeBag.gears : [];
  const bagItems = Array.isArray(safeBag.items) ? safeBag.items : [];
  const derivedStats = computeDerivedStats(playerDossier || { equipment: safeEquipment });

  const renderGearMeta = (gear, extraTag = null) => {
    const tierLabel = resolveTierLabel(gear.tier);
    const statTags = buildGearStatTags(gear);
    return (
      <div className="jy-dossier-equip-info">
        <span className="jy-dossier-name">{gear.name}</span>
        {extraTag && <span className="jy-dossier-tag">{extraTag}</span>}
        {tierLabel && <span className="jy-dossier-tag">{tierLabel}</span>}
        {statTags.length > 0 ? (
          statTags.map((tag, i) => (
            <span key={`${tag}-${i}`} className="jy-dossier-tag">{tag}</span>
          ))
        ) : (
          <span className="jy-dossier-bonus">{formatGearBonus(gear.gearBonus)}</span>
        )}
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
        className="jy-dossier-mini-btn"
        disabled={promoted}
        title={promoted ? `「${entry.name}」已收录入志` : `将「${entry.name}」收录入志`}
        aria-label={promoted ? `「${entry.name}」已入志` : `将「${entry.name}」收录入志`}
        onClick={() => onPromoteCodex(bucket, entry)}
      >
        {promoted ? '已入志' : '收录入志'}
      </button>
    );
  };

  return (
    <div className="jy-dossier-pane">
      {/* 装备衍生数值汇总 */}
      <div className="jy-dossier-card jy-derived-summary">
        <div className="jy-dossier-subrow">
          <span className="jy-dossier-tag">劲力 {derivedStats.totalAtk}</span>
          <span className="jy-dossier-tag">护身 {derivedStats.totalDef}</span>
          <span className="jy-dossier-tag">交手修正 {formatSigned(derivedStats.combatRollMod)}</span>
          <span className="jy-dossier-tag">气血加成 {formatSigned(derivedStats.maxHpBonus)}</span>
        </div>
      </div>

      {/* 佩身装备三槽 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">佩身装备</h3>
        </div>

        <div className="jy-dossier-list">
          {EQUIP_SLOTS.map((slot) => {
            const gear = safeEquipment[slot.key];
            const hasGear = Boolean(gear && typeof gear === 'object' && gear.name);

            return (
              <div
                key={slot.key}
                className={`jy-dossier-equip-slot${hasGear ? ' is-filled' : ' is-empty'}`}
                title={hasGear ? (gear.summary || gear.name) : `${slot.label}空悬未佩`}
              >
                <span className="jy-dossier-slot-label">{slot.label}</span>
                {hasGear ? (
                  <div className="jy-dossier-equip-body">
                    {renderGearMeta(gear)}
                    <div className="jy-dossier-actions">
                      {renderPromoteBtn('equipment', gear)}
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
                ) : (
                  <span className="jy-dossier-empty-slot">空悬未佩</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 行囊备用器具 */}
      <div className="status-section jy-dossier-section">
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
          <h3 className="jy-heading-text">行囊器具</h3>
        </div>

        {bagGears.length === 0 ? (
          <p className="jy-dossier-empty">行囊内无备用兵刃护具</p>
        ) : (
          <div className="jy-dossier-list">
            {bagGears.map((gear, idx) => {
              if (!gear || typeof gear !== 'object') return null;
              const gearKey = gear.id || gear.name || `gear-${idx}`;
              const slotLabel = SLOT_LABELS[gear.slot] || gear.slot || '器具';

              return (
                <div
                  key={gearKey}
                  className="jy-dossier-card jy-dossier-gear-card"
                  title={gear.summary || gear.name}
                >
                  <div className="jy-dossier-row">
                    {renderGearMeta(gear, slotLabel)}
                    <div className="jy-dossier-actions">
                      {renderPromoteBtn('equipment', gear)}
                      <button
                        type="button"
                        className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                        title={`佩带「${gear.name}」至${slotLabel}槽`}
                        aria-label={`佩带「${gear.name}」`}
                        onClick={() => onEquipGear?.(gear.id)}
                      >
                        佩带
                      </button>
                    </div>
                  </div>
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
          <h3 className="jy-heading-text">丹药书册</h3>
        </div>

        {bagItems.length === 0 ? (
          <p className="jy-dossier-empty">随身空空，未携丹药秘札</p>
        ) : (
          <div className="jy-dossier-list">
            {bagItems.map((item, idx) => {
              if (!item || typeof item !== 'object') return null;
              const itemKey = item.id || item.name || `item-${idx}`;
              const catMeta = ITEM_CATEGORY_META[item.category] || {
                label: '杂物',
                actionText: null,
                actionTitle: ''
              };
              const qty = Number.isFinite(Number(item.qty)) ? Number(item.qty) : 1;
              const tooltip = buildItemTooltip(item);
              const effectTags = buildItemEffectTags(item);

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
                      <span className="jy-dossier-cat-tag" data-category={item.category || 'curio'}>
                        {catMeta.label}
                      </span>
                      {effectTags.map((tag, i) => (
                        <span key={`${tag}-${i}`} className="jy-dossier-tag">{tag}</span>
                      ))}
                    </div>
                    <div className="jy-dossier-actions">
                      {renderPromoteBtn('items', item)}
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
