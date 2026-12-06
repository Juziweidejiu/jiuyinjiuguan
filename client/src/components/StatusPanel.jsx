import React, { useEffect, useState } from 'react';
import { getEffectiveAttrMax } from '../utils/gameState';
import { computeDerivedStats, createEmptyPlayerDossier } from '../utils/dossierEngine';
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

const formatSigned = (num) => {
  const n = Number(num) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
};

const getAttrTone = (key = '', name = '') => {
  const token = `${key} ${name}`.toLowerCase();
  if (/hp|qi|blood|injury|health|气血|生命|伤势/.test(token)) return 'crimson';
  if (/neili|mana|inner|内力|真气|修为/.test(token)) return 'jade';
  if (/comp|martial|exp|karma|武学|心得|悟|侠义|善恶/.test(token)) return 'indigo';
  return 'gold';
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
  onEquipGear,
  onUnequipSlot,
  onQuickInsert,
  onUseItem,
  onPromoteCodex,
  promotedCodexIds
}) {
  const [activeTab, setActiveTab] = useState('stats');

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
          : emptyDossier.sectProfile
      }
    : emptyDossier;

  const sectProfile = safeDossier.sectProfile || emptyDossier.sectProfile;
  const sectName = sectProfile.sectName || '江湖散人';
  const sectRankLabel = SECT_RANK_LABELS[sectProfile.rank] || (sectProfile.rank ? sectProfile.rank : '散人');
  const isSectTraitor = sectProfile.status === 'traitor';
  const isSectActive = sectProfile.status === 'active';
  const sectContribution = Number.isFinite(Number(sectProfile.contribution)) ? Number(sectProfile.contribution) : 0;
  const derivedStats = computeDerivedStats(safeDossier);

  return (
    <div className="status-panel hud-panel">
      {showCharacter && (
        <>
          {enableDossier && (
            <div className="jy-dossier-tabs" role="tablist" aria-label="卷宗页签">
              {[
                { key: 'stats', label: '行迹' },
                { key: 'martial', label: '武学' },
                { key: 'gear', label: '行囊' }
              ].map((tab) => {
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
                      <span className="jy-dossier-tag">{sectRankLabel}</span>
                      {isSectTraitor && (
                        <span className="jy-dossier-tag jy-sect-traitor">叛师</span>
                      )}
                    </div>
                    {isSectActive && (
                      <span className="jy-dossier-meta-note">门贡 {sectContribution}</span>
                    )}
                  </div>
                  <div className="jy-dossier-subrow">
                    <span className="jy-dossier-tag">劲力 {derivedStats.totalAtk}</span>
                    <span className="jy-dossier-tag">护身 {derivedStats.totalDef}</span>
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
              <h3 className="jy-heading-text">根骨与修为</h3>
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

                  return (
                    <div
                      key={attr.key}
                      className="attr-item"
                      data-attr-tone={tone}
                      title={capTooltip}
                    >
                      <div className="attr-label-row">
                        <span className="attr-name">{attr.name || attr.key}</span>
                        {hasDynamicCap ? (
                          <span className="attr-value-group">
                            <span className="attr-value">{val} / {max}</span>
                            <span className="attr-cap-badge">
                              {max >= hardMax ? `极境已满 (${hardMax})` : `极境 ${hardMax}`}
                            </span>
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
            </>
          )}

          {currentTab === 'martial' && (
            <DossierMartialTab
              martialArts={safeDossier.martialArts}
              neigong={safeDossier.neigong}
              onSwitchNeigong={onSwitchNeigong}
              onQuickInsert={onQuickInsert}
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
              onPromoteCodex={onPromoteCodex}
              promotedCodexIds={promotedCodexIds}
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
        />
      )}
    </div>
  );
}

export default StatusPanel;
