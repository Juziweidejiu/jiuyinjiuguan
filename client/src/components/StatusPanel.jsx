import React, { useEffect, useState } from 'react';
import { getEffectiveAttrMax } from '../utils/gameState';
import {
  computeDerivedStats,
  createEmptyPlayerDossier,
  sanitizeXianxiaCrafts,
  XIANXIA_CRAFT_KEYS,
  XIANXIA_CRAFT_META,
  getCraftTierInfo,
  getXianxiaRealmInfo,
  sanitizeXianxiaAbode,
  getAbodeDefenseProfile
} from '../utils/dossierEngine';
import { FANREN_HERB_SEEDS } from '../utils/fanrenCompendium';
import DossierMartialTab from './DossierMartialTab';
import DossierGearTab from './DossierGearTab';
import WorldSituationPanel from './WorldSituationPanel';

const SECT_RANK_LABELS = {
  none: '散人',
  outer: '外门',
  inner: '内门',
  core: '真传',
  graduated: '客卿'
};

const NEGATIVE_ATTR_KEYS = new Set(['injury', 'karma', 'notoriety']);
const VALID_DOSSIER_TABS = new Set(['stats', 'martial', 'gear', 'abode']);

const ABODE_FORMATION_ROLE_LABELS = {
  conceal: '隐匿',
  ward: '防护',
  gather: '聚灵'
};

const ABODE_FORMATION_STATUS_LABELS = {
  active: '稳固',
  damaged: '受损',
  broken: '已破'
};

const isFormationBagItem = (item) => {
  if (!item || typeof item !== 'object') return false;
  const id = typeof item.id === 'string' ? item.id : '';
  const name = typeof item.name === 'string' ? item.name : '';
  const cat = typeof item.category === 'string' ? item.category : '';
  return (
    cat === 'formation'
    || cat === '阵盘'
    || id.startsWith('array_')
    || /阵盘|阵旗/.test(name)
  );
};

const formatSigned = (num) => {
  const n = Number(num) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
};

const getAttrTone = (key = '', name = '') => {
  const token = `${key} ${name}`.toLowerCase();
  if (/hp|qi|blood|injury|health|气血|生命|伤势/.test(token)) return 'crimson';
  if (/lingli|灵力/.test(token)) return 'indigo';
  if (/neili|mana|inner|内力|真气|修为|法力/.test(token)) return 'jade';
  if (/comp|martial|exp|karma|武学|心得|悟|侠义|善恶|神识/.test(token)) return 'indigo';
  return 'gold';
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

export function StatusPanel({
  playerAttributes = {},
  playerAttributeMax = {},
  globalAttributes = [],
  npcs = {},
  currentTime = '第1天 开始',
  currentLocation = '未知地点',
  questStatus = '探索世界',
  playerInnerThought = '',
  playerShortTermGoal = '',
  playerLongTermGoal = '',
  activeNpcs = [],
  chaosLevel = 20,
  worldClocks = [],
  layoutMode = 'full',
  storyKey = '',
  drawingStatus = null,
  enableDossier = false,
  playerDossier = null,
  onSwitchNeigong,
  onPreviewRespecNeigong,
  onRespecNeigong,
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
  isXianxia: isXianxiaProp,
  lastAttrDeltas = {},
  lastCraftDeltas = {},
  abode = null,
  onDeployAbodeFormation,
  onPlantAbodeHerb,
  onHarvestAbodeHerb,
  abodeBusy = false,
  abodeFeedback = '',
  controlledTab = null,
  onTabChange = null,
  hideInternalTabs = false,
  hasWorldMap = false,
  onOpenWorldMap = null,
  onAbsorbSpiritStone,
  absorbingSpiritStone = false
}) {
  const [activeTab, setActiveTab] = useState('stats');
  const [craftsExpanded, setCraftsExpanded] = useState(true);
  const [abodeExpanded, setAbodeExpanded] = useState(true);
  const [deployPanelOpen, setDeployPanelOpen] = useState(false);
  const [plantingSlotIndex, setPlantingSlotIndex] = useState(null);
  const isXianxia = resolveIsXianxia({ isXianxia: isXianxiaProp, story, gameState, storyKey });

  useEffect(() => {
    setActiveTab('stats');
    setDeployPanelOpen(false);
    setPlantingSlotIndex(null);
  }, [storyKey]);

  const showCharacter = layoutMode !== 'world';
  const showWorld = layoutMode !== 'character';

  const emptyDossier = createEmptyPlayerDossier();
  const safeDossier = playerDossier && typeof playerDossier === 'object'
    ? {
        martialArts: Array.isArray(playerDossier.martialArts) ? playerDossier.martialArts : emptyDossier.martialArts,
        neigong: playerDossier.neigong && typeof playerDossier.neigong === 'object' ? playerDossier.neigong : emptyDossier.neigong,
        equipment: playerDossier.equipment && typeof playerDossier.equipment === 'object' ? playerDossier.equipment : emptyDossier.equipment,
        ...(Array.isArray(playerDossier.activeGears) ? { activeGears: playerDossier.activeGears } : {}),
        bag: playerDossier.bag && typeof playerDossier.bag === 'object' ? playerDossier.bag : emptyDossier.bag,
        sectProfile: playerDossier.sectProfile && typeof playerDossier.sectProfile === 'object'
          ? playerDossier.sectProfile
          : emptyDossier.sectProfile,
        blueprints: Array.isArray(playerDossier.blueprints) ? playerDossier.blueprints : [],
        ...(isXianxia || playerDossier.crafts ? { crafts: sanitizeXianxiaCrafts(playerDossier.crafts) } : {})
      }
    : (isXianxia ? { ...emptyDossier, blueprints: [], crafts: sanitizeXianxiaCrafts(null) } : { ...emptyDossier, blueprints: [] });

  const sectProfile = safeDossier.sectProfile || emptyDossier.sectProfile;
  const rawSectName = typeof sectProfile.sectName === 'string' ? sectProfile.sectName.trim() : '';
  const sectName = isXianxia
    ? ((!rawSectName || rawSectName === '江湖散人' || rawSectName === '散修' || sectProfile.sectId === 'none')
        ? '散修'
        : (rawSectName.startsWith('宗门') ? rawSectName : `宗门·${rawSectName}`))
    : (rawSectName || '江湖散人');
  const sectRankLabel = (isXianxia && (!sectProfile.rank || sectProfile.rank === 'none'))
    ? '散修'
    : (SECT_RANK_LABELS[sectProfile.rank] || (sectProfile.rank ? sectProfile.rank : '散人'));
  const isSectTraitor = sectProfile.status === 'traitor';
  const isSectActive = sectProfile.status === 'active';
  const sectContribution = Number.isFinite(Number(sectProfile.contribution)) ? Number(sectProfile.contribution) : 0;
  const derivedStats = computeDerivedStats(safeDossier, {
    isXianxia,
    storyId: story?.id || gameState?.storyId,
    genre: story?.genre || gameState?.genre
  });
  const traitBonuses = derivedStats.traitBonuses || {};
  const atkTooltip = traitBonuses.armorPiercing > 0 ? `词条生效：破甲 +${traitBonuses.armorPiercing}` : undefined;
  const defTipParts = [];
  if (derivedStats.maxHpBonus > 0) defTipParts.push(`气血上限 +${derivedStats.maxHpBonus}`);
  if (traitBonuses.injuryResist > 0) defTipParts.push(`抗伤 +${traitBonuses.injuryResist}`);
  const defTooltip = defTipParts.length > 0 ? `词条生效：${defTipParts.join(' · ')}` : undefined;
  const modTipParts = [];
  if (traitBonuses.cultivateBonus > 0) modTipParts.push(`聚灵 +${Math.round(traitBonuses.cultivateBonus * 100)}%`);
  if (traitBonuses.stealthBonus > 0) modTipParts.push(`隐匿 +${traitBonuses.stealthBonus}`);
  const modTooltip = modTipParts.length > 0 ? `词条生效：${modTipParts.join(' · ')}` : undefined;
  const neiliAttrDef = globalAttributes.find((a) => a && a.key === 'neili');
  const currentNeili = playerAttributes.neili !== undefined
    ? playerAttributes.neili
    : (neiliAttrDef?.default !== undefined ? neiliAttrDef.default : 0);
  const xianxiaRealm = isXianxia ? getXianxiaRealmInfo(currentNeili) : null;
  const xianxiaRealmTooltip = xianxiaRealm
    ? `${xianxiaRealm.majorLabel} · ${xianxiaRealm.label}（${xianxiaRealm.nextMin ? `距${xianxiaRealm.nextLabel}需法力 ${xianxiaRealm.nextMin}` : '已臻此界极境'} · 寿元大限 ${xianxiaRealm.lifespanCap} 年）`
    : '';

  const safeAbode = isXianxia && enableDossier && abode && typeof abode === 'object'
    ? sanitizeXianxiaAbode(abode)
    : null;
  const abodeDefense = safeAbode ? getAbodeDefenseProfile(safeAbode) : null;
  const formationBagItems = safeAbode
    ? (Array.isArray(safeDossier.bag?.items) ? safeDossier.bag.items.filter(isFormationBagItem) : [])
    : [];
  const formationBlueprints = safeAbode
    ? (Array.isArray(safeDossier.blueprints) ? safeDossier.blueprints.filter((bp) => bp && bp.kind === 'formation') : [])
    : [];
  const availableHerbSeeds = safeAbode
    ? FANREN_HERB_SEEDS.filter((seed) => seed.tier <= safeAbode.maxHerbTier)
    : [];
  const promotedCrafts = isXianxia && lastCraftDeltas && typeof lastCraftDeltas === 'object'
    ? XIANXIA_CRAFT_KEYS
        .filter((key) => lastCraftDeltas[key]?.promoted)
        .map((key) => ({
          key,
          name: XIANXIA_CRAFT_META[key]?.name || key,
          nextTier: lastCraftDeltas[key].nextTier
        }))
    : [];

  const hasAbode = Boolean(isXianxia && enableDossier && safeAbode && abodeDefense);
  const hasValidControlledTab = typeof controlledTab === 'string' && VALID_DOSSIER_TABS.has(controlledTab);
  const requestedTab = hasValidControlledTab ? controlledTab : activeTab;
  const resolvedTab = requestedTab === 'abode' && !hasAbode ? 'stats' : requestedTab;
  const currentTab = enableDossier ? resolvedTab : 'stats';

  const handleTabSelect = (tabKey) => {
    setActiveTab(tabKey);
    if (typeof onTabChange === 'function') {
      onTabChange(tabKey);
    }
  };

  const tabs = [
    { key: 'stats', label: '行迹' },
    { key: 'martial', label: isXianxia ? '功法' : '武学' },
    { key: 'gear', label: isXianxia ? '储物袋' : '行囊' },
    ...(hasAbode ? [{ key: 'abode', label: '洞府' }] : [])
  ];

  return (
    <div className="status-panel hud-panel">
      {showCharacter && (
        <>
          {enableDossier && !hideInternalTabs && (
            <div className="jy-dossier-tabs" role="tablist" aria-label="卷宗页签">
              {tabs.map((tab) => {
                const isActive = currentTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`jy-dossier-tab${isActive ? ' active' : ''}`}
                    onClick={() => handleTabSelect(tab.key)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}

          {currentTab === 'stats' && (
            <>
          {/* World State & Protagonist Tracking Section */}
          <div className="status-section jy-dossier-section">
            <div className="jy-section-heading">
              <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
              <h3 className="jy-heading-text">行迹与志向</h3>
            </div>
            <div className="jy-meta-grid">
              <div className="jy-meta-pair">
                <span className="jy-meta-key">时辰</span>
                <span className="jy-meta-val-time">{currentTime}</span>
              </div>
              <div className="jy-meta-pair">
                <span className="jy-meta-key">所在</span>
                {hasWorldMap && onOpenWorldMap ? (
                  <span
                    className="jy-meta-val-loc-wrap"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', justifyContent: 'flex-end' }}
                  >
                    <span className="jy-meta-val-loc">{currentLocation}</span>
                    <button
                      type="button"
                      className="jy-dossier-mini-btn"
                      onClick={() => onOpenWorldMap()}
                      title="查看江湖舆图"
                    >
                      舆图
                    </button>
                  </span>
                ) : (
                  <span className="jy-meta-val-loc">{currentLocation}</span>
                )}
              </div>
              <div className="jy-goal-block">
                <span className="jy-goal-label">当前志向</span>
                <span className="jy-goal-value">{questStatus}</span>
              </div>
              {playerShortTermGoal && (
                <div className="jy-goal-block">
                  <span className="jy-goal-label jy-goal-label-jade">近期筹谋</span>
                  <span className="jy-goal-value-muted">{playerShortTermGoal}</span>
                </div>
              )}
              {playerLongTermGoal && (
                <div className="jy-goal-block">
                  <span className="jy-goal-label jy-goal-label-indigo">长远宿愿</span>
                  <span className="jy-goal-value-muted">{playerLongTermGoal}</span>
                </div>
              )}
              {playerInnerThought && (
                <div className="protagonist-os-box">
                  <div className="os-label">心声批注</div>
                  <div className="os-text">“{playerInnerThought}”</div>
                </div>
              )}
              {enableDossier && (
                <div className="jy-dossier-card jy-sect-card">
                  <div className="jy-dossier-row">
                    <div className="jy-dossier-badges">
                      <span className="jy-dossier-name">{sectName}</span>
                      {(!isXianxia || sectRankLabel !== sectName) && (
                        <span className="jy-dossier-tag">{sectRankLabel}</span>
                      )}
                      {xianxiaRealm && (
                        <span
                          className={`jy-dossier-tag jy-realm-badge is-${xianxiaRealm.stage}`}
                          title={xianxiaRealmTooltip}
                        >
                          {xianxiaRealm.label}
                        </span>
                      )}
                      {isSectTraitor && (
                        <span className="jy-dossier-tag jy-sect-traitor">{isXianxia ? '叛宗' : '叛师'}</span>
                      )}
                    </div>
                    {isSectActive && (
                      <span className="jy-dossier-meta-note">门贡 {sectContribution}</span>
                    )}
                  </div>
                  <div className="jy-dossier-subrow">
                    <span className="jy-dossier-tag" title={atkTooltip}>{isXianxia ? '攻伐' : '劲力'} {derivedStats.totalAtk}</span>
                    <span className="jy-dossier-tag" title={defTooltip}>{isXianxia ? '护体' : '护身'} {derivedStats.totalDef}</span>
                    <span className="jy-dossier-tag" title={modTooltip}>修正 {formatSigned(derivedStats.combatRollMod)}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Player Attributes Section */}
          <div className="status-section jy-attrs-section">
            <div className="jy-section-heading">
              <span className="jy-heading-bar" aria-hidden="true" />
              <h3 className="jy-heading-text">{isXianxia ? '灵根与修为' : '根骨与修为'}</h3>
            </div>
            <div className="attributes-list">
              {globalAttributes.length === 0 ? (
                <p className="hud-label" style={{ fontStyle: 'italic' }}>暂无属性数据</p>
              ) : (
                globalAttributes.map((attr) => {
                  const val = playerAttributes[attr.key] !== undefined
                    ? playerAttributes[attr.key]
                    : (attr.default !== undefined ? attr.default : 0);
                  if (attr.hiddenUntilPositive && Number(val) <= 0) return null;
                  const min = attr.min !== undefined ? attr.min : 0;
                  const baseMax = getEffectiveAttrMax({ playerAttributeMax }, attr);
                  const hpGearBonus = attr.key === 'hp' ? Math.max(0, Number(derivedStats.maxHpBonus || 0)) : 0;
                  const effectiveMax = baseMax + hpGearBonus;
                  const hardMax = attr.hardMax !== undefined ? Math.max(effectiveMax, attr.hardMax) : effectiveMax;
                  const hasDynamicCap = attr.hardMax !== undefined && hardMax > (attr.max !== undefined ? attr.max : 100);
                  const range = effectiveMax - min > 0 ? effectiveMax - min : 1;
                  const percentage = Math.max(0, Math.min(100, ((val - min) / range) * 100));
                  const tone = getAttrTone(attr.key, attr.name);
                  const tooltipParts = [];
                  if (hasDynamicCap) {
                    tooltipParts.push(attr.growthSource ? `↗ 随${attr.growthSource}提升上限` : '↗ 上限可突破');
                  }
                  if (hpGearBonus > 0) {
                    tooltipParts.push(`含护体法器 +${hpGearBonus}`);
                  }
                  const capTooltip = tooltipParts.length > 0 ? tooltipParts.join(' · ') : undefined;
                  const rawDelta = lastAttrDeltas && typeof lastAttrDeltas === 'object' ? lastAttrDeltas[attr.key] : undefined;
                  const delta = rawDelta !== undefined && rawDelta !== null && rawDelta !== '' ? Number(rawDelta) : 0;
                  const hasDelta = Number.isFinite(delta) && delta !== 0;
                  const isPositiveChange = NEGATIVE_ATTR_KEYS.has(attr.key) ? delta < 0 : delta > 0;
                  const deltaText = delta > 0 ? `+${delta}` : `${delta}`;
                  const showAbsorbBtn = isXianxia && attr.key === 'lingli' && typeof onAbsorbSpiritStone === 'function';
                  const curSilver = Number(playerAttributes.silver ?? 0);
                  const curLingli = Number(playerAttributes.lingli ?? 0);
                  const canAbsorb = curSilver >= 1 && curLingli < effectiveMax && !absorbingSpiritStone;
                  const absorbTitle = curLingli >= effectiveMax
                    ? '灵力已满，无须汲取灵石'
                    : (curSilver < 1
                      ? '灵石不足（需至少 1 块下品灵石）'
                      : '消耗 1 块灵石汲取灵气恢复灵力');

                  return (
                    <div
                      key={attr.key}
                      className="attr-item"
                      data-attr-tone={tone}
                      title={capTooltip}
                    >
                      <div className="attr-label-row">
                        <span className="attr-name">{attr.name || attr.key}</span>
                        {(hasDynamicCap || hasDelta || showAbsorbBtn) ? (
                          <span className="attr-value-group">
                            <span className="attr-value">{val} / {effectiveMax}</span>
                            {hasDelta && (
                              <span
                                className={`attr-delta-pill ${isPositiveChange ? 'is-positive' : 'is-negative'}`}
                                title={`本回合变动 ${deltaText}`}
                              >
                                {deltaText}
                              </span>
                            )}
                            {hasDynamicCap && (
                              <span className="attr-cap-badge">
                                {effectiveMax >= hardMax ? `极境已满 (${hardMax})` : `极境 ${hardMax}`}
                              </span>
                            )}
                            {showAbsorbBtn && (
                              <button
                                type="button"
                                className="jy-dossier-mini-btn jy-absorb-stone-btn"
                                disabled={!canAbsorb}
                                title={absorbTitle}
                                onClick={() => onAbsorbSpiritStone(1)}
                              >
                                吸灵石
                              </button>
                            )}
                          </span>
                        ) : (
                          <span className="attr-value">{val} / {effectiveMax}</span>
                        )}
                      </div>
                      <div className="attr-bar-container">
                        <div
                          className="attr-bar-fill"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
          {/* Xianxia Four Crafts Collapsible Section */}
          {isXianxia && enableDossier && safeDossier.crafts && (
            <div className="status-section jy-crafts-section">
              <button
                type="button"
                className="jy-crafts-toggle"
                aria-expanded={craftsExpanded}
                onClick={() => setCraftsExpanded((prev) => !prev)}
              >
                <span className="jy-section-heading" style={{ marginBottom: 0 }}>
                  <span className="jy-heading-bar jy-heading-bar-jade" aria-hidden="true" />
                  <h3 className="jy-heading-text">修仙百艺</h3>
                </span>
                <span className="jy-crafts-toggle-hint">
                  {craftsExpanded ? '收起 ▴' : '展开 ▾'}
                </span>
              </button>
              {craftsExpanded && (
                <>
                  {promotedCrafts.length > 0 && (
                    <div className="jy-craft-promoted-banner" role="status">
                      {promotedCrafts.map((item, idx) => (
                        <span key={item.key}>
                          {idx > 0 ? '；' : '【百艺精进】'}
                          {item.name}步入「{item.nextTier?.label}」
                          {item.nextTier?.rollMod > 0 ? ` · 对应检定 +${item.nextTier.rollMod}` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="jy-crafts-grid">
                    {XIANXIA_CRAFT_KEYS.map((key) => {
                      const meta = XIANXIA_CRAFT_META[key];
                      const info = getCraftTierInfo(safeDossier.crafts[key]);
                      const pct = Math.max(0, Math.min(100, (info.value / info.max) * 100));
                      const nextTip = info.nextMin
                        ? `下一档需 ${info.nextMin}`
                        : '已臻宗师极境';
                      const modTip = info.rollMod > 0 ? ` · 对应检定 +${info.rollMod}` : '';
                      const craftDelta = lastCraftDeltas && typeof lastCraftDeltas === 'object' ? lastCraftDeltas[key] : null;
                      const deltaNum = Number(craftDelta?.delta) || 0;
                      const deltaClass = deltaNum > 0 ? ' is-delta-up' : deltaNum < 0 ? ' is-delta-down' : '';
                      return (
                        <div
                          key={key}
                          className={`jy-craft-cell${deltaClass}`}
                          title={`${meta.hint}（${nextTip}${modTip}）`}
                        >
                          <div className="jy-craft-top">
                            <span className="jy-craft-name">{meta.name}</span>
                            <span className={`jy-craft-tier${info.rollMod >= 2 ? ' is-master' : info.rollMod === 1 ? ' is-adept' : ''}`}>
                              {info.label}
                              {info.rollMod > 0 ? ` +${info.rollMod}` : ''}
                            </span>
                          </div>
                          <div className="jy-craft-val-row">
                            <span className="jy-craft-val">{info.value} / {info.max}</span>
                            {deltaNum !== 0 && (
                              <span
                                className={`jy-craft-delta ${deltaNum > 0 ? 'is-up' : 'is-down'}`}
                                title={`本回合变动 ${deltaNum > 0 ? `+${deltaNum}` : deltaNum}`}
                              >
                                {deltaNum > 0 ? `+${deltaNum}` : deltaNum}
                              </span>
                            )}
                          </div>
                          <div className="jy-craft-bar">
                            <div className="jy-craft-bar-fill" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
            </>
          )}

          {currentTab === 'martial' && (
            <DossierMartialTab
              martialArts={safeDossier.martialArts}
              neigong={safeDossier.neigong}
              blueprints={safeDossier.blueprints}
              pendingRefinement={gameState?.pendingRefinement || null}
              playerNeili={Number(currentNeili) || 0}
              onSwitchNeigong={onSwitchNeigong}
              onPreviewRespecNeigong={onPreviewRespecNeigong}
              onRespecNeigong={onRespecNeigong}
              onQuickInsert={onQuickInsert}
              isXianxia={isXianxia}
            />
          )}

          {currentTab === 'gear' && (
            <DossierGearTab
              equipment={safeDossier.equipment}
              bag={safeDossier.bag}
              playerDossier={safeDossier}
              playerComprehension={Number(playerAttributes?.comprehension ?? 0)}
              onEquipGear={onEquipGear}
              onUnequipSlot={onUnequipSlot}
              onInvokeGear={onInvokeGear}
              onQuickInsert={onQuickInsert}
              onUseItem={onUseItem}
              onDiscardItem={onDiscardItem}
              onPromoteCodex={onPromoteCodex}
              promotedCodexIds={promotedCodexIds}
              story={story}
              gameState={gameState}
              storyKey={storyKey}
              isXianxia={isXianxia}
            />
          )}

          {currentTab === 'abode' && hasAbode && (
            <div className="status-section jy-abode-section">
              <button
                type="button"
                className="jy-crafts-toggle"
                aria-expanded={abodeExpanded}
                onClick={() => setAbodeExpanded((prev) => !prev)}
              >
                <span className="jy-section-heading" style={{ marginBottom: 0 }}>
                  <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
                  <h3 className="jy-heading-text">洞府 · {safeAbode.name}</h3>
                </span>
                <span className="jy-crafts-toggle-hint">
                  {abodeExpanded ? '收起 ▴' : '展开 ▾'}
                </span>
              </button>
              {abodeExpanded && (
                <div className="jy-abode-body">
                  <div className="jy-abode-meta-row">
                    <span className="jy-dossier-tag">{safeAbode.tier}档</span>
                    <span className="jy-dossier-tag">巡防{safeAbode.patrolTier}阶</span>
                    <span className="jy-dossier-tag jy-abode-aura-tag">
                      聚灵+{Math.round((abodeDefense.totalAuraBonus || 0) * 100)}%
                    </span>
                  </div>

                  {abodeFeedback && (
                    <div className="jy-abode-feedback" role="status">
                      {abodeFeedback}
                    </div>
                  )}

                  {/* 护院阵法区 */}
                  <div className="jy-abode-block">
                    <div className="jy-abode-block-head">
                      <span className="jy-abode-block-title">
                        护院阵法 ({safeAbode.formations.length}/{safeAbode.maxFormationSlots})
                      </span>
                      <button
                        type="button"
                        className="jy-dossier-mini-btn"
                        disabled={abodeBusy}
                        onClick={() => setDeployPanelOpen((prev) => !prev)}
                      >
                        {deployPanelOpen ? '收起布阵' : '布设阵法'}
                      </button>
                    </div>

                    {safeAbode.formations.length === 0 ? (
                      <div className="jy-abode-empty">院落尚无护院阵法，仅赖坊市巡防庇护</div>
                    ) : (
                      <div className="jy-abode-formation-list">
                        {safeAbode.formations.map((f) => (
                          <div key={f.id} className="jy-abode-formation-chip" title={f.summary || f.name}>
                            <span className="jy-abode-formation-name">{f.name}</span>
                            <span className="jy-dossier-tag">{f.tier}阶</span>
                            <span className="jy-dossier-tag">{ABODE_FORMATION_ROLE_LABELS[f.role] || f.role}</span>
                            <span className={`jy-abode-form-status is-${f.status || 'active'}`}>
                              {ABODE_FORMATION_STATUS_LABELS[f.status] || '稳固'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {deployPanelOpen && (
                      <div className="jy-abode-subpanel">
                        {formationBagItems.length === 0 && formationBlueprints.length === 0 ? (
                          <div className="jy-abode-empty">储物袋中暂无阵盘，亦未参悟护院阵诀</div>
                        ) : (
                          <div className="jy-abode-option-list">
                            {formationBagItems.map((item, idx) => (
                              <button
                                key={item.id || `${item.name}-${idx}`}
                                type="button"
                                className="jy-abode-option-btn"
                                disabled={abodeBusy}
                                onClick={() => {
                                  onDeployAbodeFormation?.({
                                    itemId: item.id,
                                    formationName: item.name,
                                    tier: item.tier
                                  });
                                  setDeployPanelOpen(false);
                                }}
                              >
                                <span className="jy-abode-option-name">
                                  {item.name}{Number(item.qty) > 1 ? ` ×${item.qty}` : ''}
                                </span>
                                <span className="jy-abode-option-cost">消耗 1 阵盘</span>
                              </button>
                            ))}
                            {formationBlueprints.map((bp, idx) => (
                              <button
                                key={bp.id || `${bp.name}-${idx}`}
                                type="button"
                                className="jy-abode-option-btn"
                                disabled={abodeBusy}
                                onClick={() => {
                                  onDeployAbodeFormation?.({
                                    blueprintId: bp.id,
                                    formationName: bp.name
                                  });
                                  setDeployPanelOpen(false);
                                }}
                              >
                                <span className="jy-abode-option-name">阵诀 · {bp.name}</span>
                                <span className="jy-abode-option-cost">耗 3 灵石布阵</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 洞府药圃区 */}
                  <div className="jy-abode-block">
                    <div className="jy-abode-block-head">
                      <span className="jy-abode-block-title">
                        洞府药圃 ({safeAbode.plots.length}亩灵田)
                      </span>
                      <span className="jy-abode-block-hint">最高{safeAbode.maxHerbTier}阶灵草</span>
                    </div>

                    <div className="jy-abode-plot-list">
                      {safeAbode.plots.map((plot) => {
                        const isMature = Boolean(plot.seedId && plot.elapsedTurns >= plot.growTurns);
                        const isGrowing = Boolean(plot.seedId && plot.elapsedTurns < plot.growTurns);
                        const isResting = Boolean(!plot.seedId && plot.restTurnsLeft > 0);
                        const isIdle = Boolean(!plot.seedId && plot.restTurnsLeft === 0);
                        const growPct = isGrowing && plot.growTurns > 0
                          ? Math.max(0, Math.min(100, (plot.elapsedTurns / plot.growTurns) * 100))
                          : 0;
                        const isPickerOpen = isIdle && plantingSlotIndex === plot.slotIndex;

                        return (
                          <div key={plot.slotIndex} className={`jy-abode-plot-card${isMature ? ' is-mature' : ''}`}>
                            <div className="jy-abode-plot-row">
                              <span className="jy-abode-plot-idx">灵田{plot.slotIndex + 1}</span>
                              {isMature && (
                                <>
                                  <span className="jy-abode-plot-herb">{plot.herbName}</span>
                                  <span className="jy-abode-mature-badge">已成熟</span>
                                  <button
                                    type="button"
                                    className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                                    disabled={abodeBusy}
                                    onClick={() => onHarvestAbodeHerb?.(plot.slotIndex)}
                                  >
                                    采收入袋
                                  </button>
                                </>
                              )}
                              {isGrowing && (
                                <>
                                  <span className="jy-abode-plot-herb">{plot.herbName}</span>
                                  <span className="jy-abode-plot-meta">{plot.elapsedTurns}/{plot.growTurns} 回合</span>
                                </>
                              )}
                              {isResting && (
                                <span className="jy-abode-plot-meta">
                                  休耕养地 · 剩 {plot.restTurnsLeft} 回合 · 地气 {plot.soilFertility}%
                                </span>
                              )}
                              {isIdle && (
                                <>
                                  <span className="jy-abode-plot-meta">
                                    空闲 · 地气 {plot.soilFertility}%
                                  </span>
                                  <button
                                    type="button"
                                    className="jy-dossier-mini-btn"
                                    disabled={abodeBusy}
                                    onClick={() => setPlantingSlotIndex((prev) => (prev === plot.slotIndex ? null : plot.slotIndex))}
                                  >
                                    {isPickerOpen ? '取消' : '播种'}
                                  </button>
                                </>
                              )}
                            </div>

                            {isGrowing && (
                              <div className="jy-abode-progress-bar">
                                <div className="jy-abode-progress-fill" style={{ width: `${growPct}%` }} />
                              </div>
                            )}

                            {isPickerOpen && (
                              <div className="jy-abode-subpanel">
                                <div className="jy-abode-option-list">
                                  {availableHerbSeeds.map((seed) => (
                                    <button
                                      key={seed.id}
                                      type="button"
                                      className="jy-abode-option-btn"
                                      disabled={abodeBusy}
                                      title={seed.summary}
                                      onClick={() => {
                                        onPlantAbodeHerb?.(plot.slotIndex, seed.id);
                                        setPlantingSlotIndex(null);
                                      }}
                                    >
                                      <span className="jy-abode-option-name">{seed.herbName}</span>
                                      <span className="jy-abode-option-cost">
                                        {seed.growTurns}回合 · {seed.seedPrice}灵石
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {showWorld && (
        <WorldSituationPanel
          npcs={npcs}
          activeNpcs={activeNpcs}
          chaosLevel={chaosLevel}
          worldClocks={worldClocks}
          storyKey={storyKey}
          drawingStatus={drawingStatus}
          onPromoteCodex={onPromoteCodex}
          promotedCodexIds={promotedCodexIds}
          story={story}
          gameState={gameState}
          isXianxia={isXianxia}
          playerComprehension={Number(playerAttributes?.comprehension ?? 0)}
        />
      )}
    </div>
  );
}

export default StatusPanel;
