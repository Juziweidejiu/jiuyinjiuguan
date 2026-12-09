import React, { useEffect, useState } from 'react';
import { canInspectNpcPouch, getNpcCombatProfile } from '../utils/npcPouch';

const CHAOS_LEVELS = [
  { min: 70, key: 'storm', label: '风雨欲来' },
  { min: 45, key: 'stirring', label: '暗潮涌动' },
  { min: -Infinity, key: 'calm', label: '风平浪静' }
];

const CLOCK_CATEGORY_LABELS = {
  threat: '威胁',
  faction: '势力',
  injury: '伤势',
  opportunity: '机缘'
};

const DISPOSITION_LABELS = {
  friendly: '友善',
  neutral: '中立',
  wary: '警惕',
  hostile: '敌意'
};

const NPC_TIER_LABELS = {
  mortal: '凡夫',
  novice: '初窥',
  adept: '好手',
  master: '名宿',
  grandmaster: '宗师'
};

const XIANXIA_NPC_TIER_LABELS = {
  mortal: '凡人',
  novice: '炼气',
  adept: '筑基',
  master: '结丹',
  grandmaster: '元婴'
};

const XIANXIA_SECT_LABELS = {
  qingshuanggu: '青霜谷',
  chiyanmen: '赤焰门',
  baiyaotang: '百药堂',
  xuanyinzong: '玄阴宗',
  sanxiumeng: '散修盟',
  baibaoge: '百宝阁',
  cangming: '沧溟拍卖行'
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

const RESOLVED_CLOCK_STATUSES = new Set([
  'completed',
  'resolved',
  'dismissed',
  'expired',
  'cancelled'
]);

const getChaosMeta = (chaosLevel) => (
  CHAOS_LEVELS.find((item) => chaosLevel >= item.min) || CHAOS_LEVELS[2]
);

const selectVisibleClocks = (worldClocks) => {
  if (!Array.isArray(worldClocks)) return [];
  const unresolved = worldClocks.filter(
    (clock) => clock && typeof clock === 'object' && !RESOLVED_CLOCK_STATUSES.has(clock.status)
  );
  const active = unresolved.filter((clock) => clock.status === 'active');
  const others = unresolved.filter((clock) => clock.status !== 'active');
  return [...active, ...others].slice(0, 3);
};

export function WorldSituationPanel({
  npcs = {},
  activeNpcs = [],
  chaosLevel = 20,
  worldClocks = [],
  storyKey = '',
  drawingStatus = null,
  onPromoteCodex,
  promotedCodexIds,
  story = null,
  gameState = null,
  playerAttributes = null,
  playerComprehension,
  isXianxia: isXianxiaProp,
  onOpenGiftNpc
}) {
  const [overrideExpandedMap, setOverrideExpandedMap] = useState({});
  const [npcFilterMode, setNpcFilterMode] = useState('all'); // 'all' | 'active'
  const [npcSearchQuery, setNpcSearchQuery] = useState('');
  const [showAllNpcs, setShowAllNpcs] = useState(false);
  const isXianxia = resolveIsXianxia({ isXianxia: isXianxiaProp, story, gameState, storyKey });
  const tierLabelMap = isXianxia ? XIANXIA_NPC_TIER_LABELS : NPC_TIER_LABELS;
  const playerComp = Number(
    playerComprehension ?? gameState?.playerAttributes?.comprehension ?? playerAttributes?.comprehension
  ) || 0;

  useEffect(() => {
    setOverrideExpandedMap({});
    setNpcFilterMode('all');
    setNpcSearchQuery('');
    setShowAllNpcs(false);
  }, [storyKey]);

  const activeNpcList = Array.isArray(activeNpcs) ? activeNpcs : [];
  const safeChaos = (typeof chaosLevel === 'number' && Number.isFinite(chaosLevel)) ? chaosLevel : 20;
  const chaosMeta = getChaosMeta(safeChaos);
  const visibleClocks = selectVisibleClocks(worldClocks);
  const isCompactCalm = visibleClocks.length === 0 && safeChaos < 45;

  const safeNpcs = npcs && typeof npcs === 'object' ? npcs : {};
  const activeEntries = [];
  const inactiveEntries = [];
  for (const entry of Object.entries(safeNpcs)) {
    if (activeNpcList.includes(entry[0])) {
      activeEntries.push(entry);
    } else {
      inactiveEntries.push(entry);
    }
  }
  const sortedNpcs = [...activeEntries, ...inactiveEntries];
  const normalizedSearch = npcSearchQuery.trim().toLowerCase();
  const baseList = npcFilterMode === 'active' && activeEntries.length > 0
    ? activeEntries
    : sortedNpcs;
  const filteredNpcs = normalizedSearch
    ? baseList.filter(([npcId, npc]) => {
        const safeNpc = npc && typeof npc === 'object' ? npc : {};
        const name = String(safeNpc.name || npcId).toLowerCase();
        const rawSect = typeof safeNpc.sectId === 'string' ? safeNpc.sectId.trim() : '';
        const sectText = (safeNpc.sectName || (isXianxia ? (XIANXIA_SECT_LABELS[rawSect] || rawSect) : rawSect) || '').toLowerCase();
        const loc = String(safeNpc.location || '').toLowerCase();
        return name.includes(normalizedSearch) || sectText.includes(normalizedSearch) || loc.includes(normalizedSearch);
      })
    : baseList;
  const DEFAULT_VISIBLE_LIMIT = Math.max(5, activeEntries.length);
  const shouldTruncate = !normalizedSearch && npcFilterMode === 'all' && !showAllNpcs && filteredNpcs.length > DEFAULT_VISIBLE_LIMIT;
  const displayedNpcs = shouldTruncate ? filteredNpcs.slice(0, DEFAULT_VISIBLE_LIMIT) : filteredNpcs;
  const hiddenNpcCount = filteredNpcs.length - displayedNpcs.length;

  const hasDrawingStatus = Boolean(
    drawingStatus && typeof drawingStatus === 'object' && !Array.isArray(drawingStatus)
  );
  const drawingStageText = hasDrawingStatus
    ? (drawingStatus.stage === 'synthesizing' ? '正在构想本幕画境…' : '正在绘制本幕画境…')
    : '';
  const drawingSeconds = hasDrawingStatus && Number.isFinite(Number(drawingStatus.seconds))
    ? Math.round(Number(drawingStatus.seconds))
    : 0;

  const toggleNpcExpanded = (npcId, currentlyExpanded) => {
    setOverrideExpandedMap((prev) => ({
      ...prev,
      [npcId]: !currentlyExpanded
    }));
  };

  return (
    <div className="world-situation-panel">
      {hasDrawingStatus && (
        <div className="jy-drawing-pill" role="status" aria-live="polite">
          <span>{drawingStageText}</span>
          <span>{`${drawingSeconds}s`}</span>
        </div>
      )}

      {/* World Turbulence & Clocks Section */}
      <div className={`status-section jy-chaos-panel${isCompactCalm ? ' jy-chaos-compact' : ''}`}>
        <div className="jy-chaos-header">
          <span className="jy-chaos-title">{isXianxia ? '沧溟暗流' : '江湖暗流'}</span>
          <span className="jy-chaos-badge" data-level={chaosMeta.key}>
            {chaosMeta.label} · {isXianxia ? '沧溟动荡' : '动荡度'} {safeChaos}
          </span>
        </div>
        {visibleClocks.length > 0 && (
          <div className="jy-clock-list">
            {visibleClocks.map((clock, idx) => {
              const rawSegments = Number(clock.segments);
              const segments = (Number.isFinite(rawSegments) && rawSegments > 0)
                ? Math.round(rawSegments)
                : 4;
              const rawProgress = Number(clock.progress);
              const progress = Number.isFinite(rawProgress)
                ? Math.max(0, Math.min(segments, Math.round(rawProgress)))
                : 0;
              const catLabel = CLOCK_CATEGORY_LABELS[clock.category] || clock.category;
              const title = clock.title || clock.name || clock.label || clock.id || '未名暗流';

              return (
                <div key={clock.id || `${title}-${idx}`} className="jy-clock-item">
                  <div className="jy-clock-header">
                    <span className="jy-clock-title">{title}</span>
                    {catLabel && <span className="jy-clock-cat">{catLabel}</span>}
                  </div>
                  <div className="jy-clock-dots">
                    {Array.from({ length: segments }, (_, i) => (
                      <span
                        key={i}
                        className={i < progress ? 'jy-clock-dot filled' : 'jy-clock-dot'}
                        aria-hidden="true"
                      />
                    ))}
                    <span className="jy-clock-count">{progress}/{segments}</span>
                  </div>
                  {clock.consequence && (
                    <div className="jy-clock-consequence">{clock.consequence}</div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* NPCs Section */}
      <div className="status-section jy-roster-section">
        <div className="jy-section-heading jy-roster-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">{isXianxia ? '道友名录' : '江湖名录'}</h3>
          {sortedNpcs.length > 0 && (
            <div className="jy-roster-tabs" role="tablist" aria-label="名录筛选">
              {activeEntries.length > 0 && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={npcFilterMode === 'active'}
                  className={`jy-roster-tab${npcFilterMode === 'active' ? ' is-active' : ''}`}
                  onClick={() => setNpcFilterMode('active')}
                >
                  在场 {activeEntries.length}
                </button>
              )}
              <button
                type="button"
                role="tab"
                aria-selected={npcFilterMode === 'all'}
                className={`jy-roster-tab${npcFilterMode === 'all' ? ' is-active' : ''}`}
                onClick={() => setNpcFilterMode('all')}
              >
                全部 {sortedNpcs.length}
              </button>
            </div>
          )}
        </div>
        {sortedNpcs.length > 6 && (
          <div className="jy-roster-search-wrap">
            <input
              type="search"
              className="jy-roster-search"
              placeholder={isXianxia ? '搜道友名号、宗门或所在…' : '搜名号、门派或所在…'}
              value={npcSearchQuery}
              onChange={(e) => setNpcSearchQuery(e.target.value)}
              aria-label="筛选名录"
            />
          </div>
        )}
        <div className="npc-list jy-roster-list">
          {displayedNpcs.length === 0 ? (
            <p className="hud-label" style={{ fontStyle: 'italic' }}>
              {normalizedSearch
                ? '未寻得相符人物'
                : (isXianxia ? '此地尚无结交之道友' : '此地尚无留名之人')}
            </p>
          ) : (
            displayedNpcs.map(([npcId, npc]) => {
              const safeNpc = npc && typeof npc === 'object' ? npc : {};
              const isTemp = Boolean(safeNpc.isDynamic)
                || npcId.startsWith('npc-temp')
                || npcId.startsWith('temp_')
                || npcId.startsWith('dyn_');
              const isDynamicNpc = Boolean(safeNpc.isDynamic) || npcId.startsWith('dyn_');
              const isActive = activeNpcList.includes(npcId);
              const isExpanded = overrideExpandedMap[npcId] ?? isActive;
              const dispositionLabel = safeNpc.disposition
                ? DISPOSITION_LABELS[safeNpc.disposition]
                : '';
              const tierLabel = safeNpc.tier ? (tierLabelMap[safeNpc.tier] || safeNpc.tier) : '';
              const rawSectId = typeof safeNpc.sectId === 'string' ? safeNpc.sectId.trim() : '';
              const sectLabel = (rawSectId && rawSectId !== 'none')
                ? (safeNpc.sectName || (isXianxia ? (XIANXIA_SECT_LABELS[rawSectId] || rawSectId) : rawSectId))
                : '';
              const quirkText = typeof safeNpc.quirk === 'string' ? safeNpc.quirk.trim() : '';
              const canPromote = isDynamicNpc && typeof onPromoteCodex === 'function';
              const promoted = canPromote && isIdPromoted(npcId, promotedCodexIds);
              const canGift = Boolean(
                isXianxia
                && isActive
                && safeNpc.disposition !== 'hostile'
                && typeof onOpenGiftNpc === 'function'
              );
              const hasHeadMeta = Boolean(sectLabel || (isExpanded && isTemp) || (!isExpanded && safeNpc.location));
              const equippedGears = isXianxia
                ? [safeNpc.equipped?.weapon, safeNpc.equipped?.armor].filter((g) => g && typeof g === 'object' && g.name)
                : [];
              const hasPouch = isXianxia && Boolean(
                safeNpc.pouch && typeof safeNpc.pouch === 'object' && !Array.isArray(safeNpc.pouch)
              );
              const pouchProfile = hasPouch ? getNpcCombatProfile(safeNpc) : null;
              const pouchInspectable = hasPouch ? canInspectNpcPouch(safeNpc, playerComp) : false;
              const pouchSilver = hasPouch ? Math.max(0, Math.round(Number(safeNpc.pouch.silver) || 0)) : 0;
              const pouchItems = hasPouch && Array.isArray(safeNpc.pouch.items)
                ? safeNpc.pouch.items.filter((item) => item && typeof item === 'object' && item.name)
                : [];
              const pouchGears = hasPouch && Array.isArray(safeNpc.pouch.gears)
                ? safeNpc.pouch.gears.filter((gear) => gear && typeof gear === 'object' && gear.name)
                : [];
              const isPouchEmpty = hasPouch && (
                Boolean(safeNpc.pouch.looted)
                || (pouchSilver === 0 && pouchItems.length === 0 && pouchGears.length === 0)
              );

              return (
                <div
                  key={npcId}
                  className={`npc-card${isActive ? ' npc-card-active' : ''}${!isExpanded ? ' npc-card-collapsed' : ''}`}
                >
                  <div className="jy-gift-npc-head-wrap">
                    <button
                      type="button"
                      className="npc-collapse-toggle"
                      aria-expanded={isExpanded}
                      onClick={() => toggleNpcExpanded(npcId, isExpanded)}
                    >
                      <span className="npc-head-main">
                        <span className="npc-head-left">
                          <span className="npc-name">{safeNpc.name || npcId}</span>
                          {tierLabel && (
                            <span className="npc-badge npc-tier-tag" data-tier={safeNpc.tier}>
                              {tierLabel}
                            </span>
                          )}
                          {dispositionLabel && (
                            <span className="npc-disposition-tag" data-disposition={safeNpc.disposition}>
                              {dispositionLabel}
                            </span>
                          )}
                          {isActive && (
                            <span className="npc-badge npc-badge-active">
                              🟢 在场
                            </span>
                          )}
                        </span>
                        <span className="npc-chevron" aria-hidden="true">
                          {isExpanded ? '▾' : '▸'}
                        </span>
                      </span>
                      {hasHeadMeta && (
                        <span className="npc-head-meta">
                          {sectLabel && (
                            <span className="npc-badge npc-sect-tag">
                              {sectLabel}
                            </span>
                          )}
                          {isExpanded && isTemp && (
                            <span className="npc-badge">萍水相逢</span>
                          )}
                          {!isExpanded && safeNpc.location && (
                            <span className="npc-location-compact">{safeNpc.location}</span>
                          )}
                        </span>
                      )}
                    </button>
                    {canGift && (
                      <button
                        type="button"
                        className="jy-gift-entry-btn"
                        aria-label={`向${safeNpc.name || npcId}赠礼`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenGiftNpc?.({ ...safeNpc, id: npcId });
                        }}
                      >
                        赠礼
                      </button>
                    )}
                  </div>

                  {isExpanded && (
                    <>
                      {/* Stance Intent */}
                      {safeNpc.stanceIntent && (
                        <div className="npc-stance-intent">盘算：{safeNpc.stanceIntent}</div>
                      )}

                      {/* Quirk / Trait */}
                      {quirkText && (
                        <div className="npc-meta-row npc-quirk-row">
                          <span className="npc-meta-label">特质:</span>
                          <span className="npc-quirk-val">{quirkText}</span>
                        </div>
                      )}

                      {/* Location tracking */}
                      {safeNpc.location && (
                        <div className="npc-meta-row npc-location-row">
                          <span className="npc-meta-label">所在:</span>
                          <span className="npc-location-val">{safeNpc.location}</span>
                        </div>
                      )}

                      {/* Character description */}
                      {safeNpc.description && (
                        <p className="npc-desc">{safeNpc.description}</p>
                      )}

                      {/* Inner Thought OS */}
                      {safeNpc.innerThought && (
                        <div className="npc-os-box">
                          <span className="npc-os-label">心念:</span>
                          <span className="npc-os-text">“{safeNpc.innerThought}”</span>
                        </div>
                      )}

                      {/* Short & Long Term Goals */}
                      {(safeNpc.shortTermGoal || safeNpc.longTermGoal) && (
                        <div className="npc-goals-box">
                          {safeNpc.shortTermGoal && (
                            <div className="npc-goal-item">
                              <span className="npc-goal-tag npc-goal-short">近谋:</span>
                              <span className="npc-goal-text">{safeNpc.shortTermGoal}</span>
                            </div>
                          )}
                          {safeNpc.longTermGoal && (
                            <div className="npc-goal-item">
                              <span className="npc-goal-tag npc-goal-long">远志:</span>
                              <span className="npc-goal-text">{safeNpc.longTermGoal}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Xianxia Equipped Gears (Openly Visible) */}
                      {isXianxia && equippedGears.length > 0 && (
                        <div className="npc-meta-row npc-equipped-row" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.28rem', marginTop: '0.28rem' }}>
                          <span className="npc-meta-label">佩器：</span>
                          {equippedGears.map((gear, idx) => (
                            <span key={gear.id || `${gear.name}-${idx}`} className="jy-dossier-tag">
                              {gear.tier ? `${gear.name}(${gear.tier})` : gear.name}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Xianxia Spirit Pouch (Strictly Gated by Comprehension) */}
                      {hasPouch && (
                        pouchInspectable ? (
                          <div
                            className="npc-pouch-box"
                            style={{
                              marginTop: '0.32rem',
                              padding: '0.28rem 0.42rem',
                              borderRadius: '3px',
                              background: 'var(--jy-bg-slot)',
                              border: '1px solid var(--jy-border-outer)'
                            }}
                          >
                            <div className="jy-dossier-layer" style={{ marginBottom: '0.2rem' }}>
                              神识洞见·储物袋
                            </div>
                            {isPouchEmpty ? (
                              <div className="npc-meta-row" style={{ color: 'var(--jy-text-secondary)' }}>
                                储物袋已空
                              </div>
                            ) : (
                              <div className="jy-dossier-tags-row" style={{ marginTop: 0 }}>
                                {pouchSilver > 0 && (
                                  <span className="jy-dossier-tag">{`灵石 ${pouchSilver}`}</span>
                                )}
                                {pouchItems.map((item, idx) => (
                                  <span key={item.id || `${item.name}-${idx}`} className="jy-dossier-tag">
                                    {`${item.name}×${Math.max(1, Math.round(Number(item.qty) || 1))}`}
                                  </span>
                                ))}
                                {pouchGears.map((gear, idx) => (
                                  <span key={gear.id || `${gear.name}-${idx}`} className="jy-dossier-tag">
                                    {gear.tier ? `${gear.name}(${gear.tier})` : gear.name}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="npc-meta-row npc-pouch-locked" style={{ marginTop: '0.28rem', color: 'var(--jy-text-secondary)' }}>
                            {`储物袋：神识未及（需神识 > ${pouchProfile.spiritThreshold} 方可窥探）`}
                          </div>
                        )
                      )}

                      {/* Status and Relationship Tags */}
                      {safeNpc.status && Object.keys(safeNpc.status).length > 0 && (
                        <div className="npc-status-grid">
                          {Object.entries(safeNpc.status).map(([k, v]) => (
                            <span key={k} className="npc-status-tag">
                              {k}: {typeof v === 'boolean' ? (v ? '是' : '否') : String(v)}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Promote dynamic NPC to Codex */}
                      {canPromote && (
                        <div className="npc-actions-row" style={{ marginTop: '0.45rem', display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="jy-dossier-mini-btn jy-dossier-mini-btn-accent"
                            disabled={promoted}
                            aria-label={promoted ? `「${safeNpc.name || npcId}」已入志` : `将「${safeNpc.name || npcId}」收录入志`}
                            onClick={() => onPromoteCodex('npcs', { id: npcId, ...safeNpc })}
                          >
                            {promoted ? '已入志' : '收录入志'}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })
          )}
          {hiddenNpcCount > 0 && (
            <button
              type="button"
              className="jy-roster-more-btn"
              onClick={() => setShowAllNpcs(true)}
            >
              {`展开其余 ${hiddenNpcCount} 位${isXianxia ? '道友' : '人物'} ▾`}
            </button>
          )}
          {showAllNpcs && !normalizedSearch && npcFilterMode === 'all' && filteredNpcs.length > DEFAULT_VISIBLE_LIMIT && (
            <button
              type="button"
              className="jy-roster-more-btn"
              onClick={() => setShowAllNpcs(false)}
            >
              收起名录 ▴
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default WorldSituationPanel;
