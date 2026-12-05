import React from 'react';
import { getEffectiveAttrMax } from '../utils/gameState';

const getAttrTone = (key = '', name = '') => {
  const token = `${key} ${name}`.toLowerCase();
  if (/hp|qi|blood|injury|health|气血|生命|伤势/.test(token)) return 'crimson';
  if (/neili|mana|inner|内力|真气|修为/.test(token)) return 'jade';
  if (/comp|martial|exp|karma|武学|心得|悟|侠义|善恶/.test(token)) return 'indigo';
  return 'gold';
};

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

const RESOLVED_CLOCK_STATUSES = new Set(['completed', 'resolved', 'dismissed', 'expired', 'cancelled']);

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
  worldClocks = []
}) {
  const activeNpcList = Array.isArray(activeNpcs) ? activeNpcs : [];
  const safeChaos = (typeof chaosLevel === 'number' && Number.isFinite(chaosLevel)) ? chaosLevel : 20;
  const chaosMeta = getChaosMeta(safeChaos);
  const visibleClocks = selectVisibleClocks(worldClocks);
  const isCompactCalm = visibleClocks.length === 0 && safeChaos < 45;

  return (
    <div className="status-panel hud-panel">
      {/* World State & Protagonist Tracking Section */}
      <div className="status-section" style={{ marginBottom: '1.1rem', borderBottom: '1px dashed var(--jy-border-inner, rgba(128,76,18,0.28))', paddingBottom: '1.05rem' }}>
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
        </div>
      </div>

      {/* World Turbulence & Clocks Section */}
      <div className={`status-section jy-chaos-panel${isCompactCalm ? ' jy-chaos-compact' : ''}`}>
        <div className="jy-chaos-header">
          <span className="jy-chaos-title">江湖暗流</span>
          <span className="jy-chaos-badge" data-level={chaosMeta.key}>
            {chaosMeta.label} · 动荡度 {safeChaos}
          </span>
        </div>
        {visibleClocks.length > 0 && (
          <div className="jy-clock-list">
            {visibleClocks.map((clock, idx) => {
              const rawSegments = Number(clock.segments);
              const segments = (Number.isFinite(rawSegments) && rawSegments > 0) ? Math.round(rawSegments) : 4;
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

      {/* Player Attributes Section */}
      <div className="status-section">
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
              const min = attr.min !== undefined ? attr.min : 0;
              const max = getEffectiveAttrMax({ playerAttributeMax }, attr);
              const hardMax = attr.hardMax !== undefined ? Math.max(max, attr.hardMax) : max;
              const hasDynamicCap = attr.hardMax !== undefined && hardMax > (attr.max !== undefined ? attr.max : 100);
              const range = max - min > 0 ? max - min : 1;
              const percentage = Math.max(0, Math.min(100, ((val - min) / range) * 100));
              const tone = getAttrTone(attr.key, attr.name);

              return (
                <div key={attr.key} className="attr-item" data-attr-tone={tone}>
                  <div className="attr-label-row">
                    <span className="attr-name">{attr.name || attr.key}</span>
                    <span className="attr-value">{val} / {max}</span>
                  </div>
                  <div className="attr-bar-container">
                    <div
                      className="attr-bar-fill"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  {hasDynamicCap && (
                    <div className="attr-cap-hint">
                      <span>{attr.growthSource ? `↗ 随${attr.growthSource}提升上限` : '↗ 上限可突破'}</span>
                      <span>{max >= hardMax ? `极境已满 (${hardMax})` : `极境 ${hardMax}`}</span>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* NPCs Section */}
      <div className="status-section" style={{ marginTop: '1.35rem' }}>
        <div className="jy-section-heading">
          <span className="jy-heading-bar jy-heading-bar-gold" aria-hidden="true" />
          <h3 className="jy-heading-text">江湖名录</h3>
        </div>
        <div className="npc-list">
          {Object.keys(npcs).length === 0 ? (
            <p className="hud-label" style={{ fontStyle: 'italic' }}>此地尚无留名之人</p>
          ) : (
            Object.entries(npcs).map(([npcId, npc]) => {
              const isTemp = Boolean(npc?.isDynamic) || npcId.startsWith('npc-temp') || npcId.startsWith('temp_');
              const isActive = activeNpcList.includes(npcId);
              const dispositionLabel = npc.disposition ? DISPOSITION_LABELS[npc.disposition] : '';

              return (
                <div key={npcId} className={`npc-card ${isActive ? 'npc-card-active' : ''}`}>
                  <div className="npc-title-row">
                    <span className="npc-name">{npc.name || npcId}</span>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                      {dispositionLabel && (
                        <span className="npc-disposition-tag" data-disposition={npc.disposition}>
                          {dispositionLabel}
                        </span>
                      )}
                      {isActive && (
                        <span className="npc-badge npc-badge-active">
                          🟢 在场
                        </span>
                      )}
                      {isTemp && <span className="npc-badge">萍水相逢</span>}
                    </div>
                  </div>

                  {/* Stance Intent */}
                  {npc.stanceIntent && (
                    <div className="npc-stance-intent">盘算：{npc.stanceIntent}</div>
                  )}

                  {/* Location tracking */}
                  {npc.location && (
                    <div className="npc-meta-row npc-location-row">
                      <span className="npc-meta-label">所在:</span>
                      <span className="npc-location-val">{npc.location}</span>
                    </div>
                  )}

                  {/* Character description */}
                  {npc.description && (
                    <p className="npc-desc">{npc.description}</p>
                  )}

                  {/* Inner Thought OS */}
                  {npc.innerThought && (
                    <div className="npc-os-box">
                      <span className="npc-os-label">心念:</span>
                      <span className="npc-os-text">“{npc.innerThought}”</span>
                    </div>
                  )}

                  {/* Short & Long Term Goals */}
                  {(npc.shortTermGoal || npc.longTermGoal) && (
                    <div className="npc-goals-box">
                      {npc.shortTermGoal && (
                        <div className="npc-goal-item">
                          <span className="npc-goal-tag npc-goal-short">近谋:</span>
                          <span className="npc-goal-text">{npc.shortTermGoal}</span>
                        </div>
                      )}
                      {npc.longTermGoal && (
                        <div className="npc-goal-item">
                          <span className="npc-goal-tag npc-goal-long">远志:</span>
                          <span className="npc-goal-text">{npc.longTermGoal}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Status and Relationship Tags */}
                  {npc.status && Object.keys(npc.status).length > 0 && (
                    <div className="npc-status-grid">
                      {Object.entries(npc.status).map(([k, v]) => (
                        <span key={k} className="npc-status-tag">
                          {k}: {typeof v === 'boolean' ? (v ? '是' : '否') : String(v)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default StatusPanel;
