import React from 'react';

export function StatusPanel({
  playerAttributes = {},
  globalAttributes = [],
  npcs = {},
  currentTime = '第1天 开始',
  currentLocation = '未知地点',
  questStatus = '探索世界',
  activeNpcs = []
}) {
  const activeNpcList = Array.isArray(activeNpcs) ? activeNpcs : [];

  return (
    <div className="status-panel hud-panel">
      {/* World State Section */}
      <div className="status-section" style={{ marginBottom: '1.25rem', borderBottom: '1px dashed rgba(255, 255, 255, 0.08)', paddingBottom: '1.25rem' }}>
        <div className="hud-header" style={{ marginBottom: '0.75rem' }}>
          <h3 className="hud-title" style={{ fontSize: '1rem', color: 'var(--hud-blue)' }}>
            🌐 世界状态
          </h3>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.82rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)' }}>🕒 游戏时间:</span>
            <span style={{ color: 'var(--hud-yellow)', fontFamily: 'var(--font-mono)', fontWeight: '600' }}>{currentTime}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)' }}>📍 当前位置:</span>
            <span style={{ color: '#38bdf8', fontWeight: '600' }}>{currentLocation}</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', marginTop: '0.25rem', borderTop: '1px solid rgba(255, 255, 255, 0.03)', paddingTop: '0.5rem' }}>
            <span style={{ color: 'var(--hud-orange)', fontSize: '0.78rem', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px' }}>🎯 核心目标:</span>
            <span style={{ color: 'var(--text-main)', lineHeight: '1.4' }}>{questStatus}</span>
          </div>
        </div>
      </div>

      {/* Player Attributes Section */}
      <div className="status-section">
        <div className="hud-header" style={{ marginBottom: '0.75rem' }}>
          <h3 className="hud-title" style={{ fontSize: '1rem' }}>
            👤 角色属性
          </h3>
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
              const max = attr.max !== undefined ? attr.max : 100;
              const range = max - min > 0 ? max - min : 1;
              const percentage = Math.max(0, Math.min(100, ((val - min) / range) * 100));

              return (
                <div key={attr.key} className="attr-item">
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
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* NPCs Section */}
      <div className="status-section" style={{ marginTop: '1.5rem' }}>
        <div className="hud-header" style={{ marginBottom: '0.75rem' }}>
          <h3 className="hud-title" style={{ fontSize: '1rem' }}>
            👥 登场角色
          </h3>
        </div>
        <div className="npc-list">
          {Object.keys(npcs).length === 0 ? (
            <p className="hud-label" style={{ fontStyle: 'italic' }}>暂无NPC信息</p>
          ) : (
            Object.entries(npcs).map(([npcId, npc]) => {
              const isTemp = npcId.startsWith('npc-temp');
              const isActive = activeNpcList.includes(npcId);

              return (
                <div key={npcId} className="npc-card">
                  <div className="npc-title-row">
                    <span className="npc-name">{npc.name || npcId}</span>
                    <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                      {isActive && (
                        <span
                          className="npc-badge"
                          style={{
                            background: 'rgba(34, 197, 94, 0.15)',
                            color: '#4ade80',
                            borderColor: 'rgba(34, 197, 94, 0.4)',
                            boxShadow: '0 0 4px rgba(34, 197, 94, 0.2)'
                          }}
                        >
                          🟢 在场
                        </span>
                      )}
                      {isTemp && <span className="npc-badge">[AI创造]</span>}
                    </div>
                  </div>
                  {npc.description && (
                    <p className="npc-desc">{npc.description}</p>
                  )}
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
