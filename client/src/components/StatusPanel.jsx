import React, { useEffect, useState } from 'react';
import { getEffectiveAttrMax } from '../utils/gameState';
import {
  computeDerivedStats,
  createEmptyPlayerDossier,
  sanitizeXianxiaCrafts,
  XIANXIA_CRAFT_KEYS,
  XIANXIA_CRAFT_META,
  getCraftTierInfo,
  getXianxiaRealmInfo
} from '../utils/dossierEngine';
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
  onQuickInsert,
  onUseItem,
  onDiscardItem,
  onPromoteCodex,
  promotedCodexIds,
  story = null,
  gameState = null,
  isXianxia: isXianxiaProp,
  lastAttrDeltas = {}
}) {
  const [activeTab, setActiveTab] = useState('stats');
  const [craftsExpanded, setCraftsExpanded] = useState(true);
  const isXianxia = resolveIsXianxia({ isXianxia: isXianxiaProp, story, gameState, storyKey });

  useEffect(() => {
    setActiveTab('stats');
  }, [storyKey]);

  const showCharacter = layoutMode !== 'world';
  const showWorld = layoutMode !== 'character';
  const currentTab = enableDossier ? activeTab : 'stats';

  const emptyDossier = createEmptyPlayerDossier();
  const safeDossier = playerDossier && typeof playerDossier === 'object'
    ? {
        martialArts: Array.isArray(playerDossier.martialArts) ? playerDossier.martialArts : emptyDossier.martialArts,
        neigong: playerDossier.neigong && typeof playerDossier.neigong === 'object' ? playerDossier.neigong : emptyDossier.neigong,
        equipment: playerDossier.equipment && typeof playerDossier.equipment === 'object' ? playerDossier.equipment : emptyDossier.equipment,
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
  const neiliAttrDef = globalAttributes.find((a) => a && a.key === 'neili');
  const currentNeili = playerAttributes.neili !== undefined
    ? playerAttributes.neili
    : (neiliAttrDef?.default !== undefined ? neiliAttrDef.default : 0);
  const xianxiaRealm = isXianxia ? getXianxiaRealmInfo(currentNeili) : null;
  const xianxiaRealmTooltip = xianxiaRealm
    ? `${xianxiaRealm.majorLabel} · ${xianxiaRealm.label}（${xianxiaRealm.nextMin ? `距${xianxiaRealm.nextLabel}需法力 ${xianxiaRealm.nextMin}` : '已臻此界极境'} · 寿元大限 ${xianxiaRealm.lifespanCap} 年）`
    : '';

  const tabs = [
    { key: 'stats', label: '行迹' },
    { key: 'martial', label: isXianxia ? '功法' : '武学' },
    { key: 'gear', label: isXianxia ? '储物袋' : '行囊' }
  ];

  return (
    <div className="status-panel hud-panel">
      {showCharacter && (
        <>
          {enableDossier && (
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
                    onClick={() => setActiveTab(tab.key)}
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
                <span className="jy-meta-val-loc">{currentLocation}</span>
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
                    <span className="jy-dossier-tag">{isXianxia ? '攻伐' : '劲力'} {derivedStats.totalAtk}</span>
                    <span className="jy-dossier-tag">{isXianxia ? '护体' : '护身'} {derivedStats.totalDef}</span>
                    <span className="jy-dossier-tag">修正 {formatSigned(derivedStats.combatRollMod)}</span>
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
                  const max = getEffectiveAttrMax({ playerAttributeMax }, attr);
                  const hardMax = attr.hardMax !== undefined ? Math.max(max, attr.hardMax) : max;
                  const hasDynamicCap = attr.hardMax !== undefined && hardMax > (attr.max !== undefined ? attr.max : 100);
                  const range = max - min > 0 ? max - min : 1;
                  const percentage = Math.max(0, Math.min(100, ((val - min) / range) * 100));
                  const tone = getAttrTone(attr.key, attr.name);
                  const capTooltip = hasDynamicCap
                    ? (attr.growthSource ? `↗ 随${attr.growthSource}提升上限` : '↗ 上限可突破')
                    : undefined;
                  const rawDelta = lastAttrDeltas && typeof lastAttrDeltas === 'object' ? lastAttrDeltas[attr.key] : undefined;
                  const delta = rawDelta !== undefined && rawDelta !== null && rawDelta !== '' ? Number(rawDelta) : 0;
                  const hasDelta = Number.isFinite(delta) && delta !== 0;
                  const isPositiveChange = NEGATIVE_ATTR_KEYS.has(attr.key) ? delta < 0 : delta > 0;
                  const deltaText = delta > 0 ? `+${delta}` : `${delta}`;

                  return (
                    <div
                      key={attr.key}
                      className="attr-item"
                      data-attr-tone={tone}
                      title={capTooltip}
                    >
                      <div className="attr-label-row">
                        <span className="attr-name">{attr.name || attr.key}</span>
                        {(hasDynamicCap || hasDelta) ? (
                          <span className="attr-value-group">
                            <span className="attr-value">{val} / {max}</span>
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
                                {max >= hardMax ? `极境已满 (${hardMax})` : `极境 ${hardMax}`}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="attr-value">{val} / {max}</span>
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
                <div className="jy-crafts-grid">
                  {XIANXIA_CRAFT_KEYS.map((key) => {
                    const meta = XIANXIA_CRAFT_META[key];
                    const info = getCraftTierInfo(safeDossier.crafts[key]);
                    const pct = Math.max(0, Math.min(100, (info.value / info.max) * 100));
                    const nextTip = info.nextMin
                      ? `下一档需 ${info.nextMin}`
                      : '已臻宗师极境';
                    const modTip = info.rollMod > 0 ? ` · 对应检定 +${info.rollMod}` : '';
                    return (
                      <div
                        key={key}
                        className="jy-craft-cell"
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
                        </div>
                        <div className="jy-craft-bar">
                          <div className="jy-craft-bar-fill" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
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
              onEquipGear={onEquipGear}
              onUnequipSlot={onUnequipSlot}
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
        />
      )}
    </div>
  );
}

export default StatusPanel;
