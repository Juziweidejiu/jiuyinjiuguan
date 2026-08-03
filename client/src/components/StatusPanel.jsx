import React from 'react';

export function StatusPanel({ playerAttributes = {}, globalAttributes = [], npcs = {} }) {
  return (
    <div className="status-panel hud-panel">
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
              return (
                <div key={npcId} className="npc-card">
                  <div className="npc-title-row">
                    <span className="npc-name">{npc.name || npcId}</span>
                    {isTemp && <span className="npc-badge">[导演创造]</span>}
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
